/**
 * LombokAnimate — morph module
 * SVG path morphing between shapes using Web Animations API.
 * Supports: path-to-path, shape presets, and SMIL-free implementation.
 *
 * Usage (declarative):
 *   <svg data-la="morph" data-la-to="#target-path" data-la-duration="600">
 *     <path d="M10 80 Q 95 10 180 80" />
 *   </svg>
 *
 * Usage (imperative):
 *   import { morphPath, morphPreset } from 'lombokanimate/morph';
 *   morphPath(pathEl, 'M0 0 L100 100 L200 0 Z', { duration: 500 });
 *   morphPreset(svgEl, 'circle', 'star', { duration: 800 });
 *
 * ~1.1KB gzipped
 */

import type { ModuleDefinition } from '../core/index.js';
import { getLA } from '../core/index.js';

export interface MorphOptions {
  duration?: number;
  easing?: string;
  loop?: boolean;       // loop back and forth
  loopDelay?: number;   // ms between loops
  fill?: FillMode;
  onComplete?: () => void;
}

// ─── Path normalization ───────────────────────────────────────────────────────
// Converts path commands to absolute, handles mismatched point counts.

function parsePathPoints(d: string): number[] {
  // Extract all numbers from the path string
  return (d.match(/-?[0-9]*\.?[0-9]+/g) ?? []).map(Number);
}

function normalizePoints(from: number[], to: number[]): [number[], number[]] {
  // If lengths differ, pad the shorter one by interpolating midpoints
  if (from.length === to.length) return [from, to];

  const [shorter, longer] = from.length < to.length ? [from, to] : [to, from];
  const ratio = longer.length / shorter.length;

  const padded: number[] = [];
  for (let i = 0; i < shorter.length; i++) {
    const cur = shorter[i] ?? 0;
    padded.push(cur);
    const extraCount = Math.round(ratio) - 1;
    for (let j = 0; j < extraCount && padded.length < longer.length; j++) {
      // Insert interpolated points between current and next
      const nextVal = shorter[Math.min(i + 1, shorter.length - 1)] ?? cur;
      padded.push(cur + ((nextVal - cur) * (j + 1)) / (extraCount + 1));
    }
  }

  // Ensure same length
  while (padded.length < longer.length) padded.push(padded[padded.length - 1] ?? 0);
  padded.length = longer.length;

  return from.length < to.length ? [padded, longer] : [longer, padded];
}

function rebuildPath(template: string, points: number[]): string {
  let i = 0;
  return template.replace(/-?[0-9]*\.?[0-9]+/g, () => {
    const val = points[i++] ?? 0;
    return val.toFixed(3);
  });
}

// ─── Core morph function ──────────────────────────────────────────────────────

export function morphPath(
  el: SVGPathElement,
  toD: string,
  opts: MorphOptions = {}
): Animation | null {
  const core = getLA();
  if (core.reducedMotion) {
    el.setAttribute('d', toD);
    return null;
  }

  const fromD = el.getAttribute('d') ?? '';
  const fromPts = parsePathPoints(fromD);
  const toPts = parsePathPoints(toD);
  const [normFrom, normTo] = normalizePoints(fromPts, toPts);

  // Build intermediate keyframes by interpolating points
  const steps = 20;
  const keyframes: Keyframe[] = [];

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const pts = normFrom.map((p, i) => p + ((normTo[i] ?? p) - p) * t);
    keyframes.push({ d: rebuildPath(fromD, pts) } as Keyframe);
  }

  const anim = el.animate(keyframes, {
    duration: opts.duration ?? 600,
    easing: opts.easing ?? 'cubic-bezier(0.4, 0, 0.2, 1)',
    fill: opts.fill ?? 'forwards',
  });

  anim.addEventListener('finish', () => {
    el.setAttribute('d', toD);
    opts.onComplete?.();

    if (opts.loop) {
      setTimeout(() => {
        const { onComplete: _oc, ...loopOpts } = opts;
        morphPath(el, fromD, loopOpts);
      }, opts.loopDelay ?? 500);
    }
  });

  return anim;
}

// ─── Preset shapes ────────────────────────────────────────────────────────────
// Built-in normalized shapes in 100x100 viewBox space.

export const SHAPES: Record<string, string> = {
  circle: 'M 50 10 A 40 40 0 1 1 49.999 10 Z',
  square: 'M 10 10 L 90 10 L 90 90 L 10 90 Z',
  triangle: 'M 50 10 L 90 90 L 10 90 Z',
  star: 'M 50 5 L 61 35 L 95 35 L 68 57 L 79 91 L 50 70 L 21 91 L 32 57 L 5 35 L 39 35 Z',
  hexagon: 'M 50 5 L 93 27.5 L 93 72.5 L 50 95 L 7 72.5 L 7 27.5 Z',
  heart: 'M 50 85 C 20 65 5 50 5 35 C 5 20 15 10 30 10 C 38 10 45 15 50 20 C 55 15 62 10 70 10 C 85 10 95 20 95 35 C 95 50 80 65 50 85 Z',
  diamond: 'M 50 5 L 95 50 L 50 95 L 5 50 Z',
  cross: 'M 35 10 L 65 10 L 65 35 L 90 35 L 90 65 L 65 65 L 65 90 L 35 90 L 35 65 L 10 65 L 10 35 L 35 35 Z',
};

export function morphPreset(
  el: SVGPathElement,
  from: keyof typeof SHAPES | string,
  to: keyof typeof SHAPES | string,
  opts: MorphOptions = {}
): Animation | null {
  const fromD = SHAPES[from] ?? from;
  const toD = SHAPES[to] ?? to;

  el.setAttribute('d', fromD);
  return morphPath(el, toD, opts);
}

// ─── Multi-element coordinated morph ─────────────────────────────────────────

export interface MorphSequenceStep {
  el: SVGPathElement;
  to: string;
  delay?: number;
}

export function morphSequence(steps: MorphSequenceStep[], opts: MorphOptions = {}): void {
  steps.forEach(({ el, to, delay = 0 }) => {
    setTimeout(() => morphPath(el, to, opts), delay);
  });
}

// ─── Text path morph ──────────────────────────────────────────────────────────
// Morphs an SVG text element's textPath href from one path to another.

export function morphTextPath(
  textEl: SVGTextElement,
  toPathD: string,
  opts: MorphOptions = {}
): void {
  const textPath = textEl.querySelector('textPath');
  if (!textPath) return;

  const refId = textPath.getAttribute('href') ?? textPath.getAttribute('xlink:href') ?? '';
  const pathEl = document.querySelector(refId) as SVGPathElement | null;
  if (pathEl) morphPath(pathEl, toPathD, opts);
}

// ─── Module definition ────────────────────────────────────────────────────────

export const MorphModule: ModuleDefinition = {
  name: 'morph',
  selector: '[data-la="morph"]',
  init(el: Element, options: Record<string, unknown>) {
    const pathEl = el.tagName === 'path'
      ? el as unknown as SVGPathElement
      : el.querySelector('path') as SVGPathElement | null;

    if (!pathEl) return;

    const toSelector = options.to as string;
    const toEl = toSelector ? (document.querySelector(toSelector) as SVGPathElement | null) : null;
    const toD = toEl?.getAttribute('d') ?? options.toD as string ?? '';

    if (!toD) return;

    const core = getLA();

    core.observer.watch(el, (entry) => {
      if (entry.isIntersecting) {
        morphPath(pathEl, toD, {
          duration: options.duration as number,
          easing: options.easing as string,
          loop: options.loop as boolean,
        });
        core.observer.unwatch(el);
      }
    }, { rootMargin: core.config.rootMargin, threshold: 0.2 });
  },
};

export default MorphModule;
