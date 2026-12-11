import { createElement, useEffect, useRef, type ReactNode } from 'react';

const skip = () =>
  typeof window === 'undefined' ||
  !('IntersectionObserver' in window) ||
  navigator.webdriver ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fades and lifts its content in once, when it scrolls into view. Content is always visible without JS or when motion is reduced. */
export function Reveal({ children, delay = 0, className = '', as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || skip()) return;
    el.classList.add('reveal-hidden');
    el.style.setProperty('--reveal-delay', `${delay}ms`);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.remove('reveal-hidden');
          el.classList.add('reveal-in');
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [delay]);
  return createElement(as, { ref, className }, children);
}
