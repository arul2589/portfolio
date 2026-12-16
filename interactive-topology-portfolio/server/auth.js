import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCb);

export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `s1$${salt.toString('hex')}$${key.toString('hex')}`;
}
export async function verifyPassword(pw, stored) {
  const [v, saltHex, keyHex] = String(stored).split('$');
  if (v !== 's1' || !saltHex || !keyHex) return false;
  const key = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  const want = Buffer.from(keyHex, 'hex');
  return key.length === want.length && timingSafeEqual(key, want);
}
export function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 12) return 'Password must be at least 12 characters.';
  if (pw.length > 200) return 'Password is too long.';
  if (/^(.)\1+$/.test(pw)) return 'Password is too simple.';
  return null;
}

/** Sliding failure counter: after `max` failures inside `windowMs` the key is blocked until the window passes. */
export class RateLimiter {
  constructor(max, windowMs) { this.max = max; this.windowMs = windowMs; this.hits = new Map(); }
  blocked(key, now = Date.now()) {
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    this.hits.set(key, arr);
    return arr.length >= this.max;
  }
  fail(key, now = Date.now()) { const arr = this.hits.get(key) ?? []; arr.push(now); this.hits.set(key, arr); }
  reset(key) { this.hits.delete(key); }
}

export class Sessions {
  constructor(ttlMs = 8 * 3600 * 1000) { this.ttl = ttlMs; this.map = new Map(); }
  create() { const t = randomBytes(32).toString('hex'); this.map.set(t, Date.now() + this.ttl); return t; }
  valid(t) {
    if (!t) return false;
    const exp = this.map.get(t);
    if (!exp) return false;
    if (exp < Date.now()) { this.map.delete(t); return false; }
    return true;
  }
  destroy(t) { this.map.delete(t); }
  clear() { this.map.clear(); }
}
