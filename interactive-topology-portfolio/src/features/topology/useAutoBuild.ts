import { useCallback, useEffect, useRef } from 'react';
import { clusterIds } from '../../data/topology';
import { isExpandable } from './model';

/**
 * Makes the graph build itself on open: the clusters open one after another.
 * Stops the moment the visitor interacts (call `cancel`). With reduced motion
 * everything is opened at once, without the animation.
 */
export function useAutoBuild(
  enabled: boolean,
  setExpanded: (fn: (prev: ReadonlySet<string>) => ReadonlySet<string>) => void,
  { startDelay = 900, step = 1100 }: { startDelay?: number; step?: number } = {},
) {
  const cancelled = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const ids = clusterIds.filter(isExpandable);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setExpanded((prev) => new Set([...prev, ...ids]));
      return;
    }
    cancelled.current = false;
    const timers = ids.map((id, i) =>
      window.setTimeout(() => {
        if (cancelled.current) return;
        setExpanded((prev) => new Set(prev).add(id));
      }, startDelay + i * step),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [enabled, setExpanded, startDelay, step]);

  return useCallback(() => {
    cancelled.current = true;
  }, []);
}
