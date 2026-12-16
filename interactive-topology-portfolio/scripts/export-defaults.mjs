// Writes server/defaults.json from the built-in TypeScript data, so the admin panel can show
// and edit exactly what the site ships with.
import { build } from 'rolldown';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = await mkdtemp(path.join(tmpdir(), 'defaults-'));
const entry = path.join(root, 'scripts', '.defaults-entry.ts');
const file = path.join(dir, 'bundle.mjs');
await writeFile(entry, `export { profile } from '../src/data/profile.ts'; export { site } from '../src/data/site.ts';
export { allProjects } from '../src/data/projects.ts'; export { skills } from '../src/data/skills.ts';`);
try {
  await build({ input: entry, platform: 'node', output: { file, format: 'esm' }, logLevel: 'silent' });
} finally {
  await rm(entry, { force: true });
}
const m = await import(pathToFileURL(file).href);
await rm(dir, { recursive: true, force: true });
const keys = ['name', 'shortName', 'headline', 'supporting', 'location', 'photo', 'resumeHref', 'github', 'linkedin', 'email', 'phone', 'siteUrl'];
const profile = Object.fromEntries(keys.map((k) => [k, m.profile[k] ?? '']));
const data = { profile, site: m.site, projects: m.allProjects, skills: m.skills };
await writeFile(path.join(root, 'server', 'defaults.json'), JSON.stringify(data));
console.log(`defaults.json: ${data.projects.length} projects, ${data.skills.length} skills`);
