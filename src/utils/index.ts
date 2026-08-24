/**
 * LombokAnimate — utils
 * Tree-shakeable, zero-dependency utility functions.
 * Import only what you need — bundler drops the rest.
 *
 * @module lombokanimate/utils
 */

// ─── Math ─────────────────────────────────────────────────────────────────────

/** Linear interpolation */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Clamped linear interpolation */
export const clamp = (value: number, min = 0, max = 1): number =>
  Math.max(min, Math.min(max, value));

/** Map a value from one range to another */
export const mapRange = (
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
): number => ((value - inMin) / (inMax - inMin)) * (outMax - outMin) + outMin;

/** Round to N decimal places */
export const round = (n: number, decimals = 2): number => {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
};

/** 2D distance between two points */
export const dist2D = (x1: number, y1: number, x2: number, y2: number): number =>
  Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);

/** Degrees to radians */
export const deg2rad = (deg: number): number => (deg * Math.PI) / 180;

/** Radians to degrees */
export const rad2deg = (rad: number): number => (rad * 180) / Math.PI;

// ─── RAF / timing ─────────────────────────────────────────────────────────────

/**
 * Smooth requestAnimationFrame wrapper with auto-cancellation.
 * Returns a cancel function.
 *
 * @example
 * const cancel = raf((ts, delta) => {
 *   x += delta * speed;
 *   el.style.transform = `translateX(${x}px)`;
 *   return x < 1000; // return false to stop
 * });
 */
export function raf(fn: (timestamp: number, delta: number) => boolean | void): () => void {
  let id: number;
  let last = 0;

  function tick(ts: number): void {
    const delta = Math.min(ts - last, 100);
    last = ts;
    const keepGoing = fn(ts, delta);
    if (keepGoing !== false) id = requestAnimationFrame(tick);
  }

  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

/**
 * Debounced RAF — coalesces multiple calls in the same frame.
 * Useful for resize handlers.
 */
export function rafDebounce(fn: () => void): () => void {
  let id: number | null = null;
  return () => {
    if (id !== null) cancelAnimationFrame(id);
    id = requestAnimationFrame(() => { id = null; fn(); });
  };
}

/**
 * Defer fn to next idle period (requestIdleCallback with RAF fallback).
 */
export function idle(fn: () => void, timeout = 2000): void {
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(fn, { timeout });
  } else {
    setTimeout(fn, 0);
  }
}

// ─── Viewport ─────────────────────────────────────────────────────────────────

/** Is element fully or partially visible in the viewport? */
export function isVisible(el: Element, partial = true): boolean {
  const rect = el.getBoundingClientRect();
  const wh = window.innerHeight;
  const ww = window.innerWidth;
  if (partial) {
    return rect.bottom > 0 && rect.top < wh && rect.right > 0 && rect.left < ww;
  }
  return rect.top >= 0 && rect.left >= 0 && rect.bottom <= wh && rect.right <= ww;
}

/** Scroll progress of an element (0 = just entered, 1 = just left) */
export function scrollProgress(el: Element): number {
  const rect = el.getBoundingClientRect();
  const wh = window.innerHeight;
  return clamp((wh - rect.top) / (wh + rect.height));
}

/** Distance from element center to viewport center (−1 to 1) */
export function viewportOffset(el: Element): number {
  const rect = el.getBoundingClientRect();
  const centerEl = rect.top + rect.height / 2;
  const centerVP = window.innerHeight / 2;
  return (centerEl - centerVP) / (window.innerHeight / 2);
}

// ─── Accessibility ────────────────────────────────────────────────────────────

/** True if user has opted for reduced motion */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Watch for reduced-motion preference changes */
export function onMotionPreferenceChange(fn: (reduced: boolean) => void): () => void {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const handler = (e: MediaQueryListEvent) => fn(e.matches);
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

/** True if user prefers reduced transparency */
export function prefersReducedTransparency(): boolean {
  return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

// ─── DOM helpers ──────────────────────────────────────────────────────────────

/** Force a reflow (used to reliably trigger CSS transitions) */
export function reflow(el: HTMLElement): void {
  void el.offsetHeight;
}

/** Wait for next paint */
export function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** Wait N milliseconds */
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Parse a duration string like "400ms" or "0.4s" into milliseconds */
export function parseDuration(str: string): number {
  if (str.endsWith('ms')) return parseFloat(str);
  if (str.endsWith('s')) return parseFloat(str) * 1000;
  return parseFloat(str);
}

/** Get CSS custom property value from an element */
export function getCSSVar(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

/** Set multiple CSS custom properties at once */
export function setCSSVars(el: HTMLElement, vars: Record<string, string | number>): void {
  for (const [k, v] of Object.entries(vars)) {
    el.style.setProperty(k.startsWith('--') ? k : `--${k}`, String(v));
  }
}

// ─── Color helpers ────────────────────────────────────────────────────────────

/** Interpolate between two hex colors */
export function lerpColor(from: string, to: string, t: number): string {
  const parse = (hex: string): [number, number, number] => {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(from);
  const [r2, g2, b2] = parse(to);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `rgb(${r},${g},${b})`;
}

/** Convert hex to rgba string */
export function hexToRgba(hex: string, alpha = 1): string {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
