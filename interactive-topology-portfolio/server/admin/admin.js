'use strict';
const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const GROUPS = ['AI agents', 'GraphRAG', 'Cloud', 'Automation', 'Education'];
const STATUSES = [['preview', 'Preview'], ['demo', 'Live demo'], ['private', 'No public demo'], ['in-development', 'In development'], ['archived', 'Archived']];
const SKILL_GROUPS = ['GenAI and Agentic AI', 'Programming and APIs', 'Infrastructure and Cloud', 'Networking and DDI'];
const CLUSTERS = [['ai', 'GenAI & Agentic AI'], ['infra', 'Infrastructure'], ['net', 'Networking / DDI']];
const EVIDENCE = [['enterprise', 'Enterprise experience'], ['project', 'Project experience'], ['lab', 'Hands-on labs']];

let state = { working: null, defaults: null, dirty: false, tab: 'home', project: null, skill: null, newItem: false };

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}
let toastTimer;
function toast(msg, bad) {
  toastEl.textContent = msg; toastEl.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.className = ''; }, bad ? 5000 : 2500);
}
async function api(method, path, body, raw) {
  const headers = { 'x-requested-with': 'admin-panel' };
  let payload;
  if (raw) { headers['content-type'] = 'application/octet-stream'; payload = raw; }
  else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(path, { method, headers, body: payload, credentials: 'same-origin' });
  let data = null; try { data = await res.json(); } catch { /* none */ }
  if (!res.ok) { const err = new Error(data?.error || `Request failed (${res.status})`); err.status = res.status; throw err; }
  return data;
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const dirty = () => { state.dirty = true; const d = document.getElementById('dirty'); if (d) d.textContent = 'Unsaved changes'; };
window.addEventListener('beforeunload', (e) => { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const csv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

/* ---------- form helpers ---------- */
function field(label, obj, key, opts = {}) {
  const id = 'f' + Math.random().toString(36).slice(2, 8);
  const input = opts.area ? el('textarea', { id, maxlength: opts.max }) : el('input', { id, type: opts.type || 'text', maxlength: opts.max, placeholder: opts.placeholder || '', readonly: opts.readonly || false });
  input.value = opts.get ? opts.get(obj) : (obj[key] ?? '');
  input.addEventListener('input', () => { if (opts.set) opts.set(obj, input.value); else obj[key] = input.value; dirty(); opts.onInput?.(input.value); });
  return el('div', {}, el('label', { for: id }, label), input, opts.hint ? el('div', { class: 'small muted' }, opts.hint) : null);
}
function select(label, obj, key, options) {
  const id = 'f' + Math.random().toString(36).slice(2, 8);
  const s = el('select', { id }, options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return el('option', { value: v }, t); }));
  s.value = obj[key];
  s.addEventListener('change', () => { obj[key] = s.value; dirty(); });
  return el('div', {}, el('label', { for: id }, label), s);
}
function check(label, obj, key, invert) {
  const c = el('input', { type: 'checkbox' }); c.checked = invert ? obj[key] !== false : obj[key] === true;
  c.addEventListener('change', () => { obj[key] = c.checked; dirty(); });
  return el('label', { class: 'check' }, c, label);
}
function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; dirty(); render(); }

/* ---------- screens ---------- */
function loginScreen(status) {
  const err = el('p', { class: 'err', role: 'alert' });
  const setup = !status.configured;
  const code = setup ? el('input', { type: 'password', id: 'code', autocomplete: 'one-time-code' }) : null;
  const pw = el('input', { type: 'password', id: 'pw', autocomplete: setup ? 'new-password' : 'current-password' });
  const pw2 = setup ? el('input', { type: 'password', id: 'pw2', autocomplete: 'new-password' }) : null;
  const go = async () => {
    err.textContent = '';
    try {
      if (setup) {
        if (pw.value !== pw2.value) throw new Error('The two passwords do not match.');
        await api('POST', '/api/admin/setup', { code: code.value, password: pw.value });
      } else await api('POST', '/api/admin/login', { password: pw.value });
      boot();
    } catch (e) { err.textContent = e.message; }
  };
  const form = el('form', { class: 'login', onsubmit: (e) => { e.preventDefault(); go(); } },
    el('h2', {}, setup ? 'Set up your admin password' : 'Site admin'),
    setup && !status.canSetup ? el('p', { class: 'err' }, 'Setup is not enabled on the server.') : null,
    setup ? [el('label', { for: 'code' }, 'Setup code'), code] : null,
    el('label', { for: 'pw' }, setup ? 'Choose a password (12+ characters)' : 'Password'), pw,
    setup ? [el('label', { for: 'pw2' }, 'Repeat password'), pw2] : null,
    err,
    el('div', { class: 'actions' }, el('button', { class: 'btn primary', type: 'submit' }, setup ? 'Create password' : 'Sign in')));
  app.replaceChildren(form); (setup ? code : pw).focus();
}

const TABS = [['home', 'Home page'], ['profile', 'Profile'], ['projects', 'Projects'], ['skills', 'Skills'], ['files', 'Photo & resume'], ['security', 'Security']];
function render() {
  const w = state.working;
  const bar = el('header', { class: 'bar' },
    el('h1', {}, 'Site admin'),
    el('span', { id: 'dirty', class: 'dirty' }, state.dirty ? 'Unsaved changes' : ''),
    el('div', { class: 'actions flush' },
      el('a', { class: 'btn plainlink', href: '/', target: '_blank', rel: 'noopener' }, 'View site'),
      el('button', { class: 'btn primary', onclick: () => save(false) }, 'Save changes'),
      el('button', { class: 'btn', onclick: async () => { await api('POST', '/api/admin/logout', {}); state = { ...state, working: null }; boot(); } }, 'Sign out')));
  const tabs = el('nav', { class: 'tabs', role: 'tablist' }, TABS.map(([id, t]) =>
    el('button', { role: 'tab', 'aria-selected': String(state.tab === id), onclick: () => { state.tab = id; state.project = null; state.skill = null; render(); } }, t)));
  const body = { home: homeTab, profile: profileTab, projects: projectsTab, skills: skillsTab, files: filesTab, security: securityTab }[state.tab](w);
  app.replaceChildren(bar, tabs, el('main', {}, el('div', { class: 'panel' }, body)));
}

function homeTab(w) {
  const s = w.site;
  return [
    el('h2', {}, 'Home page text'),
    field('Title line under your name', s, 'tagline', { max: 120 }),
    field('Intro paragraph', s, 'intro', { area: true, max: 500 }),
    el('div', { class: 'row' },
      field('Opening animation, line 1', s.introLines, 0, { max: 70 }),
      field('Opening animation, line 2', s.introLines, 1, { max: 70 })),
    field('Text in the "Let’s connect" box', s, 'connectText', { area: true, max: 300 }),
    el('h3', {}, '"What I do" cards (4)'),
    s.expertise.map((e, i) => el('div', { class: 'card row' }, field(`Card ${i + 1} title`, e, 'label', { max: 40 }), field('Short note', e, 'note', { max: 80 }))),
    el('h3', {}, 'My journey'),
    s.milestones.map((m, i) => el('div', { class: 'card' },
      el('div', { class: 'row' }, field('Year', m, 'year', { max: 12 }), field('What happened', m, 'text', { max: 200 })),
      el('div', { class: 'actions' },
        el('button', { class: 'btn', onclick: () => move(s.milestones, i, -1) }, 'Up'),
        el('button', { class: 'btn', onclick: () => move(s.milestones, i, 1) }, 'Down'),
        el('button', { class: 'btn danger', onclick: () => { s.milestones.splice(i, 1); dirty(); render(); } }, 'Remove')))),
    el('button', { class: 'btn', onclick: () => { s.milestones.push({ year: String(new Date().getFullYear()), text: '' }); dirty(); render(); } }, 'Add milestone'),
    el('h3', {}, 'Featured projects on the home page'),
    el('p', { class: 'small muted' }, 'Tick up to 6. They appear in the order of the Projects list.'),
    w.projects.map((p) => {
      const c = el('input', { type: 'checkbox' }); c.checked = s.featured.includes(p.id);
      c.addEventListener('change', () => {
        const on = new Set(s.featured); if (c.checked) on.add(p.id); else on.delete(p.id);
        if (on.size > 6) { c.checked = false; on.delete(p.id); toast('Pick at most 6.', true); }
        s.featured = w.projects.map((x) => x.id).filter((id) => on.has(id)); dirty();
      });
      return el('label', { class: 'check' }, c, p.title);
    }),
  ];
}

function profileTab(w) {
  const p = w.profile;
  return [
    el('h2', {}, 'Profile'),
    el('div', { class: 'row' }, field('Full name', p, 'name', { max: 80 }), field('Short name (top-left logo)', p, 'shortName', { max: 40 })),
    field('Headline', p, 'headline', { max: 200 }),
    field('About text (also the centre of the knowledge graph)', p, 'supporting', { area: true, max: 800 }),
    el('div', { class: 'row' }, field('Location', p, 'location', { max: 100 }), field('Site address', p, 'siteUrl', { type: 'url', max: 200, placeholder: 'https://arul.website' })),
    el('div', { class: 'row' }, field('Email', p, 'email', { type: 'email', max: 120 }), field('Phone', p, 'phone', { max: 30 })),
    el('div', { class: 'row' }, field('GitHub link', p, 'github', { type: 'url', max: 300 }), field('LinkedIn link', p, 'linkedin', { type: 'url', max: 300 })),
  ];
}

function projectsTab(w) {
  if (state.project !== null) return projectForm(w);
  const stat = Object.fromEntries(STATUSES);
  return [
    el('h2', {}, 'Projects'),
    el('p', { class: 'small muted' }, 'Order here is the order on the site. Hidden projects stay saved but are not shown.'),
    w.projects.map((p, i) => el('div', { class: 'listitem' },
      el('div', {}, el('div', { class: 't' }, p.title), el('div', { class: 's' }, `${stat[p.releaseStatus]} · ${p.group}`)),
      el('div', { class: 'actions flush center' },
        el('span', { class: 'pill' + (p.verifiedForPublication ? ' on' : '') }, p.verifiedForPublication ? 'Shown' : 'Hidden'),
        el('button', { class: 'btn', onclick: () => move(w.projects, i, -1), 'aria-label': 'Move up' }, '↑'),
        el('button', { class: 'btn', onclick: () => move(w.projects, i, 1), 'aria-label': 'Move down' }, '↓'),
        el('button', { class: 'btn', onclick: () => { state.project = i; state.newItem = false; render(); } }, 'Edit')))),
    el('button', { class: 'btn primary', onclick: () => {
      w.projects.push({ id: '', title: '', summary: '', category: '', group: 'AI agents', stack: [], skillIds: [], releaseStatus: 'preview', evidence: [], verifiedForPublication: true });
      state.project = w.projects.length - 1; state.newItem = true; render();
    } }, 'Add project'),
  ];
}
function projectForm(w) {
  const p = w.projects[state.project];
  const dl = el('datalist', { id: 'skillids' }, w.skills.map((s) => el('option', { value: s.id }, s.label)));
  const demo = { get: (o) => o.demoUrl ?? '', set: (o, v) => { if (v) o.demoUrl = v; else delete o.demoUrl; } };
  const repo = { get: (o) => o.repoUrl ?? '', set: (o, v) => { if (v) o.repoUrl = v; else delete o.repoUrl; } };
  const lim = { get: (o) => o.limitations ?? '', set: (o, v) => { if (v) o.limitations = v; else delete o.limitations; } };
  let idInput;
  return [
    el('h2', {}, state.newItem ? 'New project' : 'Edit project'),
    field('Title', p, 'title', { max: 100, onInput: (v) => { if (state.newItem && idInput) { p.id = slug(v); idInput.value = p.id; } } }),
    el('div', { class: 'row' },
      (() => { const f = field('Web id (letters, numbers, dashes)', p, 'id', { max: 40, readonly: !state.newItem }); idInput = f.querySelector('input'); return f; })(),
      field('Short label on the graph', p, 'short', { max: 30, get: (o) => o.short ?? '', set: (o, v) => { if (v) o.short = v; else delete o.short; } })),
    field('Summary', p, 'summary', { area: true, max: 700 }),
    el('div', { class: 'row' }, field('Category', p, 'category', { max: 80 }), select('Group', p, 'group', GROUPS)),
    el('div', { class: 'row' }, select('Status', p, 'releaseStatus', STATUSES), field('Tools used (comma separated)', p, 'stack', { get: (o) => o.stack.join(', '), set: (o, v) => { o.stack = csv(v); } })),
    el('div', { class: 'row' }, field('Live link', p, 'demoUrl', { ...demo, type: 'url', max: 300, placeholder: 'https://' }), field('Code link', p, 'repoUrl', { ...repo, type: 'url', max: 300, placeholder: 'https://github.com/' })),
    el('div', {}, field('Skills it uses (comma separated skill ids, they connect it in the graph)', p, 'skillIds', { get: (o) => o.skillIds.join(', '), set: (o, v) => { o.skillIds = csv(v); }, hint: 'Skill ids come from the Skills tab, for example python, docker, neo4j.' })),
    field('Limitations or notes (optional)', p, 'limitations', { ...lim, area: true, max: 400 }),
    check('Show this project on the website', p, 'verifiedForPublication'),
    dl,
    el('div', { class: 'actions' },
      el('button', { class: 'btn primary', onclick: () => {
        if (!p.title.trim() || !/^[a-z0-9][a-z0-9-]{1,39}$/.test(p.id)) return toast('Give it a title and a web id (lowercase letters, numbers, dashes).', true);
        if (w.projects.filter((x) => x.id === p.id).length > 1) return toast('That web id is already used.', true);
        p.evidence = p.evidence?.length ? p.evidence : [STATUSES.find((s) => s[0] === p.releaseStatus)[1]];
        state.project = null; render(); toast('Done. Press Save changes to publish.');
      } }, 'Done'),
      el('button', { class: 'btn danger', onclick: () => { if (confirm('Delete this project?')) { w.projects.splice(state.project, 1); w.site.featured = w.site.featured.filter((id) => id !== p.id); state.project = null; dirty(); render(); } } }, 'Delete')),
  ];
}

function skillsTab(w) {
  if (state.skill !== null) return skillForm(w);
  return [
    el('h2', {}, 'Skills'),
    el('p', { class: 'small muted' }, 'Skills with "Show in graph" ticked appear as nodes in the knowledge graph.'),
    SKILL_GROUPS.map((g) => [
      el('h3', {}, g),
      w.skills.map((s, i) => s.group !== g ? null : el('div', { class: 'listitem' },
        el('div', {}, el('div', { class: 't' }, s.label), el('div', { class: 's' }, `${s.id} · ${s.inGraph ? 'in graph' : 'list only'}`)),
        el('button', { class: 'btn', onclick: () => { state.skill = i; state.newItem = false; render(); } }, 'Edit'))),
    ]),
    el('button', { class: 'btn primary', onclick: () => {
      w.skills.push({ id: '', label: '', group: 'GenAI and Agentic AI', cluster: 'ai', evidence: 'project', summary: '', inGraph: true });
      state.skill = w.skills.length - 1; state.newItem = true; render();
    } }, 'Add skill'),
  ];
}
function skillForm(w) {
  const s = w.skills[state.skill];
  let idInput;
  return [
    el('h2', {}, state.newItem ? 'New skill' : 'Edit skill'),
    el('div', { class: 'row' },
      field('Name', s, 'label', { max: 40, onInput: (v) => { if (state.newItem && idInput) { s.id = slug(v); idInput.value = s.id; } } }),
      (() => { const f = field('Id (letters, numbers, dashes)', s, 'id', { max: 40, readonly: !state.newItem }); idInput = f.querySelector('input'); return f; })()),
    el('div', { class: 'row' }, select('Group', s, 'group', SKILL_GROUPS), select('Graph branch', s, 'cluster', CLUSTERS)),
    select('Evidence', s, 'evidence', EVIDENCE),
    field('One-line summary', s, 'summary', { max: 200 }),
    check('Show in the knowledge graph', s, 'inGraph', true),
    el('div', { class: 'actions' },
      el('button', { class: 'btn primary', onclick: () => {
        if (!s.label.trim() || !/^[a-z0-9][a-z0-9-]{1,39}$/.test(s.id)) return toast('Give it a name and an id (lowercase letters, numbers, dashes).', true);
        if (w.skills.filter((x) => x.id === s.id).length > 1) return toast('That id is already used.', true);
        state.skill = null; render(); toast('Done. Press Save changes to publish.');
      } }, 'Done'),
      el('button', { class: 'btn danger', onclick: () => { if (confirm('Delete this skill? Projects stop linking to it.')) { w.skills.splice(state.skill, 1); state.skill = null; dirty(); render(); } } }, 'Delete')),
  ];
}

function filesTab(w) {
  const p = w.profile;
  const photoIn = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'ph' });
  const resumeIn = el('input', { type: 'file', accept: 'application/pdf', id: 'rs' });
  const upload = async (kind, input, key) => {
    const f = input.files[0]; if (!f) return;
    try {
      const { url } = await api('POST', `/api/admin/upload?kind=${kind}`, undefined, await f.arrayBuffer());
      p[key] = url; await save(true); render(); toast('Uploaded and saved.');
    } catch (e) { toast(e.message, true); }
  };
  return [
    el('h2', {}, 'Photo'),
    p.photo ? el('img', { class: 'preview', src: p.photo, alt: 'Current photo' }) : el('p', { class: 'muted' }, 'No photo (initials are shown).'),
    el('label', { for: 'ph' }, 'Choose a JPG, PNG or WebP (up to 3 MB). Square, head-and-shoulders photos look best.'), photoIn,
    el('div', { class: 'actions' },
      el('button', { class: 'btn primary', onclick: () => upload('photo', photoIn, 'photo') }, 'Upload photo'),
      el('button', { class: 'btn', onclick: () => { p.photo = null; dirty(); render(); } }, 'Use initials instead')),
    el('h2', { class: 'gap' }, 'Resume'),
    el('p', { class: 'small' }, 'Current file: ', el('a', { class: 'link', href: p.resumeHref, target: '_blank', rel: 'noopener' }, p.resumeHref)),
    el('label', { for: 'rs' }, 'Choose a PDF (up to 6 MB)'), resumeIn,
    el('div', { class: 'actions' }, el('button', { class: 'btn primary', onclick: () => upload('resume', resumeIn, 'resumeHref') }, 'Upload resume')),
  ];
}

function securityTab() {
  const cur = el('input', { type: 'password', id: 'cur', autocomplete: 'current-password' });
  const nw = el('input', { type: 'password', id: 'nw', autocomplete: 'new-password' });
  const backups = el('div', {}, el('p', { class: 'muted small' }, 'Loading…'));
  api('GET', '/api/admin/backups').then(({ backups: list }) => {
    backups.replaceChildren(list.length ? list.slice(0, 15).map((n) => {
      const t = new Date(Number(n.replace(/\D/g, '')));
      return el('div', { class: 'listitem' }, el('span', {}, t.toLocaleString()), el('button', { class: 'btn', onclick: async () => {
        if (!confirm('Restore this version? Your current saved content is backed up first.')) return;
        try { await api('POST', '/api/admin/restore', { name: n }); await load(); toast('Restored.'); } catch (e) { toast(e.message, true); }
      } }, 'Restore'));
    }) : el('p', { class: 'muted small' }, 'No earlier versions yet. One is kept each time you save.'));
  }).catch(() => {});
  return [
    el('h2', {}, 'Change password'),
    el('label', { for: 'cur' }, 'Current password'), cur,
    el('label', { for: 'nw' }, 'New password (12+ characters)'), nw,
    el('div', { class: 'actions' }, el('button', { class: 'btn primary', onclick: async () => {
      try { await api('POST', '/api/admin/password', { current: cur.value, next: nw.value }); cur.value = ''; nw.value = ''; toast('Password changed.'); } catch (e) { toast(e.message, true); }
    } }, 'Change password')),
    el('h2', { class: 'gap' }, 'Earlier versions'),
    backups,
    el('h2', { class: 'gap' }, 'Start over'),
    el('p', { class: 'small muted' }, 'Removes everything you edited and shows the content that came with the site. A backup is kept first.'),
    el('button', { class: 'btn danger', onclick: async () => {
      if (!confirm('Reset the site to its original content?')) return;
      try { await api('POST', '/api/admin/reset', {}); await load(); toast('Reset to the original content.'); } catch (e) { toast(e.message, true); }
    } }, 'Reset to original'),
  ];
}

/* ---------- data ---------- */
function effective(stored, defaults) {
  const pick = (k) => clone(stored?.[k] ?? defaults?.[k] ?? (k === 'projects' || k === 'skills' ? [] : {}));
  const w = { profile: pick('profile'), site: pick('site'), projects: pick('projects'), skills: pick('skills') };
  w.site.introLines = [(w.site.introLines || [])[0] || '', (w.site.introLines || [])[1] || ''];
  w.site.featured = w.site.featured || [];
  return w;
}
async function save(quiet) {
  try {
    const { content } = await api('PUT', '/api/admin/content', state.working);
    state.working = effective(content, state.defaults); state.dirty = false;
    if (!quiet) { render(); toast('Saved. The site is updated.'); }
  } catch (e) { toast(e.message, true); if (e.status === 401) boot(); throw e; }
}
async function load() {
  const { content, defaults } = await api('GET', '/api/admin/content');
  state.defaults = defaults; state.working = effective(content, defaults); state.dirty = false; render();
}
async function boot() {
  try {
    const status = await api('GET', '/api/admin/status');
    if (!status.loggedIn) return loginScreen(status);
    await load();
  } catch (e) { app.replaceChildren(el('p', { class: 'pad err' }, e.message)); }
}
boot();
