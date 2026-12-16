import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../app.js';
import { validateContent } from '../validate.js';

const adminDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'admin');
let dir, server, base, cookie = '';
const H = { 'content-type': 'application/json', 'x-requested-with': 'admin-panel' };

async function call(method, p, body, extra = {}) {
  const res = await fetch(base + p, {
    method,
    headers: { ...H, ...(cookie ? { cookie } : {}), ...extra },
    body: body === undefined ? undefined : (typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)),
  });
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, json, text, headers: res.headers };
}

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'adm-'));
  server = await createApp({ dataDir: dir, setupCode: 'setup-code-123', defaults: { projects: [] }, adminDir, secureCookie: false });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await rm(dir, { recursive: true, force: true }); });

const PW = 'correct horse battery';
const goodContent = {
  profile: { name: 'Arul Murugan', shortName: 'arul', headline: 'Hi', supporting: 'About', location: 'Hosur', photo: '/arul.jpg', resumeHref: '/Arul_Murugan_Resume.pdf', github: 'https://github.com/arul2589', linkedin: 'https://www.linkedin.com/in/x', email: 'a@b.co', phone: '+91 81246 81717', siteUrl: 'https://arul.website' },
  site: { tagline: 'T', intro: 'I', introLines: ['a', 'b'], featured: ['p-one'], expertise: [{ label: 'a', note: '' }, { label: 'b', note: '' }, { label: 'c', note: '' }, { label: 'd', note: '' }], milestones: [{ year: '2020', text: 'x' }], connectText: 'c' },
  projects: [{ id: 'p-one', title: 'One', summary: 'S', category: 'c', group: 'AI agents', stack: ['x'], skillIds: ['s-one', 'ghost'], releaseStatus: 'demo', demoUrl: 'https://example.com', evidence: [], verifiedForPublication: true }],
  skills: [{ id: 's-one', label: 'One', group: 'Networking and DDI', cluster: 'net', evidence: 'lab', summary: '', inGraph: true }],
};

test('public content is empty before anything is saved', async () => {
  const r = await call('GET', '/api/content');
  assert.equal(r.status, 200); assert.deepEqual(r.json, {});
});
test('admin routes need a session', async () => {
  assert.equal((await call('GET', '/api/admin/content')).status, 401);
  assert.equal((await call('PUT', '/api/admin/content', goodContent)).status, 401);
});
test('state-changing calls need the custom header and matching origin', async () => {
  const r = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 403);
  const r2 = await call('POST', '/api/admin/login', { password: 'x' }, { origin: 'https://evil.example' });
  assert.equal(r2.status, 403);
});
test('setup rejects a wrong code and a weak password, then succeeds', async () => {
  assert.equal((await call('POST', '/api/admin/setup', { code: 'nope', password: PW })).status, 403);
  assert.equal((await call('POST', '/api/admin/setup', { code: 'setup-code-123', password: 'short' })).status, 400);
  const ok = await call('POST', '/api/admin/setup', { code: 'setup-code-123', password: PW });
  assert.equal(ok.status, 200);
  assert.match(cookie, /^admin_session=[a-f0-9]{64}$/);
  assert.equal((await call('POST', '/api/admin/setup', { code: 'setup-code-123', password: PW })).status, 409);
});
test('logout then wrong password then right password', async () => {
  await call('POST', '/api/admin/logout', {});
  cookie = '';
  assert.equal((await call('GET', '/api/admin/content')).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'wrong wrong wrong' })).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: PW })).status, 200);
});
test('saving content validates, sanitises and publishes it', async () => {
  const bad = await call('PUT', '/api/admin/content', { ...goodContent, projects: [{ ...goodContent.projects[0], demoUrl: 'javascript:alert(1)' }] });
  assert.equal(bad.status, 400);
  const bad2 = await call('PUT', '/api/admin/content', { ...goodContent, projects: [{ ...goodContent.projects[0], group: 'Nope' }] });
  assert.equal(bad2.status, 400);
  const ok = await call('PUT', '/api/admin/content', goodContent);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.json.content.projects[0].skillIds, ['s-one'], 'unknown skill ids are dropped');
  assert.equal(ok.json.content.profile.phoneHref, 'tel:+918124681717');
  const pub = await call('GET', '/api/content');
  assert.equal(pub.json.projects[0].id, 'p-one');
  assert.equal(pub.json.profile.siteUrl, 'https://arul.website');
});
test('a second save keeps a backup that can be restored; reset clears content', async () => {
  const changed = structuredClone(goodContent); changed.profile.headline = 'Changed';
  assert.equal((await call('PUT', '/api/admin/content', changed)).status, 200);
  const { json } = await call('GET', '/api/admin/backups');
  assert.ok(json.backups.length >= 1);
  assert.equal((await call('POST', '/api/admin/restore', { name: json.backups[0] })).status, 200);
  assert.equal((await call('GET', '/api/content')).json.profile.headline, 'Hi');
  assert.equal((await call('POST', '/api/admin/restore', { name: '../../etc/passwd' })).status, 404);
  assert.equal((await call('POST', '/api/admin/reset', {})).status, 200);
  assert.deepEqual((await call('GET', '/api/content')).json, {});
});
test('uploads accept real images and PDFs only', async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
  const ok = await call('POST', '/api/admin/upload?kind=photo', jpg, { 'content-type': 'application/octet-stream' });
  assert.equal(ok.status, 200); assert.match(ok.json.url, /^\/uploads\/photo-\d+\.jpg$/);
  const served = await fetch(base + ok.json.url);
  assert.equal(served.status, 200); assert.equal(served.headers.get('content-type'), 'image/jpeg');
  const html = Buffer.from('<script>alert(1)</script>');
  assert.equal((await call('POST', '/api/admin/upload?kind=photo', html, { 'content-type': 'application/octet-stream' })).status, 400);
  assert.equal((await call('POST', '/api/admin/upload?kind=resume', jpg, { 'content-type': 'application/octet-stream' })).status, 400);
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(50)]);
  assert.equal((await call('POST', '/api/admin/upload?kind=resume', pdf, { 'content-type': 'application/octet-stream' })).status, 200);
  assert.equal((await fetch(base + '/uploads/../auth.json')).status, 404);
  assert.equal((await fetch(base + '/uploads/auth.json')).status, 404);
});
test('changing the password signs out other sessions and the new one works', async () => {
  assert.equal((await call('POST', '/api/admin/password', { current: 'wrong', next: 'another long password' })).status, 401);
  assert.equal((await call('POST', '/api/admin/password', { current: PW, next: 'another long password' })).status, 200);
  await call('POST', '/api/admin/logout', {}); cookie = '';
  assert.equal((await call('POST', '/api/admin/login', { password: 'another long password' })).status, 200);
});
test('login is rate limited', async () => {
  cookie = '';
  let last;
  for (let i = 0; i < 7; i++) last = await call('POST', '/api/admin/login', { password: 'bad bad bad bad' });
  assert.equal(last.status, 429);
  assert.equal((await call('POST', '/api/admin/login', { password: 'another long password' })).status, 429, 'blocked even with the right password');
});
test('responses carry security headers', async () => {
  const r = await call('GET', '/api/health');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
});

test('validator rejects bad ids, duplicate ids and bad emails', () => {
  assert.throws(() => validateContent({ projects: [{ ...goodContent.projects[0], id: 'Bad Id' }] }));
  assert.throws(() => validateContent({ projects: [goodContent.projects[0], goodContent.projects[0]] }));
  assert.throws(() => validateContent({ profile: { ...goodContent.profile, email: 'nope' } }));
  assert.throws(() => validateContent({ profile: { ...goodContent.profile, github: 'ftp://x' } }));
});
