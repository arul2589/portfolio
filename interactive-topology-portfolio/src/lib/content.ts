import { profile } from '../data/profile';
import { site } from '../data/site';
import { allProjects, projects } from '../data/projects';
import { skills } from '../data/skills';

/** Shape of the saved content the admin panel writes. Every part is optional. */
export interface SavedContent {
  profile?: Record<string, unknown>;
  site?: Record<string, unknown>;
  projects?: unknown[];
  skills?: unknown[];
}

const PROFILE_KEYS = ['name', 'shortName', 'headline', 'supporting', 'location', 'photo', 'resumeHref', 'github', 'linkedin', 'email', 'phone', 'phoneHref', 'siteUrl'] as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Applies saved content onto the built-in data in place. Call before the app modules are imported. */
export function applyContent(c: unknown): void {
  if (!isObj(c)) return;
  const p = c.profile;
  if (isObj(p)) {
    const target = profile as unknown as Record<string, unknown>;
    for (const k of PROFILE_KEYS) if (k in p && (typeof p[k] === 'string' || p[k] === null)) target[k] = p[k];
  }
  const s = c.site;
  if (isObj(s)) {
    const target = site as unknown as Record<string, unknown>;
    for (const k of Object.keys(site)) if (k in s && typeof s[k] === typeof target[k]) target[k] = s[k];
  }
  if (Array.isArray(c.skills) && c.skills.length) skills.splice(0, skills.length, ...(c.skills as typeof skills));
  if (Array.isArray(c.projects) && c.projects.length) {
    allProjects.splice(0, allProjects.length, ...(c.projects as typeof allProjects));
    projects.splice(0, projects.length, ...allProjects.filter((x) => x.verifiedForPublication));
  }
}

/** Fetches saved content; any failure leaves the built-in content untouched. */
export async function loadSavedContent(): Promise<void> {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch('/api/content', { signal: ctl.signal, headers: { accept: 'application/json' } });
    clearTimeout(timer);
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return;
    applyContent(await res.json());
  } catch {
    /* built-in content is used */
  }
}
