import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { profile } from '../../data/profile';

const COLOURS = ['#a78bfa', '#38bdf8', '#2dd4bf', '#fbbf24'];
const FILLS = ['bg-ai/20 border-ai', 'bg-infra/20 border-infra', 'bg-net/20 border-net', 'bg-exp/20 border-exp'];
const SUB = 'Infrastructure Automation Engineer · GenAI & Agentic AI';

/** Slots the "cursors" draw, in order. `cls` is the wireframe shape of each slot. */
const slots = [
  { id: 'avatar', cls: 'h-20 w-20 shrink-0 rounded-full sm:h-28 sm:w-28' },
  { id: 'name', cls: 'h-10 w-64 max-w-full rounded-lg sm:h-12 sm:w-96' },
  { id: 'sub', cls: 'h-6 w-72 max-w-full rounded-md sm:w-[28rem]' },
  { id: 'l1', cls: 'h-3 w-60 max-w-full rounded sm:w-96' },
  { id: 'l2', cls: 'h-3 w-44 max-w-full rounded sm:w-72' },
  { id: 'b1', cls: 'h-9 w-24 rounded-xl' },
  { id: 'b2', cls: 'h-9 w-20 rounded-xl' },
  { id: 'b3', cls: 'h-9 w-20 rounded-xl' },
  { id: 'c1', cls: 'h-16 rounded-2xl' },
  { id: 'c2', cls: 'h-16 rounded-2xl' },
  { id: 'c3', cls: 'h-16 rounded-2xl' },
  { id: 'c4', cls: 'h-16 rounded-2xl' },
  { id: 'graph', cls: 'h-28 w-full rounded-2xl sm:h-36' },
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
    const total = profile.name.length + SUB.length;
    const iv = window.setInterval(() => setTyped((n) => Math.min(total, n + 2)), 45);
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
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }));
  }, [phase, typed]);

  const name = profile.name.slice(0, typed);
  const sub = SUB.slice(0, Math.max(0, typed - profile.name.length));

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
          <Slot i={0} phase={phase} refs={refs} />
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <Slot i={1} phase={phase} refs={refs} text={name} big />
            <Slot i={2} phase={phase} refs={refs} text={sub} />
            <Slot i={3} phase={phase} refs={refs} />
            <Slot i={4} phase={phase} refs={refs} />
            <div className="flex gap-3"><Slot i={5} phase={phase} refs={refs} /><Slot i={6} phase={phase} refs={refs} /><Slot i={7} phase={phase} refs={refs} /></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[8, 9, 10, 11].map((i) => <Slot key={i} i={i} phase={phase} refs={refs} fill={FILLS[i - 8]} />)}
        </div>
        <Slot i={12} phase={phase} refs={refs} fill="bg-ai/10 border-ai/60" />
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
  i, phase, refs, text, big, fill,
}: {
  i: number; phase: number; refs: React.MutableRefObject<(HTMLDivElement | null)[]>; text?: string; big?: boolean; fill?: string;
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
      {text ? (
        <span className={`whitespace-nowrap font-bold ${big ? 'bg-gradient-to-r from-ai via-infra to-net bg-clip-text text-2xl text-transparent sm:text-4xl' : 'text-[10px] text-fg sm:text-base'}`}>
          {text}
        </span>
      ) : null}
    </div>
  );
}
