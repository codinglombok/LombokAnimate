/**
 * LombokAnimate — parallax module
 * GPU-composited parallax via will-change: transform + RAF.
 * Supports: vertical, horizontal, rotation, scale, opacity, custom CSS var.
 *
 * Usage:
 *   <div data-la="parallax" data-la-speed="0.3">...</div>
 *   <div data-la="parallax" data-la-speed="-0.5" data-la-axis="x">...</div>
 *   <div data-la="parallax" data-la-rotate="30">...</div>
 *
 * ~0.9KB gzipped
 */

import type { ModuleDefinition } from '../core/index.js';
import { getLA } from '../core/index.js';

export interface ParallaxOptions {
  speed?: number;      // parallax multiplier, default 0.3. Negative = opposite direction
  axis?: 'y' | 'x';   // default 'y'
  rotate?: number;     // max rotation in deg
  scale?: number;      // max additional scale (0.2 = scale 1 to 1.2)
  opacity?: number;    // min opacity (0.3 = fade from 1 to 0.3 as element exits)
  cssVar?: string;     // set a CSS variable instead of inline transform
  clamp?: boolean;     // clamp effect to element visibility, default true
}

type ParallaxEntry = {
  el: HTMLElement;
  opts: ParallaxOptions;
  rect: DOMRect;
};

const tracked: ParallaxEntry[] = [];
let rafId: number | null = null;
let scrollY = 0;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function tick(): void {
  const targetY = window.scrollY;
  scrollY = lerp(scrollY, targetY, 0.12); // smooth scroll lag

  const vh = window.innerHeight;

  for (const entry of tracked) {
    const { el, opts, rect } = entry;
    const center = rect.top + rect.height / 2 - scrollY;
    const progress = 1 - center / (vh / 2 + rect.height / 2);

    const speed = opts.speed ?? 0.3;
    const dy = opts.axis === 'x' ? 0 : progress * speed * 100;
    const dx = opts.axis === 'x' ? progress * speed * 100 : 0;
    const rot = opts.rotate ? progress * opts.rotate : 0;
    const sc = opts.scale ? 1 + progress * opts.scale : 1;

    if (opts.cssVar) {
      el.style.setProperty(opts.cssVar, String(progress.toFixed(4)));
    } else {
      const parts: string[] = [];
      if (dx || dy) parts.push(`translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`);
      if (rot) parts.push(`rotate(${rot.toFixed(2)}deg)`);
      if (opts.scale) parts.push(`scale(${sc.toFixed(4)})`);
      el.style.transform = parts.join(' ') || '';
    }

    if (opts.opacity !== undefined) {
      const vis = Math.max(0, Math.min(1, 1 - Math.abs(progress) * (1 - opts.opacity)));
      el.style.opacity = String(vis.toFixed(3));
    }
  }

  rafId = requestAnimationFrame(tick);
}

function start(): void {
  if (rafId !== null) return;
  tick();
}

function stop(): void {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
}

export function initParallax(el: HTMLElement, opts: ParallaxOptions = {}): void {
  const core = getLA();
  if (core.reducedMotion) return;

  el.style.willChange = 'transform';

  const entry: ParallaxEntry = {
    el,
    opts,
    rect: el.getBoundingClientRect(),
  };
  entry.rect = new DOMRect(
    entry.rect.left,
    entry.rect.top + window.scrollY,
    entry.rect.width,
    entry.rect.height,
  );

  tracked.push(entry);

  // Update rect on resize
  const ro = new ResizeObserver(() => {
    entry.rect = (() => {
      const r = el.getBoundingClientRect();
      return new DOMRect(r.left, r.top + window.scrollY, r.width, r.height);
    })();
  });
  ro.observe(el);
  // Store ro on entry for cleanup
  (entry as any)._ro = ro;

  start();
}

export function destroyParallax(el: HTMLElement): void {
  const idx = tracked.findIndex((e) => e.el === el);
  if (idx !== -1) {
    const entry = tracked[idx] as any;
    if (entry?._ro) entry._ro.disconnect(); // cleanup ResizeObserver
    tracked.splice(idx, 1);
  }
  if (tracked.length === 0) stop();
}

export const ParallaxModule: ModuleDefinition = {
  name: 'parallax',
  selector: '[data-la="parallax"]',
  init(el: Element, options: Record<string, unknown>) {
    initParallax(el as HTMLElement, options as ParallaxOptions);
  },
  destroy(el: Element) {
    destroyParallax(el as HTMLElement);
  },
};

export default ParallaxModule;
