import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { profile } from '../../data/profile';
import { site } from '../../data/site';

const COLOURS = ['#a78bfa', '#38bdf8', '#2dd4bf', '#fbbf24'];
const FILLS = ['bg-ai/20 border-ai', 'bg-infra/20 border-infra', 'bg-net/20 border-net', 'bg-exp/20 border-exp'];
const SUB = site.tagline;
const L1 = site.introLines[0] ?? '';
const L2 = site.introLines[1] ?? '';
const LABELS: Record<string, string> = { b1: 'Resume', b2: 'LinkedIn', b3: 'GitHub', c1: site.expertise[0]?.label ?? '', c2: site.expertise[1]?.label ?? '', c3: site.expertise[2]?.label ?? '', c4: site.expertise[3]?.label ?? '' };

/** Slots the "cursors" draw, in order. `cls` is the wireframe shape of each slot. */
const slots = [
  { id: 'avatar', cls: 'h-24 w-24 shrink-0 rounded-full sm:h-36 sm:w-36' },
  { id: 'name', cls: 'h-10 w-64 max-w-full rounded-lg sm:h-12 sm:w-96' },
  { id: 'sub', cls: 'h-6 w-72 max-w-full rounded-md sm:w-[28rem]' },
  { id: 'l1', cls: 'h-7 w-72 max-w-full rounded-md sm:h-8 sm:w-[28rem]' },
  { id: 'l2', cls: 'h-7 w-72 max-w-full rounded-md sm:h-8 sm:w-[28rem]' },
  { id: 'b1', cls: 'h-9 w-24 rounded-xl' },
  { id: 'b2', cls: 'h-9 w-20 rounded-xl' },
  { id: 'b3', cls: 'h-9 w-20 rounded-xl' },
  { id: 'c1', cls: 'h-16 rounded-2xl sm:h-20' },
  { id: 'c2', cls: 'h-16 rounded-2xl sm:h-20' },
  { id: 'c3', cls: 'h-16 rounded-2xl sm:h-20' },
  { id: 'c4', cls: 'h-16 rounded-2xl sm:h-20' },
  { id: 'graph', cls: 'h-32 w-full rounded-2xl sm:h-44' },
] as const;

const KEY = 'introSeen';

/** Whether to run the intro: once per browser session, never for automation or reduced motion. */
export function shouldPlayIntro(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('intro') === '1') return true;
    if (navigator.webdriver) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return window.sessionStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

/**
 * A short, skippable intro: one cursor per slot draws a wireframe of the page,
 * types the headline, picks the colours, then the real page is revealed.
 */
export function IntroBuild({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState(0); // 0 start, 1 draw, 2 type, 3 colour, 4 fade out
  const [typed, setTyped] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const [pos, setPos] = useState<{ x: number; y: number }[]>(() => slots.map((_, i) => ({ x: 20 + i * 24, y: -40 })));
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    try { window.sessionStorage.setItem(KEY, '1'); } catch { /* storage unavailable */ }
    onDone();
  }, [onDone]);

  useEffect(() => {
    const t = [
      window.setTimeout(() => setPhase(1), 300),
      window.setTimeout(() => setPhase(2), 2600),
      window.setTimeout(() => setPhase(3), 4700),
      window.setTimeout(() => setPhase(4), 6000),
      window.setTimeout(finish, 6700),
    ];
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();
    window.addEventListener('keydown', onKey);
    return () => { t.forEach(window.clearTimeout); window.removeEventListener('keydown', onKey); };
  }, [finish]);

  // Typing the name and the headline.
  useEffect(() => {
    if (phase !== 2) return;
    const total = profile.name.length + SUB.length + L1.length + L2.length;
    const iv = window.setInterval(() => setTyped((n) => Math.min(total, n + 4)), 40);
    return () => window.clearInterval(iv);
  }, [phase]);

  // Move each cursor to its slot: corner while drawing, centre while colouring.
  useLayoutEffect(() => {
    if (phase === 0) return;
    setPos(slots.map((_, i) => {
      const r = refs.current[i]?.getBoundingClientRect();
      if (!r) return { x: 0, y: 0 };
      if (phase === 1) return { x: r.right - 6, y: r.bottom - 6 };
      if (phase === 2) return i === 1 ? { x: r.left + 10 + Math.min(typed, profile.name.length) * 12, y: r.bottom - 6 } : { x: r.right - 6, y: r.bottom + 4 };
      return { x: r.right - 10, y: r.bottom - 8 };
    }));
  }, [phase, typed]);

  const name = profile.name.slice(0, typed);
  const subT = Math.max(0, typed - profile.name.length);
  const sub = SUB.slice(0, subT);
  const l1 = L1.slice(0, Math.max(0, subT - SUB.length));
  const l2 = L2.slice(0, Math.max(0, subT - SUB.length - L1.length));

  return (
    <div
      className={`fixed inset-0 z-[90] overflow-hidden bg-bg transition-opacity duration-700 ${phase === 4 ? 'opacity-0' : 'opacity-100'}`}
      role="region"
      aria-label="Intro animation"
    >
      <button
        type="button"
        onClick={finish}
        className="absolute right-4 top-4 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg hover:border-muted"
      >
        Skip intro
      </button>

      <div className="mx-auto flex h-full w-full max-w-5xl flex-col justify-center gap-5 px-5 sm:px-8" aria-hidden="true">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
          <Slot i={0} phase={phase} refs={refs} photo />
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <Slot i={1} phase={phase} refs={refs} text={name} big />
            <Slot i={2} phase={phase} refs={refs} text={sub} />
            <Slot i={3} phase={phase} refs={refs} text={l1} />
            <Slot i={4} phase={phase} refs={refs} text={l2} />
            <div className="flex gap-3">{[5, 6, 7].map((i) => <Slot key={i} i={i} phase={phase} refs={refs} text={phase >= 3 ? LABELS[slots[i].id] : ''} small />)}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[8, 9, 10, 11].map((i) => <Slot key={i} i={i} phase={phase} refs={refs} fill={FILLS[i - 8]} text={phase >= 3 ? LABELS[slots[i].id] : ''} small />)}
        </div>
        <Slot i={12} phase={phase} refs={refs} fill="bg-ai/10 border-ai/60" mini />
      </div>

      {pos.map((p, i) => (
        <svg
          key={slots[i].id}
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-0 top-0 drop-shadow"
          style={{
            transform: `translate(${p.x}px, ${p.y}px)`,
            transition: `transform ${phase === 2 ? 120 : 900}ms cubic-bezier(.3,.7,.2,1) ${phase === 1 ? i * 70 : 0}ms`,
            opacity: phase === 0 ? 0 : 1,
          }}
        >
          <path d="M4 2l16 9-7 2-3 7z" fill={COLOURS[i % 4]} stroke="#0a0f1a" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}

function Slot({
  i, phase, refs, text, big, fill, photo, small, mini,
}: {
  i: number; phase: number; refs: React.MutableRefObject<(HTMLDivElement | null)[]>; text?: string; big?: boolean; fill?: string; photo?: boolean; small?: boolean; mini?: boolean;
}) {
  const drawn = phase >= 1;
  const coloured = phase >= 3;
  return (
    <div
      ref={(el) => { refs.current[i] = el; }}
      className={`${slots[i].cls} flex items-center overflow-hidden border-2 px-2 transition-all duration-700 ${
        drawn ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
      } ${coloured && fill ? fill : coloured && i < 8 ? 'border-infra/70 bg-infra/10' : 'border-line bg-transparent'}`}
      style={{ transitionDelay: drawn && phase === 1 ? `${i * 70}ms` : '0ms', borderStyle: phase >= 3 ? 'solid' : 'dashed' }}
    >
      {photo && coloured && profile.photo ? <img src={profile.photo} alt="" className="-mx-2 h-full w-[calc(100%+1rem)] object-cover object-top" /> : null}
      {mini && coloured ? <MiniGraph /> : null}
      {text ? (
        <span className={`whitespace-nowrap ${small ? 'text-xs font-semibold text-fg sm:text-sm' : 'font-bold'} ${big ? 'bg-gradient-to-r from-ai via-infra to-net bg-clip-text text-2xl text-transparent sm:text-4xl' : 'text-[11px] text-fg sm:text-base'}`}>
          {text}
        </span>
      ) : null}
    </div>
  );
}

const MINI: [number, number][] = [
  [150, 50], [60, 22], [240, 22], [40, 70], [260, 74], [105, 85], [195, 85], [105, 14], [195, 14], [10, 45], [290, 45], [75, 48], [225, 52],
];
const EDGES: [number, number][] = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [1, 9], [2, 10], [3, 11], [4, 12], [1, 7], [2, 8], [5, 3], [6, 4], [0, 11], [0, 12]];
function MiniGraph() {
  return (
    <svg viewBox="0 0 300 100" preserveAspectRatio="xMidYMid meet" className="h-full w-full" style={{ filter: 'drop-shadow(0 0 4px rgba(167,139,250,0.7))' }}>
      {EDGES.map(([a, b], k) => (
        <line key={k} x1={MINI[a][0]} y1={MINI[a][1]} x2={MINI[b][0]} y2={MINI[b][1]} stroke="#7c8db0" strokeWidth="0.9" strokeDasharray="3 3" className="kg-fade-in" />
      ))}
      {MINI.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r={k === 0 ? 7 : 3.6} fill={COLOURS[k % 4]} className="kg-pop" />
      ))}
    </svg>
  );
}
