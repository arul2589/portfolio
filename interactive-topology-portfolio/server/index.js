import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let defaults = {};
try { defaults = JSON.parse(readFileSync(path.join(here, 'defaults.json'), 'utf8')); } catch { console.warn('defaults.json not found'); }
const app = await createApp({
  dataDir: process.env.DATA_DIR ?? '/data',
  setupCode: process.env.ADMIN_SETUP_CODE ?? '',
  defaults,
  adminDir: path.join(here, 'admin'),
  secureCookie: process.env.INSECURE_COOKIES !== '1',
});
const port = Number(process.env.PORT ?? 3000);
app.listen(port, '0.0.0.0', () => console.log(`admin server on :${port}`));
