import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Store } from './store.js';
import { validateContent, ValidationError } from './validate.js';
import { hashPassword, verifyPassword, safeEqual, passwordProblem, RateLimiter, Sessions } from './auth.js';

const SEC_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const UPLOAD_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

function sniff(buf) {
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (buf.length > 5 && buf.subarray(0, 5).toString() === '%PDF-') return 'pdf';
  return null;
}

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export async function createApp({ dataDir, setupCode = '', defaults = {}, adminDir, secureCookie = true }) {
  const store = new Store(dataDir);
  await store.init();
  const sessions = new Sessions();
  const loginLimit = new RateLimiter(5, 15 * 60 * 1000);
  const setupLimit = new RateLimiter(5, 15 * 60 * 1000);
  const staticFiles = new Map();
  if (adminDir) {
    for (const f of await fs.readdir(adminDir)) staticFiles.set(f, await fs.readFile(path.join(adminDir, f)));
  }

  const send = (res, status, body, headers = {}) => {
    const isBuf = Buffer.isBuffer(body);
    const data = isBuf ? body : JSON.stringify(body);
    res.writeHead(status, { ...SEC_HEADERS, ...(isBuf ? {} : { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }), ...headers });
    res.end(data);
  };
  const cookieOf = (req) => {
    const m = /(?:^|;\s*)admin_session=([a-f0-9]{64})/.exec(req.headers.cookie ?? '');
    return m ? m[1] : null;
  };
  const sessionCookie = (token, maxAge) =>
    `admin_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secureCookie ? '; Secure' : ''}`;
  const ipOf = (req) => (req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').toString().split(',')[0].trim();

  async function readBody(req, max) {
    const chunks = []; let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > max) throw new HttpError(413, 'That file or request is too large.');
      chunks.push(c);
    }
    return Buffer.concat(chunks);
  }
  async function readJson(req, max = 300_000) {
    if (!(req.headers['content-type'] ?? '').startsWith('application/json')) throw new HttpError(415, 'Expected JSON.');
    const buf = await readBody(req, max);
    try { return JSON.parse(buf.toString('utf8')); } catch { throw new HttpError(400, 'Invalid JSON.'); }
  }
  function csrf(req) {
    if (req.headers['x-requested-with'] !== 'admin-panel') throw new HttpError(403, 'Blocked request.');
    const origin = req.headers.origin;
    if (origin) {
      let host; try { host = new URL(origin).host; } catch { host = ''; }
      if (host !== req.headers.host) throw new HttpError(403, 'Blocked request.');
    }
  }
  const requireAuth = (req) => { if (!sessions.valid(cookieOf(req))) throw new HttpError(401, 'Please sign in.'); };

  async function route(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    const m = req.method;

    if (p === '/api/health') return send(res, 200, { ok: true });

    if (p === '/api/content' && m === 'GET') {
      const c = (await store.getContent()) ?? {};
      return send(res, 200, c, { 'cache-control': 'no-cache' });
    }

    if (p.startsWith('/uploads/') && m === 'GET') {
      const name = p.slice('/uploads/'.length);
      const buf = await store.readUpload(name);
      if (!buf) return send(res, 404, { error: 'Not found' });
      const ext = name.split('.').pop();
      return send(res, 200, buf, { 'content-type': UPLOAD_TYPES[ext], 'cache-control': 'public, max-age=31536000, immutable', 'content-disposition': ext === 'pdf' ? 'inline' : 'inline' });
    }

    if ((p === '/admin' || p === '/admin/') && m === 'GET') {
      const f = staticFiles.get('index.html');
      return f ? send(res, 200, f, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }) : send(res, 404, { error: 'Not found' });
    }
    if (p.startsWith('/admin/') && m === 'GET') {
      const name = p.slice('/admin/'.length);
      const f = staticFiles.get(name);
      if (!f || name === 'index.html') return send(res, 404, { error: 'Not found' });
      return send(res, 200, f, { 'content-type': TYPES[path.extname(name)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    }

    if (!p.startsWith('/api/admin/')) return send(res, 404, { error: 'Not found' });
    if (m !== 'GET') csrf(req);
    const auth = await store.getAuth();
    const configured = Boolean(auth?.hash);

    if (p === '/api/admin/status' && m === 'GET') {
      return send(res, 200, { configured, canSetup: !configured && Boolean(setupCode), loggedIn: sessions.valid(cookieOf(req)) });
    }

    if (p === '/api/admin/setup' && m === 'POST') {
      const ip = ipOf(req);
      if (configured) throw new HttpError(409, 'Already set up.');
      if (!setupCode) throw new HttpError(403, 'Setup is not enabled.');
      if (setupLimit.blocked(ip)) throw new HttpError(429, 'Too many attempts. Try again later.');
      const body = await readJson(req, 5000);
      if (!safeEqual(body.code ?? '', setupCode)) { setupLimit.fail(ip); throw new HttpError(403, 'Setup code is wrong.'); }
      const problem = passwordProblem(body.password);
      if (problem) throw new HttpError(400, problem);
      await store.setAuth({ hash: await hashPassword(body.password), changedAt: Date.now() });
      const token = sessions.create();
      return send(res, 200, { ok: true }, { 'set-cookie': sessionCookie(token, 8 * 3600) });
    }

    if (p === '/api/admin/login' && m === 'POST') {
      const ip = ipOf(req);
      if (!configured) throw new HttpError(409, 'Not set up yet.');
      if (loginLimit.blocked(ip) || loginLimit.blocked('*all')) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');
      const body = await readJson(req, 5000);
      const ok = typeof body.password === 'string' && body.password.length <= 200 && (await verifyPassword(body.password, auth.hash));
      if (!ok) { loginLimit.fail(ip); loginLimit.fail('*all'); throw new HttpError(401, 'Wrong password.'); }
      loginLimit.reset(ip);
      return send(res, 200, { ok: true }, { 'set-cookie': sessionCookie(sessions.create(), 8 * 3600) });
    }

    if (p === '/api/admin/logout' && m === 'POST') {
      sessions.destroy(cookieOf(req));
      return send(res, 200, { ok: true }, { 'set-cookie': sessionCookie('', 0) });
    }

    requireAuth(req);

    if (p === '/api/admin/content' && m === 'GET') {
      return send(res, 200, { content: await store.getContent(), defaults });
    }
    if (p === '/api/admin/content' && m === 'PUT') {
      const body = await readJson(req);
      let clean;
      try { clean = validateContent(body); } catch (e) { if (e instanceof ValidationError) throw new HttpError(400, e.message); throw e; }
      await store.saveContent(clean);
      return send(res, 200, { ok: true, content: clean });
    }
    if (p === '/api/admin/reset' && m === 'POST') {
      await store.resetContent();
      return send(res, 200, { ok: true });
    }
    if (p === '/api/admin/backups' && m === 'GET') {
      return send(res, 200, { backups: await store.listBackups() });
    }
    if (p === '/api/admin/restore' && m === 'POST') {
      const body = await readJson(req, 2000);
      const old = await store.readBackup(String(body.name ?? ''));
      if (!old) throw new HttpError(404, 'Backup not found.');
      await store.saveContent(old);
      return send(res, 200, { ok: true });
    }
    if (p === '/api/admin/password' && m === 'POST') {
      const body = await readJson(req, 5000);
      if (!(await verifyPassword(String(body.current ?? ''), auth.hash))) throw new HttpError(401, 'Current password is wrong.');
      const problem = passwordProblem(body.next);
      if (problem) throw new HttpError(400, problem);
      await store.setAuth({ hash: await hashPassword(body.next), changedAt: Date.now() });
      sessions.clear();
      const token = sessions.create();
      return send(res, 200, { ok: true }, { 'set-cookie': sessionCookie(token, 8 * 3600) });
    }
    if (p === '/api/admin/upload' && m === 'POST') {
      const kind = url.searchParams.get('kind');
      if (kind !== 'photo' && kind !== 'resume') throw new HttpError(400, 'Unknown upload type.');
      const buf = await readBody(req, kind === 'photo' ? 3_000_000 : 6_000_000);
      const type = sniff(buf);
      const okTypes = kind === 'photo' ? ['jpg', 'png', 'webp'] : ['pdf'];
      if (!type || !okTypes.includes(type)) throw new HttpError(400, kind === 'photo' ? 'Photo must be a JPG, PNG or WebP image.' : 'Resume must be a PDF file.');
      const name = `${kind}-${Date.now()}.${type}`;
      await store.saveUpload(name, buf);
      await store.pruneUploads(kind);
      return send(res, 200, { ok: true, url: `/uploads/${name}` });
    }
    throw new HttpError(404, 'Not found');
  }

  return http.createServer((req, res) => {
    route(req, res).catch((e) => {
      if (res.headersSent) return res.end();
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error('admin error:', e?.message ?? e);
      send(res, 500, { error: 'Something went wrong.' });
    });
  });
}
