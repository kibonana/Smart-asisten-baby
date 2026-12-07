/**
 * Pure TypeScript RFC 7914 scrypt verifier compatible with Node.js `crypto.scryptSync(password, salt, 64)`
 * (`N = 16384, r = 8, p = 1`) so Developer credentials stored as salted scrypt hashes can be verified
 * safely in standalone Capacitor / browser environments without exposing plaintext passwords.
 */

function rotl32(v: number, c: number): number {
  return (v << c) | (v >>> (32 - c));
}

function rotr32(v: number, c: number): number {
  return (v >>> c) | (v << (32 - c));
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Pure(msg: Uint8Array): Uint8Array {
  const len = msg.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(msg, 0);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = dv.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
    h5 = (h5 + f) | 0;
    h6 = (h6 + g) | 0;
    h7 = (h7 + h) | 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256Pure(key: Uint8Array, data: Uint8Array): Uint8Array {
  const k = key.length > 64 ? sha256Pure(key) : key;
  const ipad = new Uint8Array(64 + data.length);
  const opad = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i += 1) {
    const b = i < k.length ? k[i] : 0;
    ipad[i] = b ^ 0x36;
    opad[i] = b ^ 0x5c;
  }
  ipad.set(data, 64);
  const inner = sha256Pure(ipad);
  opad.set(inner, 64);
  return sha256Pure(opad);
}

function pbkdf2Sha256OneIterationPure(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  dkLen: number
): Uint8Array {
  const out = new Uint8Array(dkLen);
  const blockCount = Math.ceil(dkLen / 32);
  const input = new Uint8Array(saltBytes.length + 4);
  input.set(saltBytes, 0);
  const dv = new DataView(input.buffer);

  for (let blockIdx = 1; blockIdx <= blockCount; blockIdx += 1) {
    dv.setUint32(saltBytes.length, blockIdx, false);
    const u1 = hmacSha256Pure(passwordBytes, input);
    const offset = (blockIdx - 1) * 32;
    const copyLen = Math.min(32, dkLen - offset);
    out.set(u1.subarray(0, copyLen), offset);
  }
  return out;
}

function salsa20_8(B: Uint32Array): void {
  const x0 = B[0], x1 = B[1], x2 = B[2], x3 = B[3];
  const x4 = B[4], x5 = B[5], x6 = B[6], x7 = B[7];
  const x8 = B[8], x9 = B[9], x10 = B[10], x11 = B[11];
  const x12 = B[12], x13 = B[13], x14 = B[14], x15 = B[15];

  let z0 = x0, z1 = x1, z2 = x2, z3 = x3;
  let z4 = x4, z5 = x5, z6 = x6, z7 = x7;
  let z8 = x8, z9 = x9, z10 = x10, z11 = x11;
  let z12 = x12, z13 = x13, z14 = x14, z15 = x15;

  for (let i = 0; i < 8; i += 2) {
    z4 ^= rotl32((z0 + z12) | 0, 7);
    z8 ^= rotl32((z4 + z0) | 0, 9);
    z12 ^= rotl32((z8 + z4) | 0, 13);
    z0 ^= rotl32((z12 + z8) | 0, 18);

    z9 ^= rotl32((z5 + z1) | 0, 7);
    z13 ^= rotl32((z9 + z5) | 0, 9);
    z1 ^= rotl32((z13 + z9) | 0, 13);
    z5 ^= rotl32((z1 + z13) | 0, 18);

    z14 ^= rotl32((z10 + z6) | 0, 7);
    z2 ^= rotl32((z14 + z10) | 0, 9);
    z6 ^= rotl32((z2 + z14) | 0, 13);
    z10 ^= rotl32((z6 + z2) | 0, 18);

    z3 ^= rotl32((z15 + z11) | 0, 7);
    z7 ^= rotl32((z3 + z15) | 0, 9);
    z11 ^= rotl32((z7 + z3) | 0, 13);
    z15 ^= rotl32((z11 + z7) | 0, 18);

    z1 ^= rotl32((z0 + z3) | 0, 7);
    z2 ^= rotl32((z1 + z0) | 0, 9);
    z3 ^= rotl32((z2 + z1) | 0, 13);
    z0 ^= rotl32((z3 + z2) | 0, 18);

    z6 ^= rotl32((z5 + z4) | 0, 7);
    z7 ^= rotl32((z6 + z5) | 0, 9);
    z4 ^= rotl32((z7 + z6) | 0, 13);
    z5 ^= rotl32((z4 + z7) | 0, 18);

    z11 ^= rotl32((z10 + z9) | 0, 7);
    z8 ^= rotl32((z11 + z10) | 0, 9);
    z9 ^= rotl32((z8 + z11) | 0, 13);
    z10 ^= rotl32((z9 + z8) | 0, 18);

    z12 ^= rotl32((z15 + z14) | 0, 7);
    z13 ^= rotl32((z12 + z15) | 0, 9);
    z14 ^= rotl32((z13 + z12) | 0, 13);
    z15 ^= rotl32((z14 + z13) | 0, 18);
  }

  B[0] = (x0 + z0) | 0;
  B[1] = (x1 + z1) | 0;
  B[2] = (x2 + z2) | 0;
  B[3] = (x3 + z3) | 0;
  B[4] = (x4 + z4) | 0;
  B[5] = (x5 + z5) | 0;
  B[6] = (x6 + z6) | 0;
  B[7] = (x7 + z7) | 0;
  B[8] = (x8 + z8) | 0;
  B[9] = (x9 + z9) | 0;
  B[10] = (x10 + z10) | 0;
  B[11] = (x11 + z11) | 0;
  B[12] = (x12 + z12) | 0;
  B[13] = (x13 + z13) | 0;
  B[14] = (x14 + z14) | 0;
  B[15] = (x15 + z15) | 0;
}

function blockMix(B: Uint32Array, BOffset: number, Y: Uint32Array, YOffset: number, r: number): void {
  const X = new Uint32Array(16);
  const lastBlockOffset = BOffset + (2 * r - 1) * 16;
  for (let i = 0; i < 16; i += 1) {
    X[i] = B[lastBlockOffset + i];
  }

  for (let i = 0; i < 2 * r; i += 1) {
    const srcOffset = BOffset + i * 16;
    for (let k = 0; k < 16; k += 1) {
      X[k] ^= B[srcOffset + k];
    }
    salsa20_8(X);
    const outBlock = (i & 1) === 0 ? i >> 1 : r + (i >> 1);
    const dstOffset = YOffset + outBlock * 16;
    for (let k = 0; k < 16; k += 1) {
      Y[dstOffset + k] = X[k];
    }
  }
}

function roMix(B: Uint32Array, r: number, N: number): void {
  const blockWords = 32 * r;
  const V = new Uint32Array(N * blockWords);
  const Y = new Uint32Array(blockWords);

  for (let i = 0; i < N; i += 1) {
    V.set(B.subarray(0, blockWords), i * blockWords);
    blockMix(B, 0, Y, 0, r);
    B.set(Y, 0);
  }

  const mask = N - 1;
  for (let i = 0; i < N; i += 1) {
    const j = (B[(2 * r - 1) * 16] >>> 0) & mask;
    const vOffset = j * blockWords;
    for (let k = 0; k < blockWords; k += 1) {
      B[k] ^= V[vOffset + k];
    }
    blockMix(B, 0, Y, 0, r);
    B.set(Y, 0);
  }
}

function toStrictBufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
}

async function pbkdf2Sha256OneIteration(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  dkLen: number
): Promise<Uint8Array> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const key = await crypto.subtle.importKey(
        'raw',
        toStrictBufferSource(passwordBytes),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: toStrictBufferSource(saltBytes),
          iterations: 1,
          hash: 'SHA-256',
        },
        key,
        dkLen * 8
      );
      return new Uint8Array(bits);
    } catch {
      // Fallback to pure JS PBKDF2-SHA256
    }
  }
  return pbkdf2Sha256OneIterationPure(passwordBytes, saltBytes, dkLen);
}

export async function verifyNodeScryptHash(password: string, storedHash: string): Promise<boolean> {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex || expectedHex.length !== 128) return false;

  const enc = new TextEncoder();
  const passwordBytes = enc.encode(password);
  const saltBytes = enc.encode(salt);

  const N = 16384;
  const r = 8;
  const p = 1;
  const dkLen = 64;
  const blockBytes = 128 * r;

  const bBytes = await pbkdf2Sha256OneIteration(passwordBytes, saltBytes, p * blockBytes);
  const bWords = new Uint32Array(bBytes.buffer, bBytes.byteOffset, bBytes.byteLength / 4);

  roMix(bWords, r, N);

  const dkBytes = await pbkdf2Sha256OneIteration(passwordBytes, bBytes, dkLen);
  const actualHex = Array.from(dkBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}
