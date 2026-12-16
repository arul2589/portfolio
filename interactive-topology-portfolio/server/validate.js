// Validation and sanitising of the content the admin panel saves. Nothing is trusted from the client.
const GROUPS = ['AI agents', 'GraphRAG', 'Cloud', 'Automation', 'Education'];
const STATUSES = ['preview', 'demo', 'private', 'in-development', 'archived'];
const SKILL_GROUPS = ['GenAI and Agentic AI', 'Programming and APIs', 'Infrastructure and Cloud', 'Networking and DDI'];
const CLUSTERS = ['ai', 'net', 'infra'];
const EVIDENCE = ['enterprise', 'project', 'lab'];
const ID_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;

export class ValidationError extends Error {}
const fail = (msg) => { throw new ValidationError(msg); };

// eslint-disable-next-line no-control-regex
const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
function str(v, max, name, { required = false } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) fail(`${name} is required`);
    return '';
  }
  if (typeof v !== 'string') fail(`${name} must be text`);
  const t = v.replace(CTRL, '').trim();
  if (t.length > max) fail(`${name} is too long (max ${max} characters)`);
  if (required && !t) fail(`${name} is required`);
  return t;
}
function url(v, name, { allowRelative = false } = {}) {
  const t = str(v, 500, name);
  if (!t) return '';
  if (allowRelative && /^\/uploads\/[a-z]+-\d+\.(jpg|png|webp|pdf)$/.test(t)) return t;
  if (allowRelative && /^\/[A-Za-z0-9_.-]+\.(jpg|png|webp|pdf)$/.test(t)) return t;
  let u;
  try { u = new URL(t); } catch { fail(`${name} must be a full web address starting with https://`); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') fail(`${name} must start with https:// or http://`);
  return u.toString();
}
function list(v, maxItems, maxLen, name) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) fail(`${name} must be a list`);
  if (v.length > maxItems) fail(`${name} has too many items (max ${maxItems})`);
  return v.map((x, i) => str(x, maxLen, `${name} #${i + 1}`)).filter(Boolean);
}
const oneOf = (v, allowed, name) => { if (!allowed.includes(v)) fail(`${name} must be one of: ${allowed.join(', ')}`); return v; };

function validateProfile(p) {
  if (p === undefined) return undefined;
  if (typeof p !== 'object' || p === null || Array.isArray(p)) fail('profile must be an object');
  const phone = str(p.phone, 30, 'Phone');
  return {
    name: str(p.name, 80, 'Name', { required: true }),
    shortName: str(p.shortName, 40, 'Short name', { required: true }),
    headline: str(p.headline, 200, 'Headline', { required: true }),
    supporting: str(p.supporting, 800, 'About text', { required: true }),
    location: str(p.location, 100, 'Location'),
    photo: p.photo ? url(p.photo, 'Photo', { allowRelative: true }) : null,
    resumeHref: url(p.resumeHref, 'Resume link', { allowRelative: true }) || '/Arul_Murugan_Resume.pdf',
    github: url(p.github, 'GitHub link'),
    linkedin: url(p.linkedin, 'LinkedIn link'),
    email: (() => { const e = str(p.email, 120, 'Email'); if (e && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e)) fail('Email looks wrong'); return e; })(),
    phone,
    phoneHref: phone ? `tel:${phone.replace(/[^+\d]/g, '')}` : '',
    siteUrl: url(p.siteUrl, 'Site address').replace(/\/$/, ''),
  };
}

function validateSite(s) {
  if (s === undefined) return undefined;
  if (typeof s !== 'object' || s === null || Array.isArray(s)) fail('site must be an object');
  const expertise = (s.expertise ?? []).slice(0, 4);
  if (!Array.isArray(s.expertise) || expertise.length !== 4) fail('"What I do" needs exactly 4 cards');
  const milestones = s.milestones ?? [];
  if (!Array.isArray(milestones) || milestones.length > 12) fail('Journey can have at most 12 milestones');
  const lines = list(s.introLines, 2, 70, 'Intro lines');
  return {
    tagline: str(s.tagline, 120, 'Tagline', { required: true }),
    intro: str(s.intro, 500, 'Intro paragraph', { required: true }),
    introLines: [lines[0] ?? '', lines[1] ?? ''],
    featured: list(s.featured, 6, 40, 'Featured projects').filter((id) => ID_RE.test(id)),
    expertise: expertise.map((e, i) => ({
      label: str(e?.label, 40, `Card ${i + 1} title`, { required: true }),
      note: str(e?.note, 80, `Card ${i + 1} note`),
    })),
    milestones: milestones.map((m, i) => ({
      year: str(m?.year, 12, `Milestone ${i + 1} year`, { required: true }),
      text: str(m?.text, 200, `Milestone ${i + 1} text`, { required: true }),
    })),
    connectText: str(s.connectText, 300, 'Connect text'),
  };
}

function validateProjects(arr) {
  if (arr === undefined) return undefined;
  if (!Array.isArray(arr) || arr.length > 40) fail('projects must be a list of at most 40');
  const seen = new Set();
  return arr.map((p, i) => {
    const where = `Project ${i + 1}`;
    if (typeof p !== 'object' || p === null) fail(`${where} is invalid`);
    const id = str(p.id, 40, `${where} id`, { required: true });
    if (!ID_RE.test(id)) fail(`${where}: id must be lowercase letters, numbers and dashes (2-40 characters)`);
    if (seen.has(id)) fail(`${where}: id "${id}" is used twice`);
    seen.add(id);
    const out = {
      id,
      title: str(p.title, 100, `${where} title`, { required: true }),
      short: str(p.short, 30, `${where} short label`) || undefined,
      summary: str(p.summary, 700, `${where} summary`, { required: true }),
      category: str(p.category, 80, `${where} category`),
      group: oneOf(p.group, GROUPS, `${where} group`),
      stack: list(p.stack, 20, 40, `${where} tools`),
      skillIds: list(p.skillIds, 30, 40, `${where} skills`),
      releaseStatus: oneOf(p.releaseStatus, STATUSES, `${where} status`),
      evidence: list(p.evidence, 6, 120, `${where} evidence`),
      verifiedForPublication: p.verifiedForPublication === true,
    };
    for (const k of ['demonstrates', 'hostedOn']) {
      const l = list(p[k], 20, 40, `${where} ${k}`);
      if (l.length) out[k] = l;
    }
    const demo = url(p.demoUrl, `${where} demo link`); if (demo) { out.demoUrl = demo; out.reachability = 'unknown'; }
    const repo = url(p.repoUrl, `${where} code link`); if (repo) out.repoUrl = repo;
    for (const [k, max] of [['deployment', 400], ['limitations', 400]]) {
      const t = str(p[k], max, `${where} ${k}`); if (t) out[k] = t;
    }
    for (const k of ['guardrails', 'workflow']) {
      const l = list(p[k], 10, 200, `${where} ${k}`); if (l.length) out[k] = l;
    }
    if (!out.short) delete out.short;
    return out;
  });
}

function validateSkills(arr) {
  if (arr === undefined) return undefined;
  if (!Array.isArray(arr) || arr.length > 200) fail('skills must be a list of at most 200');
  const seen = new Set();
  return arr.map((s, i) => {
    const where = `Skill ${i + 1}`;
    if (typeof s !== 'object' || s === null) fail(`${where} is invalid`);
    const id = str(s.id, 40, `${where} id`, { required: true });
    if (!ID_RE.test(id)) fail(`${where}: id must be lowercase letters, numbers and dashes`);
    if (seen.has(id)) fail(`${where}: id "${id}" is used twice`);
    seen.add(id);
    return {
      id,
      label: str(s.label, 40, `${where} name`, { required: true }),
      group: oneOf(s.group, SKILL_GROUPS, `${where} group`),
      cluster: oneOf(s.cluster, CLUSTERS, `${where} graph branch`),
      evidence: oneOf(s.evidence, EVIDENCE, `${where} evidence`),
      summary: str(s.summary, 200, `${where} summary`),
      inGraph: s.inGraph !== false,
    };
  });
}

export function validateContent(c) {
  if (typeof c !== 'object' || c === null || Array.isArray(c)) fail('Content must be an object');
  const out = {};
  for (const [k, fn] of [['profile', validateProfile], ['site', validateSite], ['projects', validateProjects], ['skills', validateSkills]]) {
    const v = fn(c[k]);
    if (v !== undefined) out[k] = v;
  }
  if (out.projects && out.skills) {
    const ids = new Set(out.skills.map((s) => s.id));
    for (const p of out.projects) {
      for (const k of ['skillIds', 'demonstrates', 'hostedOn']) {
        if (p[k]) p[k] = p[k].filter((id) => ids.has(id));
      }
    }
  }
  if (out.projects && out.site) {
    const ids = new Set(out.projects.map((p) => p.id));
    out.site.featured = out.site.featured.filter((id) => ids.has(id));
  }
  return out;
}
