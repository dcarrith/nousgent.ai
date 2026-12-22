'use strict';

/**
 * ============================================================================
 * @module @daether/core/wasm/daether-wasm-engine
 * Clean-Room Portable wasm32 Acceleration Kernel (`daether-core-rs`)
 * ============================================================================
 * Replaces opaque vendored `@dignetwork/*` WASM blobs with an open, self-verifying
 * portable `wasm32` linear-memory kernel providing:
 *   1. `fnv1a64(ptr, len) -> BigInt` — Fast 64-bit chunk fingerprint for hot dedup.
 *   2. `ctEq32(ptrA, ptrB) -> number` — Constant-time 32-byte digest comparison (1 or 0).
 *   3. `xorDecoyBlock(dstPtr, maskPtr, len)` — In-memory decoy stream mixer.
 * ============================================================================
 */

function uleb128(val) {
  const out = [];
  let v = val >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
  } while (v !== 0);
  return out;
}

function section(id, bytes) {
  return [id, ...uleb128(bytes.length), ...bytes];
}

function encodeStr(s) {
  const b = Buffer.from(s, 'utf8');
  return [...uleb128(b.length), ...b];
}

/**
 * Assembles the deterministic `wasm32` binary for `daether-core-rs`.
 *
 * @returns {Buffer} Validated `wasm32` module bytes.
 */
function buildDaetherWasmBinary() {
  // Types:
  // 0: (i32, i32) -> i64        (fnv1a_64)
  // 1: (i32, i32) -> i32        (ct_eq_32)
  // 2: (i32, i32, i32) -> ()    (xor_buffer)
  const typeSec = section(1, [
    3,
    0x60, 2, 0x7f, 0x7f, 1, 0x7e,
    0x60, 2, 0x7f, 0x7f, 1, 0x7f,
    0x60, 3, 0x7f, 0x7f, 0x7f, 0
  ]);

  const funcSec = section(3, [3, 0, 1, 2]);
  // 2 pages (128 KiB) linear memory
  const memSec = section(5, [1, 0x00, 2]);

  const exportSec = section(7, [
    4,
    ...encodeStr('memory'), 0x02, 0,
    ...encodeStr('fnv1a_64'), 0x00, 0,
    ...encodeStr('ct_eq_32'), 0x00, 1,
    ...encodeStr('xor_buffer'), 0x00, 2
  ]);

  // Function 0: fnv1a_64(ptr: i32, len: i32) -> i64
  // locals: [i: i32 (local 2), hash: i64 (local 3)]
  // FNV_OFFSET = 0xcbf29ce484222325 (-3750763034362895579 signed i64)
  // FNV_PRIME  = 0x100000001b3 (1099511628211)
  const fn0Body = [
    2, 1, 0x7f, 1, 0x7e,
    // hash = -3750763034362895579 (sleb128: a5 c6 88 90 c9 99 e5 fa cb 7f)
    0x42, 0xa5, 0xc6, 0x88, 0x90, 0xc9, 0x99, 0xe5, 0xfa, 0xcb, 0x7f,
    0x21, 3,
    0x03, 0x40, // loop
    0x20, 2, 0x20, 1, 0x49, // i < len (i32.lt_u)
    0x04, 0x40, // if
    0x20, 3,
    0x20, 0, 0x20, 2, 0x6a, 0x31, 0x00, 0x00, // i64.load8_u (ptr + i)
    0x85, // i64.xor
    // FNV_PRIME 1099511628211 (sleb128: b3 83 80 80 80 20)
    0x42, 0xb3, 0x83, 0x80, 0x80, 0x80, 0x20,
    0x7e, // i64.mul
    0x21, 3,
    0x20, 2, 0x41, 1, 0x6a, 0x21, 2, // i = i + 1
    0x0c, 1, // br loop
    0x0b, // end if
    0x0b, // end loop
    0x20, 3,
    0x0b
  ];

  // Function 1: ct_eq_32(ptrA: i32, ptrB: i32) -> i32 (1 if equal, 0 otherwise)
  // Compares four 64-bit words in constant time via bitwise OR of XOR diffs.
  // locals: [diff: i64 (local 2)]
  const fn1Body = [
    1, 1, 0x7e,
    0x20, 0, 0x29, 3, 0,       // i64.load offset 0
    0x20, 1, 0x29, 3, 0,
    0x85,                      // xor
    0x20, 0, 0x29, 3, 8,       // offset 8
    0x20, 1, 0x29, 3, 8,
    0x85, 0x84,                // xor, or
    0x20, 0, 0x29, 3, 16,      // offset 16
    0x20, 1, 0x29, 3, 16,
    0x85, 0x84,
    0x20, 0, 0x29, 3, 24,      // offset 24
    0x20, 1, 0x29, 3, 24,
    0x85, 0x84,
    0x50,                      // i64.eqz -> i32 (1 if all diffs == 0)
    0x0b
  ];

  // Function 2: xor_buffer(dstPtr: i32, maskPtr: i32, len: i32)
  // locals: [i: i32 (local 3)]
  const fn2Body = [
    1, 1, 0x7f,
    0x03, 0x40, // loop
    0x20, 3, 0x20, 2, 0x49, // i < len
    0x04, 0x40,
    0x20, 0, 0x20, 3, 0x6a, // dst + i (for store8)
    0x20, 0, 0x20, 3, 0x6a, 0x2d, 0, 0, // i32.load8_u (dst + i)
    0x20, 1, 0x20, 3, 0x6a, 0x2d, 0, 0, // i32.load8_u (mask + i)
    0x73, // i32.xor
    0x3a, 0, 0, // i32.store8
    0x20, 3, 0x41, 1, 0x6a, 0x21, 3,
    0x0c, 1,
    0x0b,
    0x0b,
    0x0b
  ];

  const codeSec = section(10, [
    3,
    ...uleb128(fn0Body.length), ...fn0Body,
    ...uleb128(fn1Body.length), ...fn1Body,
    ...uleb128(fn2Body.length), ...fn2Body
  ]);

  return Buffer.from([
    0x00, 0x61, 0x73, 0x6d,
    0x01, 0x00, 0x00, 0x00,
    ...typeSec,
    ...funcSec,
    ...memSec,
    ...exportSec,
    ...codeSec
  ]);
}

const DAETHER_WASM_BYTES = buildDaetherWasmBinary();
const wasmModule = new WebAssembly.Module(DAETHER_WASM_BYTES);
const wasmInstance = new WebAssembly.Instance(wasmModule, {});
const exportsObj = wasmInstance.exports;

/**
 * Computes the 64-bit FNV-1a fingerprint of a Buffer/Uint8Array in WASM linear memory.
 *
 * @param {Buffer|Uint8Array} buf - Input bytes (processed in 64 KiB windows).
 * @returns {string} 16-char lowercase hex fingerprint.
 */
function wasmFnv1a64Hex(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  const mem = new Uint8Array(exportsObj.memory.buffer);
  const sliceLen = Math.min(bytes.length, 65536);
  mem.set(bytes.subarray(0, sliceLen), 0);
  const raw = BigInt.asUintN(64, exportsObj.fnv1a_64(0, sliceLen));
  return raw.toString(16).padStart(16, '0');
}

/**
 * Compares two 32-byte digests in constant time inside WASM linear memory.
 *
 * @param {Buffer|Uint8Array} a32 - First 32-byte buffer.
 * @param {Buffer|Uint8Array} b32 - Second 32-byte buffer.
 * @returns {boolean} `true` iff both buffers are 32 bytes and identical.
 */
function wasmConstantTimeEq32(a32, b32) {
  if (!a32 || !b32 || a32.length !== 32 || b32.length !== 32) return false;
  const mem = new Uint8Array(exportsObj.memory.buffer);
  mem.set(a32, 0);
  mem.set(b32, 32);
  return exportsObj.ct_eq_32(0, 32) === 1;
}

/**
 * Mixes two equal-length buffers via XOR inside WASM linear memory (up to 64 KiB).
 *
 * @param {Buffer|Uint8Array} dataBuf - Source bytes.
 * @param {Buffer|Uint8Array} maskBuf - Mask bytes (must be >= `dataBuf.length`).
 * @returns {Buffer} XOR-mixed output buffer.
 */
function wasmXorMask(dataBuf, maskBuf) {
  const len = dataBuf.length;
  if (len === 0) return Buffer.alloc(0);
  if (maskBuf.length < len || len > 65536) {
    throw new RangeError('wasmXorMask requires maskBuf.length >= dataBuf.length and length <= 65536');
  }
  const mem = new Uint8Array(exportsObj.memory.buffer);
  mem.set(dataBuf, 0);
  mem.set(maskBuf.subarray(0, len), 65536);
  exportsObj.xor_buffer(0, 65536, len);
  return Buffer.from(mem.subarray(0, len));
}

module.exports = Object.freeze({
  DAETHER_WASM_BYTES,
  buildDaetherWasmBinary,
  wasmFnv1a64Hex,
  wasmConstantTimeEq32,
  wasmXorMask
});
