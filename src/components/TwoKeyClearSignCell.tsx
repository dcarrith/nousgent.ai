import { useEffect, useRef, useState } from 'react';
import { playQuindarBeep } from '../hooks/useNousgentMission';
import { SwarmMissionItem } from '../data/mockData';

interface WebAuthnStepUpOptionsJson {
  readonly challenge: string;
  readonly rpId: string;
  readonly timeout: number;
  readonly userVerification: UserVerificationRequirement;
  readonly allowCredentials: ReadonlyArray<{
    readonly type: 'public-key';
    readonly id: string;
    readonly transports?: AuthenticatorTransport[];
  }>;
}

function decodeBase64UrlBytes(b64url: string): ArrayBuffer {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

function encodeBase64UrlBytes(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export interface TwoKeyClearSignCellProps {
  readonly mission: SwarmMissionItem;
  readonly colClass?: string;
  readonly embedded?: boolean;
  readonly onSigned?: () => void;
}

export function TwoKeyClearSignCell({
  mission,
  colClass = 'col-5',
  embedded = false,
  onSigned
}: Readonly<TwoKeyClearSignCellProps>) {
  const nativeSwitchSupported =
    typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype;

  const [keyAArmed, setKeyAArmed] = useState<boolean>(true);
  const [keyBArmed, setKeyBArmed] = useState<boolean>(true);
  const [signerCallsign, setSignerCallsign] = useState<string>('NOUSGENT-IL-0001');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [attestationHash, setAttestationHash] = useState<string>('');
  const [localQuorumSigs, setLocalQuorumSigs] = useState<number>(mission.quorumSignatures);
  const reauthAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setLocalQuorumSigs(mission.quorumSignatures);
  }, [mission.missionId, mission.quorumSignatures]);

  const quorumPct = Math.min(100, Number(((localQuorumSigs / mission.quorumTarget) * 100).toFixed(1)));

  async function handleExecuteClearSign(): Promise<void> {
    if (!keyAArmed || !keyBArmed) {
      playQuindarBeep(2475);
      setStatusMessage('Unlock both Key A (Passkey) and Key B (Swarm Key) before co-signing.');
      return;
    }
    reauthAbortRef.current?.abort();
    const abortCtrl = new AbortController();
    reauthAbortRef.current = abortCtrl;

    playQuindarBeep(2525);
    try {
      let webauthnAssertion: Record<string, string> | undefined;
      let serverRpId = '';
      if (typeof window !== 'undefined' && 'PublicKeyCredential' in window && navigator.credentials) {
        const optRes = await fetch('/api/nousgent/missions/clear-sign/options', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ missionId: mission.missionId, signerCallsign })
        });
        if (optRes.ok) {
          const optData = (await optRes.json()) as { publicKey?: WebAuthnStepUpOptionsJson };
          const pkJson = optData.publicKey;
          if (pkJson && pkJson.allowCredentials.length > 0) {
            serverRpId = pkJson.rpId;
            const pkCtor = PublicKeyCredential as unknown as {
              parseRequestOptionsFromJSON?: (opts: WebAuthnStepUpOptionsJson) => PublicKeyCredentialRequestOptions;
              signalUnknownCredential?: (opts: { rpId: string; credentialId: string }) => Promise<void>;
            };
            const publicKey: PublicKeyCredentialRequestOptions = pkCtor.parseRequestOptionsFromJSON
              ? pkCtor.parseRequestOptionsFromJSON(pkJson)
              : {
                  challenge: decodeBase64UrlBytes(pkJson.challenge),
                  rpId: pkJson.rpId,
                  timeout: pkJson.timeout,
                  userVerification: pkJson.userVerification,
                  allowCredentials: pkJson.allowCredentials.map((c) => ({
                    type: 'public-key',
                    id: decodeBase64UrlBytes(c.id),
                    transports: c.transports
                  }))
                };
            const cred = (await navigator.credentials.get({
              publicKey,
              signal: abortCtrl.signal
            })) as PublicKeyCredential | null;
            if (cred) {
              const resp = cred.response as AuthenticatorAssertionResponse;
              webauthnAssertion = {
                credentialId: cred.id,
                authenticatorDataB64Url: encodeBase64UrlBytes(resp.authenticatorData),
                clientDataJsonB64Url: encodeBase64UrlBytes(resp.clientDataJSON),
                signatureHex: Array.from(new Uint8Array(resp.signature))
                  .map((b) => b.toString(16).padStart(2, '0'))
                  .join('')
              };
            }
          }
        }
      }

      const res = await fetch('/api/nousgent/missions/clear-sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: mission.missionId,
          keyAArmed,
          keyBArmed,
          signerCallsign,
          ...(webauthnAssertion ? { webauthnAssertion } : {})
        })
      });
      if (res.status === 404 && webauthnAssertion && serverRpId && 'PublicKeyCredential' in window) {
        const pkSignal = PublicKeyCredential as unknown as {
          signalUnknownCredential?: (opts: { rpId: string; credentialId: string }) => Promise<void>;
        };
        if (pkSignal.signalUnknownCredential) {
          await pkSignal.signalUnknownCredential({
            rpId: serverRpId,
            credentialId: webauthnAssertion.credentialId
          });
        }
      }
      const data = await res.json();
      if (data.ok) {
        setLocalQuorumSigs(data.quorumSignatures);
        setAttestationHash(data.attestationHash);
        const friendlyStatus =
          data.status === 'CHIP0043_QUORUM_SEALED' ? 'Approved & Sealed' : 'Awaiting Remaining Signers';
        setStatusMessage(`✓ Signed ${data.missionId}: ${data.quorumSignatures}/${data.quorumTarget} (${friendlyStatus})`);
        if (onSigned) onSigned();
      } else {
        setStatusMessage(data.error || 'Safety lock rejected unsigned upgrade — both keys are required.');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setStatusMessage('Passkey verification cancelled by operator.');
        return;
      }
      setStatusMessage('Signing API unreachable.');
    }
  }

  const innerContent = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', paddingTop: embedded ? '0.25rem' : 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Two-Key Human Sign-Off</h2>
        <span className="pill-badge emerald">2-Key Safety Lock</span>
      </div>

      <p className="text-muted" style={{ margin: 0, fontSize: '12.5px' }}>
        Verify the upgrade fingerprint for <strong>{mission.missionId}</strong> and unlock both keys (your passkey + swarm key) to approve it.
      </p>

      <div className="glass-well" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div
          style={{
            width: 112,
            height: 112,
            padding: '0.45rem',
            borderRadius: '10px',
            background: 'var(--color-surface-container)',
            border: '1px solid rgb(45 212 191 / 0.35)',
            marginBottom: '0.45rem'
          }}
        >
          <svg viewBox="0 0 100 100" width="100%" height="100%" fill="#2dd4bf" aria-hidden="true">
            <rect x="5" y="5" width="25" height="25" rx="3" fill="none" stroke="#2dd4bf" strokeWidth="4" />
            <rect x="11" y="11" width="13" height="13" rx="2" />
            <rect x="70" y="5" width="25" height="25" rx="3" fill="none" stroke="#2dd4bf" strokeWidth="4" />
            <rect x="76" y="11" width="13" height="13" rx="2" />
            <rect x="5" y="70" width="25" height="25" rx="3" fill="none" stroke="#2dd4bf" strokeWidth="4" />
            <rect x="11" y="76" width="13" height="13" rx="2" />
            <rect x="38" y="10" width="8" height="8" />
            <rect x="50" y="18" width="6" height="6" opacity="0.8" />
            <rect x="36" y="36" width="28" height="28" rx="4" fill="#120a07" stroke="#7ed957" strokeWidth="2" />
            <circle cx="50" cy="50" r="6" fill="#7ed957" />
            <rect x="15" y="42" width="6" height="6" />
            <rect x="72" y="40" width="8" height="8" />
            <rect x="42" y="74" width="7" height="7" />
            <rect x="56" y="70" width="6" height="6" />
            <rect x="78" y="76" width="10" height="10" />
          </svg>
        </div>
        <div className="mono-xs text-cyan" style={{ wordBreak: 'break-all' }}>
          {mission.clearSignUr}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))', gap: '0.55rem' }}>
        <label className="spatial-switch-label">
          <div>
            <div className="mono-xs text-pistachio" style={{ fontSize: '10px', fontWeight: 600 }}>KEY A · PASSKEY</div>
            <div className="mono-xs text-muted" style={{ fontSize: '10px' }}>{keyAArmed ? 'Unlocked' : 'Locked'}</div>
          </div>
          <input
            type="checkbox"
            className={`spatial-switch-input${nativeSwitchSupported ? '' : ' input-switch-polyfill'}`}
            {...({ switch: '' } as Record<string, string>)}
            role={nativeSwitchSupported ? undefined : 'switch'}
            checked={keyAArmed}
            onChange={(e) => setKeyAArmed(e.target.checked)}
          />
        </label>

        <label className="spatial-switch-label">
          <div>
            <div className="mono-xs text-cyan" style={{ fontSize: '10px', fontWeight: 600 }}>KEY B · SWARM KEY</div>
            <div className="mono-xs text-muted" style={{ fontSize: '10px' }}>{keyBArmed ? 'Unlocked' : 'Locked'}</div>
          </div>
          <input
            type="checkbox"
            className={`spatial-switch-input cyan${nativeSwitchSupported ? '' : ' input-switch-polyfill'}`}
            {...({ switch: '' } as Record<string, string>)}
            role={nativeSwitchSupported ? undefined : 'switch'}
            checked={keyBArmed}
            onChange={(e) => setKeyBArmed(e.target.checked)}
          />
        </label>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
          <span style={{ fontSize: '12px' }}>Human Approvals</span>
          <span className="mono-xs text-emerald" style={{ fontWeight: 700 }}>
            {localQuorumSigs} / {mission.quorumTarget} ({quorumPct}%)
          </span>
        </div>
        <progress
          className="monolith-progress"
          max={100}
          value={quorumPct}
          aria-label={`Human approvals collected for ${mission.missionId}`}
        />
      </div>

      <input
        type="text"
        className="spatial-input"
        value={signerCallsign}
        onChange={(e) => setSignerCallsign(e.target.value)}
        aria-label="Signer Callsign"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <button
          type="button"
          className="btn-spatial btn-pistachio"
          style={{ width: '100%' }}
          onClick={() => void handleExecuteClearSign()}
        >
          Approve &amp; Co-Sign
        </button>

        {statusMessage ? (
          <div className="glass-well" role="status" style={{ padding: '0.6rem 0.75rem', borderColor: 'rgb(78 222 163 / 0.45)' }}>
            <div className="mono-xs text-emerald">{statusMessage}</div>
            {attestationHash ? (
              <div className="mono-xs text-muted" style={{ marginTop: '0.18rem', fontSize: '10px', wordBreak: 'break-all' }}>
                {attestationHash}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <section className={`glass-card cyan ${colClass}`} aria-label="Two-Key Human Sign-Off">
      {innerContent}
    </section>
  );
}
