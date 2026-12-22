import{B as $,F as k,C as E,a as R,b as K,V as e,T as re,S as ee,W as pe,O as fe,c as we,d as ae,N as be,e as Me,f as ye,g as ue,A as de,D as ge}from"./three-vendor-DMI8IjtB.js";const ie={working:0,procedural:1,semantic:2,episodic:3,alignment:4},se=["working","procedural","semantic","episodic","alignment"],me={working:{hex:"#38bdf8",accent:"#7dd3fc",brodmann:"BA 9/10/46",clinicalName:"Dorsolateral Prefrontal Cortex",oscBand:"γ 42.4 Hz",shortLabel:"Working"},procedural:{hex:"#c084fc",accent:"#e9d5ff",brodmann:"BA 4/6/7",clinicalName:"Sensorimotor & Superior Parietal Lobule",oscBand:"β 21.6 Hz",shortLabel:"Procedural"},semantic:{hex:"#22d3ee",accent:"#99f6e4",brodmann:"BA 21/22/38",clinicalName:"Lateral & Anterior Temporal Neocortex",oscBand:"γ 38.9 Hz",shortLabel:"Semantic"},episodic:{hex:"#f472b6",accent:"#fbcfe8",brodmann:"BA 17/18/19",clinicalName:"Occipital-Hippocampal Trace Cortex",oscBand:"θ 6.8 Hz",shortLabel:"Episodic"},alignment:{hex:"#34d399",accent:"#a7f3d0",brodmann:"Cerebellar Crus I/II",clinicalName:"Cerebellar Arbor Vitae & Autonomic Core",oscBand:"α 11.2 Hz",shortLabel:"Alignment"}},xe=["trn","lgn","md","vavl","cm","massa"],oe={trn:0,lgn:1,md:2,vavl:3,cm:4,massa:5},We={trn:{id:"trn",code:"TRN",glyph:"🛡",clinicalName:"Thalamic Reticular Nucleus (Inhibitory GABAergic Shell)",dthalamusSubsystem:"7-Detector Shield, DNS-Pinned SSRF Egress, Split-View Quorum & SEP-2640 Firewall",cliCommand:"dthalamus quarantine",biologicalMetaphor:"Outer GABAergic lattice enveloping the thalamus; drops poisoning payloads in < 0.8 ms, pins public DNS egress to block SSRF/IMDS rebinding, strips outbound ?q= recall queries with x-dbrain-sealed-sender: 1, enforces >= 3 Chia Singleton gateway quorum, and verifies SEP-2640 skill:// digests.",hex:"#34d399",rimHex:"#6ee7b7",alertHex:"#f43f5e",targetLobe:"alignment",mniMm:[14.6,-15.8,11.3],worldAnchor:[-.138,.014,-.02],sisterUrl:"https://dthalamus.to/shield",kpiBadge:"QRN-* / DNS-Pinned SSRF"},lgn:{id:"lgn",code:"LGN",glyph:"🪣",clinicalName:"Lateral Geniculate & Pulvinar Sensory Relay",dthalamusSubsystem:"Observation Spill Store & Zero-VM dthalamus_map_spill",cliCommand:"dthalamus spills",biologicalMetaphor:"First-order sensory filter at the posterior thalamic pole; compresses 16k+ stdout into <= 1,500-token SPL-* spills and partitions spills into <= 2,000-token LID chunks for zero-VM dthalamus_map_spill reduction.",hex:"#f59e0b",rimHex:"#fde68a",alertHex:"#fb923c",targetLobe:"episodic",mniMm:[11.2,-23.2,8.3],worldAnchor:[-.106,-.018,-.105],sisterUrl:"https://dthalamus.to/cache-costs",kpiBadge:"SPL-* / map_spill"},md:{id:"md",code:"MD",glyph:"⚡",clinicalName:"Mediodorsal Prefrontal Executive, Cache & Epistemic Routing Nucleus",dthalamusSubsystem:"6.48x Thalamic Tax, Epistemic Model Router, 4-Layer Cache & Prefix-Safe LID Folding",cliCommand:"dthalamus profile",biologicalMetaphor:"Medial thalamic division projecting to prefrontal Working cortex; routes tasks across local Q4_QAT / Q8_0 tiers via dbrain epistemic readiness, clamps concurrency under 6.48x Thalamus-compressed KV pressure, blocks unallowlisted cloud escalation (local_only), and folds uncached tails past rollingHistoryMarkerIndex.",hex:"#22d3ee",rimHex:"#a5f3fc",alertHex:"#38bdf8",targetLobe:"working",mniMm:[5.9,-10.3,13],worldAnchor:[-.056,.032,.042],sisterUrl:"https://dthalamus.to/cache-costs",kpiBadge:"6.48x / Epistemic Route"},vavl:{id:"vavl",code:"VA/VL",glyph:"🔒",clinicalName:"Ventral Anterior / Ventral Lateral Motor Nucleus",dthalamusSubsystem:"OS Sandbox, TPM 2.0 0xff544347 Kiosk Gate, Zeroizable Vault & GUARD Lock",cliCommand:"dthalamus run",biologicalMetaphor:"Motor relay to Procedural cortex; confines bash/HTTP/MCP actions inside Seatbelt/bwrap/Docker, verifies binary 0xff544347 TPMS_ATTEST + DER X.509 EK chains, zeroizes Uint8Array Phantom Vault keys, blocks revoked Sesame leases, and locks CHK-RCPT-* checklists.",hex:"#c084fc",rimHex:"#f3e8ff",alertHex:"#e879f9",targetLobe:"procedural",mniMm:[11.9,-11.9,12.4],worldAnchor:[.112,.026,.024],sisterUrl:"https://dthalamus.to/sandbox",kpiBadge:"TPM 2.0 / Zeroized Vault"},cm:{id:"cm",code:"CM",glyph:"🩺",clinicalName:"Centromedian / Intralaminar Sleep-Spindle Core",dthalamusSubsystem:"Antithetic ES, 3-Stage Provenance, Cohort DAN-v1.1 & Clear-Signed Doctor",cliCommand:"dthalamus doctor",biologicalMetaphor:"Intralaminar pacemaker driving 10–14 Hz sleep spindles; grades 3-stage episode provenance (RETRIEVED -> REFERENCED -> EXECUTED, shielding bystanders from PPL1 LTD), runs N = 30 antithetic SHAKE256 ES passes, normalizes DAN-v1.1 Z-scores, and synthesizes Clear-Signed dthalamus.toml patches.",hex:"#fbbf24",rimHex:"#fef08a",alertHex:"#00e676",targetLobe:"semantic",mniMm:[7.8,-17,10.4],worldAnchor:[.074,.004,-.034],sisterUrl:"https://dthalamus.to/self-repair",kpiBadge:"ES N=30 / DAN-v1.1"},massa:{id:"massa",code:"MASSA",glyph:"⛓",clinicalName:"Massa Intermedia (Interthalamic Chia L1 Commissure)",dthalamusSubsystem:"CHIP-0035 DataLayer Singleton, >= 3 Gateway Quorum & WOTS+-SHA256 Bridge",cliCommand:"dthalamus verify",biologicalMetaphor:"Midline commissural bridge uniting L-THAL & R-THAL at MNI [0, -14, +8] mm around Chia singleton_top_layer_v1_1 coin_id lineage, >= 3 independent gateway root quorum, and 52s TX-block finality.",hex:"#38bdf8",rimHex:"#bae6fd",alertHex:"#6ee7b7",targetLobe:"alignment",mniMm:[0,-14,8],worldAnchor:[0,.012,-.022],sisterUrl:"https://dthalamus.to",kpiBadge:">=3 L1 Quorum"}},Se=["orn","glom","lot","pir","amyg","vno"],J={orn:0,glom:1,lot:2,pir:3,amyg:4,vno:5};function te(t,a=.6){return 1-Math.pow(Math.abs(Math.sin(t)),a)}function Y(t,a,l){const c=Math.max(0,Math.min(1,(l-t)/(a-t||1e-6)));return c*c*(3-2*c)}function Pe(t,a,l,c){if(c)return"semantic";const h=-.04+(.68-a)*.19;return l>h+.14?"working":l<-.42?"episodic":a>.14?"procedural":"semantic"}function Ae(t,a,l,c,h){const i=c===1?0:.42,p=t+.055*Math.sin(l*6.4+a*4.8+i)+.026*Math.cos(a*11.2-l*8.1),w=a+.052*Math.cos(l*5.8-t*5.2-i)+.024*Math.sin(t*10.6+l*9.4),n=l+.058*Math.sin(a*6.2+t*4.9+i*.7)+.025*Math.cos(t*9.8-a*10.4),s=te(w*11.8+Math.sin(n*5.2+i)*1.45,.58),r=te(n*10.6+Math.cos(w*5.8-i)*1.35+p*3.4,.6),d=te(p*9.2+w*8.4-n*6.5+Math.sin(n*8)*.85,.64),f=te(p*21-w*18.5+n*19.2+i,.72);let m=s*.38+r*.34+d*.2+f*.08;const g=l-(-.04+(.72-a)*.21+Math.sin(a*9.5)*.022),y=(1-h*.75)*Y(-.02,.22,a),b=Math.exp(-Math.pow(g/.036,2))*y*.72,M=Math.exp(-Math.pow((g-.135)/.033,2))*y*.52,A=Math.exp(-Math.pow((g+.13)/.033,2))*y*.52,T=l-(-.48+(a-.15)*.22),C=Math.exp(-Math.pow(T/.038,2))*Y(0,.35,a)*.58,P=(1-h)*(1-Y(-.02,.16,a))*Y(-.45,-.15,l),u=a-(-.11-.18*(l+.15)),S=a-(-.23-.17*(l+.15)),G=(Math.exp(-Math.pow(u/.028,2))*.62+Math.exp(-Math.pow(S/.028,2))*.5)*P,U=Math.abs(Math.hypot((a-.12)*1.35,(l-.02)*.85)-.34),H=Math.exp(-Math.pow(U/.032,2))*h*.62,Z=Math.max(b,M,A,C,G,H);m=Math.max(.02,Math.min(1,m*(1-Z*.82)-Z*.28));const X=Math.max(0,Math.min(1,Math.pow(1-m,1.35)));return{gyralHeight:m,sulcusDepth:X}}function ce(t,a,l){const c=a+1,i=(t+1)*c,p=new Float32Array(i*3),w=new Float32Array(i*2),n=new Float32Array(i),s=new Float32Array(i),r=new Float32Array(i),d=new Float32Array(i);let f=0;for(let b=0;b<=t;b++){const M=b/t,A=.5-.5*Math.cos(M*Math.PI);for(let T=0;T<=a;T++){const C=T%a/a,P=l(A,C);p[f*3]=P.x,p[f*3+1]=P.y,p[f*3+2]=P.z,w[f*2]=A,w[f*2+1]=T/a,n[f]=P.sulcusDepth,s[f]=P.gyralHeight,r[f]=P.lobeIndex,d[f]=P.phase,f++}}const m=[];for(let b=0;b<t;b++)for(let M=0;M<a;M++){const A=b*c+M,T=(b+1)*c+M,C=(b+1)*c+(M+1),P=b*c+(M+1);m.push(A,T,P),m.push(T,C,P)}const g=new $;g.setAttribute("position",new R(p,3)),g.setAttribute("uv",new R(w,2)),g.setAttribute("aSulcusDepth",new R(n,1)),g.setAttribute("aGyralHeight",new R(s,1)),g.setAttribute("aLobeIndex",new R(r,1)),g.setAttribute("aCorticalPhase",new R(d,1)),g.setIndex(m),g.computeVertexNormals();const y=g.getAttribute("normal");for(let b=0;b<=t;b++){const M=b*c,A=b*c+a,T=y.getX(M)+y.getX(A),C=y.getY(M)+y.getY(A),P=y.getZ(M)+y.getZ(A),u=Math.hypot(T,C,P)||1;y.setXYZ(M,T/u,C/u,P/u),y.setXYZ(A,T/u,C/u,P/u)}return y.needsUpdate=!0,g}function V(t){let a=0,l=0;const c=Object.keys(t[0].attributes);for(const n of t)a+=n.getAttribute("position").count,l+=n.index?n.index.count:n.getAttribute("position").count;const h=new $;for(const n of c){const s=t[0].getAttribute(n).itemSize,r=new Float32Array(a*s);let d=0;for(const f of t){const m=f.getAttribute(n);r.set(m.array,d),d+=m.count*s}h.setAttribute(n,new R(r,s))}const i=a>65535?new Uint32Array(l):new Uint16Array(l);let p=0,w=0;for(const n of t){const s=n.getAttribute("position").count;if(n.index){const r=n.index.array;for(let d=0;d<r.length;d++)i[p++]=r[d]+w}else for(let r=0;r<s;r++)i[p++]=r+w;w+=s,n.dispose()}return h.setIndex(new R(i,1)),h}function he(t){return ce(96,72,(c,h)=>{const i=h*Math.PI*2,p=Math.sin(c*Math.PI),w=Math.pow(Math.max(0,p),.56),n=-.98+c*1.98,s=-.06+.8*Math.pow(Math.max(0,p),.54)*(1+.08*Math.sin((c-.18)*Math.PI)),r=Y(.24,.4,c)*(1-Y(.64,.77,c)),d=-.13+.09*Y(.04,.28,c),f=-.14+.08*Y(.76,.98,c),m=c<.5?d:f,g=Math.sin(i),y=Math.cos(i),b=Math.max(0,g),M=Math.max(0,-g),A=.58*w*(1+.1*Math.exp(-Math.pow((c-.42)/.22,2))-.08*Y(.68,.98,c)),T=-.25*r*Math.pow(b,.65),C=Math.PI*(.58-(c-.35)*.26),P=Math.atan2(Math.sin(i-C),Math.cos(i-C)),u=r*b*Math.exp(-Math.pow(P/.14,2)),S=.022+.018*(1-w);let G;if(g>=0){const le=Math.pow(g,.78);G=S+A*le*(1-.26*u);const ve=r*Y(0,.35,i-C)*b;G+=.055*ve}else{const le=Y(.28,.4,c)*(1-Y(.64,.76,c))*Y(-.35,.25,-Math.abs(y-.05));G=S+.014*(1-Math.pow(M,.5))+.045*le*M}const U=.5*(s+m+T),H=Math.max(.018,.5*(s-(m+T))),Z=Math.sign(y)*Math.pow(Math.abs(y),.84),X=U+H*Z-.028*u;let x=n;const o=r>.25&&g>.15&&i>C&&i<Math.PI*.96;o&&(x+=.045*r*Math.sin((i-C)/(Math.PI-C)*Math.PI));const v=Ae(t*G,X,x,t,M),F=Math.min(1,Math.max(v.sulcusDepth,u*.95)),I=Math.max(0,v.gyralHeight*(1-u*.78)),N=(.034*w+.006)*(1-M*.55),W=(I-.42)*N,O=g>=0?g:-.15*M,D=y,L=(c-.5)*.35,z=Math.hypot(O,D,L)||1,B=t*Math.max(.016,G+W*(O/z)),_=X+W*(D/z),q=x+W*(L/z)*.55,Q=Pe(B,_,q,o),ne=(Math.sin(B*37.3+_*51.7+q*29.1)*43758.5453%1+1)%1;return{x:B,y:_,z:q,sulcusDepth:F,gyralHeight:I,lobeIndex:ie[Q],phase:ne*Math.PI*2}})}function Ce(){const t=[];for(const a of[-1,1])t.push(ce(48,44,(l,c)=>{const h=c*Math.PI*2,i=Math.sin(l*Math.PI),p=Math.pow(Math.max(0,i),.62),w=-.85+l*.57,n=Math.sin(h),s=Math.cos(h),r=.4*p*(1+.14*Math.sin(l*Math.PI)),d=.185*p,f=n>=0?.012+r*Math.pow(n,.8):.012+.03*(1-Math.pow(-n,.6)),m=-.32+.045*Math.sin(l*Math.PI)-.03*Math.max(0,n),g=m+d*Math.sign(s)*Math.pow(Math.abs(s),.85),y=te(g*54+w*8.5+Math.sin(f*9)*.65,.54),b=Math.exp(-Math.pow((g-m)/.022,2))*Math.max(0,n)*.65,M=Math.max(.04,y*(1-b*.7)),A=1-M,T=(M-.45)*.016*p;return{x:a*(f+T*Math.max(0,n)),y:g+T*s*.6,z:w+T*(l-.5)*.4,sulcusDepth:A,gyralHeight:M,lobeIndex:ie.alignment,phase:(l*7.3+c*5.1)%1*Math.PI*2}}));return V(t)}function Ie(){return ce(44,36,(t,a)=>{const l=a*Math.PI*2,c=Y(0,.06,t)*(1-Y(.93,1,t)),h=-.84+t*.79,i=Math.exp(-Math.pow((t-.66)/.16,2)),p=Math.exp(-Math.pow((t-.36)/.11,2)),w=-.25+t*.21+i*.045,n=(.078+.048*t+.058*i+.014*p)*c,s=(.072+.036*t+.068*i+.012*p)*c,r=Math.sin(l),d=Math.cos(l),f=Math.exp(-Math.pow(r/.16,2))*Math.max(0,d)*.14,m=i*te(h*58+Math.cos(r*3)*.8,.65),g=(1-i)*te(l*6,.65),y=.35+.45*(m+g*.7)*(1-f*2.5),b=n*(1-f*.35)+(y-.5)*.006,M=s*(1+(d>0?i*.22:-i*.12)-f);return{x:r*b,y:h,z:w+d*M,sulcusDepth:Math.max(0,Math.min(1,1-y)),gyralHeight:Math.max(0,Math.min(1,y)),lobeIndex:ie.alignment,phase:a*Math.PI*2}})}function Te(){return ce(40,24,(t,a)=>{const l=a*Math.PI*2,c=Math.pow(Math.sin(t*Math.PI),.42),h=(1-t)*Math.PI*1.08-.04,i=Math.cos(h)*.365+.015,p=.03+Math.sin(h)*.175,w=1+.45*Math.pow(Math.cos(t*Math.PI),4),n=.165*c*(1+.22*Math.sin(t*Math.PI)),s=.032*c*w,r=Math.sin(l)*n,d=Math.cos(l)*s;return{x:r,y:p+d*Math.sin(h),z:i+d*Math.cos(h),sulcusDepth:.2,gyralHeight:.8,lobeIndex:ie.working,phase:t*Math.PI*2}})}function Le(){const t=[];for(const a of[-1,1]){const l=[new e(a*.065,.08,.29),new e(a*.085,.135,.08),new e(a*.135,.09,-.18),new e(a*.175,-.04,-.26),new e(a*.225,-.145,-.02),new e(a*.205,-.165,.13)],c=new K(l),h=new re(c,44,.028,12,!1),i=h.getAttribute("position").count,p=h.getAttribute("position");for(let w=0;w<i;w++){const n=Math.floor(w/13)/44,s=Math.sin(Math.max(.06,Math.min(.94,n))*Math.PI),r=c.getPoint(Math.min(1,n)),d=p.getX(w)-r.x,f=p.getY(w)-r.y,m=p.getZ(w)-r.z,g=1+.55*Math.exp(-Math.pow((n-.45)/.14,2)),y=(.35+.65*s)*g;p.setXYZ(w,r.x+d*y,r.y+f*y,r.z+m*y)}h.computeVertexNormals(),h.setAttribute("aSulcusDepth",new R(new Float32Array(i).fill(.15),1)),h.setAttribute("aGyralHeight",new R(new Float32Array(i).fill(.85),1)),h.setAttribute("aLobeIndex",new R(new Float32Array(i).fill(2),1)),h.setAttribute("aCorticalPhase",new R(new Float32Array(i).fill(0),1)),t.push(h)}return V(t)}function j(t,a,l){const c=t.getAttribute("position").count;return t.setAttribute("aSulcusDepth",new R(new Float32Array(c).fill(.1),1)),t.setAttribute("aGyralHeight",new R(new Float32Array(c).fill(.9),1)),t.setAttribute("aLobeIndex",new R(new Float32Array(c).fill(a),1)),t.setAttribute("aCorticalPhase",new R(new Float32Array(c).fill(l),1)),t}function Ge(){const t=[];for(const a of[-1,1]){const l=new ee(1,24,18);l.scale(.072,.064,.118),l.rotateY(a*-.14),l.translate(a*.088,.012,-.025),t.push(j(l,4,1.2))}return V(t)}function Ne(){const t=[];for(const x of[-1,1]){const o=new ee(1,24,18,x>0?-Math.PI*.42:Math.PI*.58,Math.PI*.84,Math.PI*.14,Math.PI*.72);o.scale(.088,.078,.138),o.rotateY(x*-.14),o.translate(x*.092,.012,-.025),o.computeVertexNormals(),t.push(j(o,4,.4))}const a=V(t),l=new pe(a),c=[];for(const x of[-1,1]){const o=new ee(1,20,16);o.scale(.036,.032,.048),o.rotateY(x*-.18),o.translate(x*.106,-.018,-.105),c.push(j(o,3,1.1))}const h=V(c),i=[];for(const x of[-1,1]){const o=new ee(1,20,16);o.scale(.033,.038,.056),o.rotateY(x*-.08),o.translate(x*.056,.032,.042),i.push(j(o,0,1.9))}const p=V(i),w=[];for(const x of[-1,1]){const o=new ee(1,20,16);o.scale(.034,.038,.054),o.rotateY(x*-.16),o.translate(x*.112,.026,.024),w.push(j(o,1,2.7))}const n=V(w),s=[];for(const x of[-1,1]){const o=new fe(.028,2);o.scale(.95,.88,1.25),o.translate(x*.078,.004,-.034),s.push(j(o,2,3.5))}const r=V(s),d=new K([new e(-.058,.01,-.022),new e(-.024,.017,-.018),new e(0,.019,-.016),new e(.024,.017,-.018),new e(.058,.01,-.022)]),f=new re(d,20,.015,12,!1),m=j(f,4,4.2),g=[],y=[],b=[],M=[],A=[];let T=9021042;const C=()=>(T=T*1664525+1013904223>>>0,T/4294967296),P=(x,o,v,F)=>{const I=new K(x),N=28,W=I.getPoints(N),O=new E(o),D=new E(v),L=new E,z=C();for(let B=0;B<N;B++){const _=B/N,q=(B+1)/N,Q=W[B],ne=W[B+1];g.push(Q.x,Q.y,Q.z,ne.x,ne.y,ne.z),L.copy(O).lerp(D,_),y.push(L.r,L.g,L.b),L.copy(O).lerp(D,q),y.push(L.r,L.g,L.b),b.push(_,q),M.push(z,z),A.push(F,F)}};for(const x of[-1,1]){for(let o=0;o<5;o++){const v=(o/4-.5)*.14;P([new e(x*.056,.032,.042),new e(x*(.11+v*.25),.12+v*.3,.24),new e(x*(.2+v*.45),.24+v*.5,.52+v*.2)],"#22d3ee","#38bdf8",oe.md)}for(let o=0;o<5;o++){const v=(o/4-.5)*.16;P([new e(x*.112,.026,.024),new e(x*(.19+v*.3),.24,.02+v*.5),new e(x*(.28+v*.4),.46+v*.2,-.04+v*.7)],"#c084fc","#e9d5ff",oe.vavl)}for(let o=0;o<5;o++){const v=(o/4-.5)*.16,F=o%2===1;P(F?[new e(x*.106,-.018,-.105),new e(x*.24,-.09+v*.25,-.06+v*.3),new e(x*.38,-.15+v*.35,.08+v*.4)]:[new e(x*.106,-.018,-.105),new e(x*(.17+v*.3),.02+v*.3,-.32),new e(x*(.22+v*.45),.09+v*.4,-.58)],"#f59e0b",F?"#22d3ee":"#f472b6",oe.lgn)}for(let o=0;o<3;o++){const v=(o/2-.5)*.14;P([new e(x*.078,.004,-.034),new e(x*.14,-.14,-.22+v*.3),new e(x*(.2+v*.4),-.28,-.44+v*.3)],"#fbbf24","#34d399",oe.cm)}for(let o=0;o<3;o++){const v=(o/2-.5)*.14;P([new e(x*.145,-.02+v*.3,-.11+v*.8),new e(x*.165,.04+v*.25,0+v*.7),new e(x*.125,.06,.09+v*.4)],"#34d399","#6ee7b7",oe.trn)}}for(let x=0;x<3;x++){const o=(x-1)*.025;P([new e(-.088,.012,-.022+o),new e(0,.022,-.016+o*.5),new e(.088,.012,-.022+o)],"#38bdf8","#6ee7b7",oe.massa)}const u=new $;u.setAttribute("position",new k(g,3)),u.setAttribute("color",new k(y,3)),u.setAttribute("aTractProgress",new k(b,1)),u.setAttribute("aTractSeed",new k(M,1)),u.setAttribute("aNucleusIndex",new k(A,1));const S=[],G=[],U=[],H=[],Z=[];for(const x of[-1,1]){const o=[{start:[x*.34,-.52,.22],colA:"#38bdf8",colB:"#34d399",nuc:0},{start:[x*.38,-.56,-.04],colA:"#f59e0b",colB:"#34d399",nuc:1},{start:[x*.32,-.58,-.28],colA:"#f43f5e",colB:"#fb7185",nuc:0}];for(const v of o){const F=new K([new e(v.start[0],v.start[1],v.start[2]),new e(v.start[0]*.68,-.24,v.start[2]*.55),new e(x*.152,.008,v.start[2]*.25-.02)]),I=22,N=F.getPoints(I),W=new E(v.colA),O=new E(v.colB),D=new E,L=C();for(let z=0;z<I;z++){const B=z/I,_=(z+1)/I;S.push(N[z].x,N[z].y,N[z].z,N[z+1].x,N[z+1].y,N[z+1].z),D.copy(W).lerp(O,B),G.push(D.r,D.g,D.b),D.copy(W).lerp(O,_),G.push(D.r,D.g,D.b),U.push(B,_),H.push(L,L),Z.push(v.nuc,v.nuc)}}}const X=new $;return X.setAttribute("position",new k(S,3)),X.setAttribute("color",new k(G,3)),X.setAttribute("aTractProgress",new k(U,1)),X.setAttribute("aTractSeed",new k(H,1)),X.setAttribute("aNucleusIndex",new k(Z,1)),{nucleiGeometries:{trn:a,lgn:h,md:p,vavl:n,cm:r,massa:m},trnLatticeGeometry:l,thalamocorticalRadiationGeometry:u,peripheralAfferentGeometry:X}}function De(){const t=[];for(const u of[-1,1]){const S=new we(.036,.042,.012,16,2);S.scale(.85,1,1.45),S.translate(u*.056,-.328,.625),S.computeVertexNormals(),t.push(j(S,0,.3))}const a=V(t),l=new pe(a),c=[];for(const u of[-1,1]){const S=new ee(1,20,16);S.scale(.032,.024,.058),S.rotateY(u*.06),S.translate(u*.068,-.277,.591),c.push(j(S,0,1))}const h=V(c),i=[];for(const u of[-1,1]){const S=new K([new e(u*.072,-.274,.545),new e(u*.135,-.245,.415),new e(u*.205,-.218,.265)]),G=new re(S,22,.011,10,!1);i.push(j(G,2,1.8))}const p=V(i),w=[];for(const u of[-1,1]){const S=new K([new e(u*.205,-.214,.255),new e(u*.236,-.202,.195),new e(u*.248,-.196,.132)]),G=new re(S,18,.022,12,!1);w.push(j(G,2,2.5))}const n=V(w),s=[];for(const u of[-1,1]){const S=new ee(1,18,14);S.scale(.032,.028,.038),S.rotateY(u*-.22),S.translate(u*.204,-.222,.068),s.push(j(S,4,3.3))}const r=V(s),d=[];for(const u of[-1,1]){const S=new fe(.019,1);S.scale(.9,.85,1.3),S.translate(u*.042,-.295,.545),d.push(j(S,1,4))}const f=V(d),m=[],g=[],y=[],b=[],M=[];let A=3141592;const T=()=>(A=A*1664525+1013904223>>>0,A/4294967296),C=(u,S,G,U)=>{const H=new K(u),Z=24,X=H.getPoints(Z),x=new E(S),o=new E(G),v=new E,F=T();for(let I=0;I<Z;I++){const N=I/Z,W=(I+1)/Z,O=X[I],D=X[I+1];m.push(O.x,O.y,O.z,D.x,D.y,D.z),v.copy(x).lerp(o,N),g.push(v.r,v.g,v.b),v.copy(x).lerp(o,W),g.push(v.r,v.g,v.b),y.push(N,W),b.push(F,F),M.push(U,U)}};for(const u of[-1,1]){for(let S=0;S<3;S++){const G=(S-1)*.016;C([new e(u*(.056+G),-.44,.68),new e(u*(.056+G),-.328,.625),new e(u*(.068+G*.5),-.277,.591)],"#10b981","#2dd4bf",J.orn)}for(let S=0;S<4;S++){const G=(S/3-.5)*.03;C([new e(u*.068,-.277+G*.3,.591),new e(u*(.138+G),-.245+G*.3,.415),new e(u*(.232+G),-.205,.195)],S%2===0?"#2dd4bf":"#38bdf8","#a855f7",S<2?J.glom:J.lot)}C([new e(u*.232,-.205,.195),new e(u*.31,-.14,.15),new e(u*.36,-.06,.1)],"#a855f7","#22d3ee",J.pir),C([new e(u*.232,-.205,.195),new e(u*.142,-.092,.118),new e(u*.056,.032,.042)],"#a855f7","#22d3ee",J.pir),C([new e(u*.205,-.218,.255),new e(u*.214,-.22,.155),new e(u*.204,-.222,.068)],"#38bdf8","#f43f5e",J.amyg),C([new e(u*.204,-.222,.068),new e(u*.125,-.252,.34),new e(u*.068,-.277,.591)],"#f43f5e","#2dd4bf",J.amyg),C([new e(u*.042,-.4,.6),new e(u*.042,-.295,.545),new e(u*.122,-.262,.31),new e(u*.196,-.225,.078)],"#f59e0b","#f43f5e",J.vno)}const P=new $;return P.setAttribute("position",new k(m,3)),P.setAttribute("color",new k(g,3)),P.setAttribute("aTractProgress",new k(y,1)),P.setAttribute("aTractSeed",new k(b,1)),P.setAttribute("aNucleusIndex",new k(M,1)),{subregionGeometries:{orn:a,glom:h,lot:p,pir:n,amyg:r,vno:f},cribriformLatticeGeometry:l,olfactoryTractGeometry:P}}function ze(){const t=[];for(const a of[-1,1]){const l=[new e(a*.18,-.175,.16),new e(a*.225,-.185,.04),new e(a*.21,-.13,-.12),new e(a*.145,-.01,-.2),new e(a*.065,.085,-.1),new e(a*.028,.075,.05),new e(a*.024,-.035,.09)],c=new K(l),h=new re(c,44,.021,12,!1),i=h.getAttribute("position").count,p=h.getAttribute("position");for(let w=0;w<i;w++){const n=Math.floor(w/13)/44,s=c.getPoint(Math.min(1,n)),r=1.35*(1-.62*n)*Math.sin(Math.max(.08,Math.min(.95,n))*Math.PI);p.setXYZ(w,s.x+(p.getX(w)-s.x)*r,s.y+(p.getY(w)-s.y)*r,s.z+(p.getZ(w)-s.z)*r)}h.computeVertexNormals(),h.setAttribute("aSulcusDepth",new R(new Float32Array(i).fill(.12),1)),h.setAttribute("aGyralHeight",new R(new Float32Array(i).fill(.88),1)),h.setAttribute("aLobeIndex",new R(new Float32Array(i).fill(3),1)),h.setAttribute("aCorticalPhase",new R(new Float32Array(i).fill(2.4),1)),t.push(h)}return V(t)}function ke(){const t=[],a=[],l=[],c=[];let h=133742;const i=()=>(h=h*1664525+1013904223>>>0,h/4294967296),p=(n,s,r)=>{const d=new K(n),f=32,m=d.getPoints(f),g=new E(s),y=new E(r),b=new E,M=i();for(let A=0;A<f;A++){const T=A/f,C=(A+1)/f,P=m[A],u=m[A+1];t.push(P.x,P.y,P.z,u.x,u.y,u.z),b.copy(g).lerp(y,T),a.push(b.r,b.g,b.b),b.copy(g).lerp(y,C),a.push(b.r,b.g,b.b),l.push(T,C),c.push(M,M)}};for(let n=0;n<22;n++){const s=n/21,r=-.34+s*.72,d=.08+.13*Math.sin(s*Math.PI),f=-.62+s*1.32+(i()-.5)*.12,m=.24+.28*Math.sin(s*Math.PI)+(i()-.5)*.14,g=.34+.14*Math.sin(s*Math.PI);p([new e(-g,m,f),new e(-.14,d+.03,(r+f)*.5),new e(0,d,r),new e(.14,d+.03,(r+f)*.5),new e(g,m,f)],"#38bdf8","#c084fc")}for(const n of[-1,1]){for(let s=0;s<14;s++){const r=(s/13-.5)*.14;p([new e(n*(.3+r*.4),.18+r,.54+r*.5),new e(n*(.34+r*.5),.36+r*.6,.12),new e(n*(.38+r*.4),.18+r*.4,-.26),new e(n*(.4+r*.3),-.1+r*.4,.04),new e(n*(.34+r*.3),-.18+r*.3,.24)],"#22d3ee","#e879f9")}for(let s=0;s<12;s++){const r=s/11,d=-.58+r*1.24,f=.28+.34*Math.sin(r*Math.PI),m=n*(.2+.22*Math.sin(r*Math.PI)+(i()-.5)*.08);p([new e(n*.035,-.62-i()*.16,-.2),new e(n*.06,-.26,-.06),new e(n*.085,.02,-.02),new e(m*.62,f*.58,d*.62),new e(m,f,d)],"#34d399","#38bdf8")}for(let s=0;s<6;s++){const r=(s/5-.5)*.18;p([new e(n*(.24+r*.5),-.34+r*.3,-.58+r*.4),new e(n*.11,-.2,-.24),new e(0,-.04,-.06),new e(-n*.08,.03,.02)],"#34d399","#f472b6")}}const w=new $;return w.setAttribute("position",new k(t,3)),w.setAttribute("color",new k(a,3)),w.setAttribute("aTractProgress",new k(l,1)),w.setAttribute("aTractSeed",new k(c,1)),w}function Fe(){const t=[],a=[],l=(d,f,m,g,y,b,M,A=1)=>{t.push(d,f,m,g,y,b),a.push(M.r*A,M.g*A,M.b*A,M.r*A,M.g*A,M.b*A)},c=new E("#0ea5e9"),h=new E("#334155"),i=new E("#38bdf8"),p=1.38,w=-.06,n=144;for(let d=0;d<n;d++){const f=d/n*Math.PI*2,m=(d+1)/n*Math.PI*2;if(l(Math.cos(f)*p,w,Math.sin(f)*p,Math.cos(m)*p,w,Math.sin(m)*p,d%12===0?c:h,d%12===0?.85:.42),d%4===0){const g=d%12===0,y=g?.048:.022;l(Math.cos(f)*p,w,Math.sin(f)*p,Math.cos(f)*(p+y),w,Math.sin(f)*(p+y),g?i:h,g?.9:.45)}}const s=1.26;for(let d=-36;d<36;d++){const f=d/72*Math.PI,m=(d+1)/72*Math.PI;l(Math.sin(f)*s,Math.cos(f)*s*.86-.04,0,Math.sin(m)*s,Math.cos(m)*s*.86-.04,0,h,.28)}for(let d=-40;d<40;d++){const f=d/80*Math.PI*1.05,m=(d+1)/80*Math.PI*1.05;l(0,Math.cos(f)*s*.86-.04,Math.sin(f)*s,0,Math.cos(m)*s*.86-.04,Math.sin(m)*s,h,.24)}const r=new $;return r.setAttribute("position",new k(t,3)),r.setAttribute("color",new k(a,3)),r}function Ee(t,a){const c={working:[],procedural:[],semantic:[],episodic:[],alignment:[]};let h=20261116;const i=()=>(h=h*1664525+1013904223>>>0,h/4294967296),p=t.getAttribute("position"),w=t.getAttribute("aLobeIndex"),n=Math.max(1,Math.floor(p.count/2400));for(let m=0;m<p.count;m+=n){const g=Math.round(w.getX(m))%5,y=se[g]||"semantic";if(y==="alignment")continue;const b=.72+i()*.21,M=(i()-.5)*.022,A=(i()-.5)*.022,T=(i()-.5)*.022;c[y].push([p.getX(m)*b+M,p.getY(m)*b+A,p.getZ(m)*b+T])}const s=a.getAttribute("position"),r=Math.max(1,Math.floor(s.count/600));for(let m=0;m<s.count;m+=r){const g=.76+i()*.19;c.alignment.push([s.getX(m)*g+(i()-.5)*.018,s.getY(m)*g+(i()-.5)*.016,s.getZ(m)*g+(i()-.5)*.018])}const d=[];let f=0;for(const m of se){const g=c[m],y=[];for(let b=0;b<192&&g.length>0;b++){const M=Math.floor(b*.61803398875%1*g.length);y.push(g[M])}for(let b=0;b<y.length;b++)d.push({index:f++,lobe:m,lobeRank:b,position:y[b],phase:f*1.6180339887%(Math.PI*2),birthMonthHint:Math.round(b/192*48)})}return d}function Oe(){const t=he(-1),a=he(1),l=V([t,a]),c=Ce(),h=Ie(),i=Te(),p=Le(),w=Ge(),n=Ne(),s=De(),r=ze(),d=ke(),f=Fe(),m=[],g=[],y=(o,v,F)=>{const I=o.getAttribute("position"),N=o.getAttribute("aSulcusDepth"),W=o.getAttribute("aLobeIndex"),O=o.getIndex();if(!O)return;const D=O.array,L=new E;for(let z=0;z<D.length;z+=3*F){const B=D[z],_=D[z+1],q=D[z+2];if(N.getX(B)>v&&N.getX(_)>v){const Q=se[Math.round(W.getX(B))%5]||"semantic";L.set(me[Q].hex).multiplyScalar(.58),m.push(I.getX(B)*1.002,I.getY(B)*1.002,I.getZ(B)*1.002,I.getX(_)*1.002,I.getY(_)*1.002,I.getZ(_)*1.002),g.push(L.r,L.g,L.b,L.r,L.g,L.b)}else if(N.getX(_)>v&&N.getX(q)>v){const Q=se[Math.round(W.getX(_))%5]||"semantic";L.set(me[Q].hex).multiplyScalar(.58),m.push(I.getX(_)*1.002,I.getY(_)*1.002,I.getZ(_)*1.002,I.getX(q)*1.002,I.getY(q)*1.002,I.getZ(q)*1.002),g.push(L.r,L.g,L.b,L.r,L.g,L.b)}}};y(l,.58,2),y(c,.62,2);const b=new $;b.setAttribute("position",new k(m,3)),b.setAttribute("color",new k(g,3));const M=l.getAttribute("position"),A=l.getAttribute("aGyralHeight"),T=l.getAttribute("aLobeIndex"),C=850,P=new Float32Array(C*3),u=new Float32Array(C*3),S=new Float32Array(C),G=Math.max(1,Math.floor(M.count/C)),U=new E;let H=0;for(let o=0;o<M.count&&H<C;o+=G){const F=A.getX(o)<.42&&o+3<M.count?o+3:o,I=M.getX(F)*.992,N=M.getY(F)*.992,W=M.getZ(F)*.992,O=Math.round(T.getX(F))%5,D=se[O]||"semantic";U.set(me[D].hex),P[H*3]=I,P[H*3+1]=N,P[H*3+2]=W,u[H*3]=U.r,u[H*3+1]=U.g,u[H*3+2]=U.b,S[H]=H*1.6180339887%(Math.PI*2),H++}const X=[{azDeg:28,elDeg:18,radius:1.54,lobe:"working",soma:[-.18,.22,.44]},{azDeg:-32,elDeg:22,radius:1.54,lobe:"working",soma:[.18,.22,.44]},{azDeg:78,elDeg:28,radius:1.56,lobe:"procedural",soma:[.18,.34,-.02]},{azDeg:-82,elDeg:8,radius:1.55,lobe:"semantic",soma:[-.24,-.08,.1]},{azDeg:112,elDeg:-4,radius:1.55,lobe:"semantic",soma:[.24,-.08,.1]},{azDeg:156,elDeg:14,radius:1.56,lobe:"episodic",soma:[.16,.08,-.46]},{azDeg:-148,elDeg:12,radius:1.56,lobe:"episodic",soma:[-.16,.08,-.46]},{azDeg:180,elDeg:-20,radius:1.52,lobe:"alignment",soma:[0,-.26,-.3]}].map((o,v)=>{const F=o.azDeg*Math.PI/180,I=o.elDeg*Math.PI/180,N=Math.cos(I);return{index:v,position:[Number((Math.sin(F)*N*o.radius).toFixed(4)),Number((Math.sin(I)*o.radius).toFixed(4)),Number((Math.cos(F)*N*o.radius).toFixed(4))],somaTarget:o.soma,lobe:o.lobe,ringElevationDeg:o.elDeg,azimuthDeg:o.azDeg}}),x=Ee(l,c);return{cerebrumGeometry:l,cerebellumGeometry:c,brainstemGeometry:h,corpusCallosumGeometry:i,ventriclesGeometry:p,thalamusGeometry:w,dthalamusNucleiGeometries:n.nucleiGeometries,trnLatticeGeometry:n.trnLatticeGeometry,thalamocorticalRadiationGeometry:n.thalamocorticalRadiationGeometry,peripheralAfferentGeometry:n.peripheralAfferentGeometry,dolfactorySubregionGeometries:s.subregionGeometries,cribriformLatticeGeometry:s.cribriformLatticeGeometry,olfactoryTractGeometry:s.olfactoryTractGeometry,hippocampusGeometry:r,dtiTractGeometry:d,sulcalContourGeometry:b,microSynapsePositions:P,microSynapseColors:u,microSynapsePhases:S,stereotacticFrameGeometry:f,orbitalStations:X,capsuleLoci:x,dispose:()=>{l.dispose(),c.dispose(),h.dispose(),i.dispose(),p.dispose(),w.dispose();for(const o of xe)n.nucleiGeometries[o].dispose();n.trnLatticeGeometry.dispose(),n.thalamocorticalRadiationGeometry.dispose(),n.peripheralAfferentGeometry.dispose();for(const o of Se)s.subregionGeometries[o].dispose();s.cribriformLatticeGeometry.dispose(),s.olfactoryTractGeometry.dispose(),r.dispose(),d.dispose(),b.dispose(),f.dispose()}}}const Re=8,He=`
  attribute float aSulcusDepth;
  attribute float aGyralHeight;
  attribute float aLobeIndex;
  attribute float aCorticalPhase;

  uniform float uTime;
  uniform float uMotionScale;

  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying float vSulcusDepth;
  varying float vGyralHeight;
  varying float vLobeIndex;
  varying float vCorticalPhase;

  void main() {
    // Subtle physiological 4D CSF / vascular micro-pulsation (< 0.45mm equivalent)
    float csfPulse = sin(uTime * 1.45 + position.y * 3.2 + aCorticalPhase * 0.25) * 0.0022 * uMotionScale;
    vec3 displaced = position + normal * csfPulse * (0.4 + 0.6 * aGyralHeight);

    vLocalPos = displaced;
    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);

    vSulcusDepth = aSulcusDepth;
    vGyralHeight = aGyralHeight;
    vLobeIndex = aLobeIndex;
    vCorticalPhase = aCorticalPhase;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`,Be=`
  uniform float uTime;
  uniform float uShellOpacity;
  uniform float uBackPassScale;
  uniform int uSelectedLobe;
  uniform float uMotionScale;

  uniform vec3 uExciteCenters[8];
  uniform vec3 uExciteColors[8];
  uniform vec4 uExciteParams[8]; // x = strength, y = elapsedSec, z = radius, w = freqHz

  uniform vec4 uMorphicWave;     // x = strength, y = radiusFront, z = isSiren, w = reserved
  uniform vec3 uMorphicColor;
  uniform vec4 uSliceConfig;     // x = enabled, y = axis (0=Y, 1=X, 2=Z), z = offset, w = pruneSideFade

  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying float vSulcusDepth;
  varying float vGyralHeight;
  varying float vLobeIndex;
  varying float vCorticalPhase;

  vec3 getLobeTint(int idx) {
    if (idx == 0) return vec3(0.06, 0.68, 0.98); // Working: Prefrontal Cyan-Sapphire
    if (idx == 1) return vec3(0.62, 0.34, 0.98); // Procedural: Parietal Violet-Amethyst
    if (idx == 2) return vec3(0.08, 0.80, 0.88); // Semantic: Temporal Teal-Cyan
    if (idx == 3) return vec3(0.88, 0.30, 0.68); // Episodic: Occipital Rose-Orchid
    return vec3(0.12, 0.82, 0.58);               // Alignment: Cerebellar-Brainstem Emerald-Cyan
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

    // Dual-band clinical holographic Fresnel: transparent window straight-on so tiny daether.to
    // micro-capsules inside the brain stay razor-clear, luminous rim along every folded gyrus!
    float fresnelRim = pow(1.0 - ndotv, 2.35);
    float fresnelSpec = pow(1.0 - ndotv, 5.5);

    int lobeIdx = int(floor(vLobeIndex + 0.5));
    vec3 lobeCol = getLobeTint(lobeIdx);

    // Base neurology hospital holographic palette: deep sapphire-indigo sulci -> luminous cyan/violet gyri
    vec3 deepSulcusCol = vec3(0.012, 0.045, 0.125);
    vec3 crownBaseCol = mix(vec3(0.04, 0.28, 0.54), lobeCol * 0.72, 0.48);
    vec3 tissueCol = mix(crownBaseCol, deepSulcusCol, clamp(vSulcusDepth * 0.92, 0.0, 1.0));

    // Pial micro-sulcal contour glow: highlights the intricate cortical folds like 7T T2* neuroimaging
    float sulcusWallBand = smoothstep(0.32, 0.68, vSulcusDepth) * (1.0 - smoothstep(0.74, 0.98, vSulcusDepth));
    float gyralCrestGlow = smoothstep(0.62, 0.96, vGyralHeight);
    tissueCol += lobeCol * (sulcusWallBand * 0.18 + gyralCrestGlow * 0.22 * fresnelRim);

    // Sub-millimeter stereotactic holographic scanlines & interference shimmer
    float scanLine = 0.5 + 0.5 * sin(vLocalPos.y * 155.0 - uTime * 1.6 * uMotionScale);
    float microColumnWave = 0.5 + 0.5 * sin(uTime * 2.4 * uMotionScale + vCorticalPhase + vLocalPos.z * 14.0);
    tissueCol += vec3(0.14, 0.68, 0.96) * fresnelRim * (0.42 + 0.16 * scanLine);
    tissueCol += vec3(0.65, 0.90, 1.0) * fresnelSpec * 0.65;
    tissueCol += lobeCol * microColumnWave * gyralCrestGlow * 0.07;

    // 4D fMRI BOLD + 40Hz Gamma Electrophysiological Wave Propagation around accessed daether.to capsules
    float boldAlphaBoost = 0.0;
    for (int i = 0; i < 8; i++) {
      float strength = uExciteParams[i].x;
      if (strength > 0.005) {
        float elapsed = uExciteParams[i].y;
        float radius = max(0.12, uExciteParams[i].z);
        float dist = distance(vLocalPos, uExciteCenters[i]);
        float envelope = exp(-pow(dist / radius, 2.0)) * strength;

        // Traveling concentric cortical ripple wave from the accessed micro-capsule locus
        float waveFront = elapsed * 0.55 * max(0.25, uMotionScale);
        float ring = exp(-pow((dist - mod(waveFront, radius * 1.85)) / 0.038, 2.0)) * strength * smoothstep(radius * 2.1, 0.0, dist);
        float gammaOsc = 0.72 + 0.28 * sin(dist * 38.0 - uTime * 9.5 * uMotionScale);

        vec3 excCol = uExciteColors[i];
        tissueCol += excCol * (envelope * 0.85 * gammaOsc + ring * 0.95) * (0.45 + 0.55 * vGyralHeight);
        boldAlphaBoost += (envelope * 0.28 + ring * 0.32);
      }
    }

    // Global 3-Plane Morphic Resonance / Doctor Green Siren (#00e676) Harmonic Wave
    if (uMorphicWave.x > 0.005) {
      float rOrigin = length(vLocalPos);
      float shellRing = exp(-pow((rOrigin - uMorphicWave.y) / 0.09, 2.0)) * uMorphicWave.x;
      float ambientMorphic = uMorphicWave.x * 0.22 * (0.5 + 0.5 * fresnelRim);
      tissueCol += uMorphicColor * (shellRing * 1.35 + ambientMorphic);
      boldAlphaBoost += shellRing * 0.36 + uMorphicWave.x * 0.08;
    }

    // Lobe isolation dimming when operator selects a single cortical lobe
    float lobeFilterScale = 1.0;
    if (uSelectedLobe >= 0 && lobeIdx != uSelectedLobe) {
      lobeFilterScale = 0.24;
      tissueCol *= 0.42;
    }

    // Interactive 3D Multi-Axis MRI / LSH Tomographic Laser Slice Plane
    float sliceAlphaBoost = 0.0;
    float sliceSideAtten = 1.0;
    if (uSliceConfig.x > 0.5) {
      float coord = vLocalPos.y;
      if (uSliceConfig.y > 0.5 && uSliceConfig.y < 1.5) {
        coord = vLocalPos.x;
      } else if (uSliceConfig.y >= 1.5) {
        coord = vLocalPos.z;
      }
      float dSlice = coord - uSliceConfig.z;
      float laserCore = exp(-pow(dSlice / 0.009, 2.0));
      float laserHalo = exp(-pow(dSlice / 0.036, 2.0));
      vec3 sliceCol = mix(vec3(0.0, 0.95, 1.0), vec3(0.95, 0.98, 1.0), laserCore);
      tissueCol += sliceCol * (laserCore * 1.65 + laserHalo * 0.48);
      sliceAlphaBoost = laserCore * 0.72 + laserHalo * 0.18;

      if (uSliceConfig.w > 0.5 && dSlice < -0.015) {
        sliceSideAtten = 0.28;
        tissueCol *= 0.45;
      }
    }

    // Compute clinical glass transmission alpha: crystal-transparent through center, defined along folds & rims
    float baseAlpha =
      (0.055 + 0.34 * fresnelRim + 0.16 * fresnelSpec + 0.075 * sulcusWallBand) *
      uShellOpacity *
      uBackPassScale *
      lobeFilterScale *
      sliceSideAtten;

    float finalAlpha = clamp(baseAlpha + boldAlphaBoost * uBackPassScale + sliceAlphaBoost, 0.015, 0.92);

    gl_FragColor = vec4(tissueCol, finalAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function Xe(t=!1){const a=[],l=[],c=[];for(let p=0;p<Re;p++)a.push(new e(0,0,0)),l.push(new E("#00f2fe")),c.push(new ue(0,0,.28,40));const h={uTime:{value:0},uShellOpacity:{value:.76},uBackPassScale:{value:t?.42:1},uSelectedLobe:{value:-1},uMotionScale:{value:1},uExciteCenters:{value:a},uExciteColors:{value:l},uExciteParams:{value:c},uMorphicWave:{value:new ue(0,0,0,0)},uMorphicColor:{value:new E("#e879f9")},uSliceConfig:{value:new ue(0,0,0,0)}};return{material:new ae({uniforms:h,vertexShader:He,fragmentShader:Be,transparent:!0,depthWrite:!1,depthTest:!0,side:t?Me:ye,blending:be}),uniforms:h}}function Ve(t,a,l=.32){return new ae({uniforms:{uTime:{value:0},uBaseColor:{value:new E(t)},uRimColor:{value:new E(a)},uOpacity:{value:l}},vertexShader:`
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(abs(dot(normalize(vWorldNormal), V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.1);
        float pulse = 0.88 + 0.12 * sin(uTime * 2.1 + vWorldPos.z * 8.0);
        vec3 col = mix(uBaseColor * 0.45, uRimColor * 1.15, fresnel) * pulse;
        float alpha = clamp((0.14 + 0.68 * fresnel) * uOpacity, 0.02, 0.85);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,transparent:!0,depthWrite:!1,side:ge})}function Ye(){return new ae({uniforms:{uTime:{value:0},uOpacity:{value:.42},uMotionScale:{value:1}},vertexColors:!0,vertexShader:`
      attribute float aTractProgress;
      attribute float aTractSeed;
      varying vec3 vColor;
      varying float vProgress;
      varying float vSeed;
      void main() {
        vColor = color;
        vProgress = aTractProgress;
        vSeed = aTractSeed;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMotionScale;
      varying vec3 vColor;
      varying float vProgress;
      varying float vSeed;

      void main() {
        // Traveling bioluminescent action-potential packet along white-matter tract
        float head = fract(uTime * (0.22 + vSeed * 0.18) * uMotionScale + vSeed * 3.7);
        float dist = abs(vProgress - head);
        dist = min(dist, 1.0 - dist);
        float packet = exp(-pow(dist / 0.075, 2.0));
        float endFade = sin(clamp(vProgress, 0.02, 0.98) * 3.14159265);
        vec3 col = vColor * (0.42 + packet * 1.65) + vec3(0.8, 0.96, 1.0) * packet * 0.45;
        float alpha = clamp((0.18 + packet * 0.65) * endFade * uOpacity, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,transparent:!0,depthWrite:!1,blending:de})}function Ue(t=1){return new ae({uniforms:{uTime:{value:0},uOpacity:{value:.58},uMotionScale:{value:1},uSoloNucleus:{value:-1},uSpeedSign:{value:t}},vertexColors:!0,vertexShader:`
      attribute float aTractProgress;
      attribute float aTractSeed;
      attribute float aNucleusIndex;
      varying vec3 vColor;
      varying float vProgress;
      varying float vSeed;
      varying float vNucleusIndex;
      void main() {
        vColor = color;
        vProgress = aTractProgress;
        vSeed = aTractSeed;
        vNucleusIndex = aNucleusIndex;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMotionScale;
      uniform int uSoloNucleus;
      uniform float uSpeedSign;
      varying vec3 vColor;
      varying float vProgress;
      varying float vSeed;
      varying float vNucleusIndex;

      void main() {
        int nIdx = int(floor(vNucleusIndex + 0.5));
        float soloScale = 1.0;
        if (uSoloNucleus >= 0) {
          soloScale = (nIdx == uSoloNucleus) ? 1.85 : 0.14;
        }

        float head = fract(uTime * (0.34 + vSeed * 0.22) * uMotionScale * uSpeedSign + vSeed * 5.1);
        float dist = abs(vProgress - head);
        dist = min(dist, 1.0 - dist);
        float packet = exp(-pow(dist / 0.085, 2.0));
        float endFade = sin(clamp(vProgress, 0.03, 0.97) * 3.14159265);
        vec3 col = vColor * (0.48 + packet * 1.95) + vec3(0.9, 0.98, 1.0) * packet * 0.55;
        float alpha = clamp((0.22 + packet * 0.72) * endFade * uOpacity * soloScale, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,transparent:!0,depthWrite:!1,blending:de})}function Ze(){return new ae({uniforms:{uTime:{value:0},uOpacity:{value:.68},uPixelRatio:{value:1},uMotionScale:{value:1}},vertexColors:!0,vertexShader:`
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMotionScale;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = color;
        vTwinkle = 0.45 + 0.55 * sin(uTime * 2.2 * uMotionScale + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((3.6 + 1.8 * vTwinkle) * uPixelRatio / max(0.45, -mvPos.z), 1.2, 7.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,fragmentShader:`
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * 4.2);
        vec3 col = mix(vColor, vec3(0.95, 0.99, 1.0), core * 0.65);
        gl_FragColor = vec4(col, core * vTwinkle * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,transparent:!0,depthWrite:!1,blending:de})}function je(){return new ae({uniforms:{uTime:{value:0},uMotionScale:{value:1}},vertexShader:`
      attribute vec4 aCapsuleState;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vInstColor;
      varying vec4 vState;

      void main() {
        vState = aCapsuleState;
        #ifdef USE_INSTANCING_COLOR
          vInstColor = instanceColor;
        #else
          vInstColor = vec3(0.0, 0.95, 1.0);
        #endif
        vLocalPos = position;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform float uMotionScale;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vInstColor;
      varying vec4 vState;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.0);

        float excitation = vState.x;
        float statusCode = vState.y;
        float phase = vState.z;
        float focusFlag = vState.w;

        // WCAG 2.3.1 safe gentle oscillation (< 1.8 Hz, never > 3 flashes/sec)
        float gentlePulse = 0.84 + 0.16 * sin(uTime * 3.4 * uMotionScale + phase);
        // Equatorial photonic waist band & dual surgical end-cap collars on the tiny .aeth micro-capsule
        float equatorBand = exp(-pow(vLocalPos.y / 0.0032, 2.0));
        float capCollar = exp(-pow((abs(vLocalPos.y) - 0.0065) / 0.0018, 2.0));
        float innerNucleus = smoothstep(0.55, 1.0, ndotv);

        vec3 baseCol = vInstColor;
        // Pruned capsules appear dim ghosted slate-rose
        if (statusCode > 1.5 && statusCode < 2.5) {
          baseCol *= 0.35;
        }

        vec3 coreWhite = vec3(0.95, 0.99, 1.0);
        vec3 col =
          baseCol * (0.56 + 0.88 * fresnel + 0.62 * equatorBand + 0.38 * capCollar) * gentlePulse +
          coreWhite * (innerNucleus * (0.40 + 0.55 * excitation + 0.45 * focusFlag) + equatorBand * 0.34 + capCollar * 0.22) +
          baseCol * (excitation * 1.15 + focusFlag * 0.75);

        float alpha = statusCode > 1.5 && statusCode < 2.5 ? 0.36 : 0.96;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,transparent:!0,depthWrite:!0,side:ge})}export{We as D,se as I,ie as L,Re as M,xe as a,Se as b,Xe as c,Ye as d,Ue as e,Ze as f,Oe as g,je as h,Ve as i};
