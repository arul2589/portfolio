import { promises as fs } from 'node:fs';
import path from 'node:path';

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.contentFile = path.join(dir, 'content.json');
    this.authFile = path.join(dir, 'auth.json');
    this.backups = path.join(dir, 'backups');
    this.uploads = path.join(dir, 'uploads');
  }
  async init() {
    await fs.mkdir(this.backups, { recursive: true });
    await fs.mkdir(this.uploads, { recursive: true });
  }
  async atomicWrite(file, data) {
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, data, { mode: 0o600 });
    await fs.rename(tmp, file);
  }
  async readJson(file) {
    try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return null; }
  }
  getContent() { return this.readJson(this.contentFile); }
  async saveContent(content) {
    const prev = await fs.readFile(this.contentFile, 'utf8').catch(() => null);
    if (prev) await fs.writeFile(path.join(this.backups, `content-${Date.now()}.json`), prev, { mode: 0o600 });
    await this.atomicWrite(this.contentFile, JSON.stringify(content, null, 2));
    const files = (await fs.readdir(this.backups)).filter((f) => f.startsWith('content-')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 30))) await fs.unlink(path.join(this.backups, f)).catch(() => {});
  }
  async resetContent() {
    const prev = await fs.readFile(this.contentFile, 'utf8').catch(() => null);
    if (prev) await fs.writeFile(path.join(this.backups, `content-${Date.now()}.json`), prev, { mode: 0o600 });
    await fs.unlink(this.contentFile).catch(() => {});
  }
  async listBackups() {
    return (await fs.readdir(this.backups)).filter((f) => /^content-\d+\.json$/.test(f)).sort().reverse();
  }
  async readBackup(name) {
    if (!/^content-\d+\.json$/.test(name)) return null;
    return this.readJson(path.join(this.backups, name));
  }
  getAuth() { return this.readJson(this.authFile); }
  setAuth(obj) { return this.atomicWrite(this.authFile, JSON.stringify(obj)); }
  async saveUpload(name, buf) { await fs.writeFile(path.join(this.uploads, name), buf, { mode: 0o644 }); }
  async readUpload(name) {
    if (!/^[a-z]+-\d+\.(jpg|png|webp|pdf)$/.test(name)) return null;
    return fs.readFile(path.join(this.uploads, name)).catch(() => null);
  }
  async pruneUploads(kind, keep = 5) {
    const files = (await fs.readdir(this.uploads)).filter((f) => f.startsWith(`${kind}-`)).sort();
    for (const f of files.slice(0, Math.max(0, files.length - keep))) await fs.unlink(path.join(this.uploads, f)).catch(() => {});
  }
}
