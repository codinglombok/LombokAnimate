/**
 * LombokAnimate — scroll-reveal module
 * Declarative scroll-triggered element reveal with CSS transitions.
 *
 * Usage (declarative):
 *   <div data-la="reveal" data-la-effect="fade-up" data-la-delay="200">…</div>
 *
 * Usage (imperative):
 *   import { ScrollReveal } from 'lombokanimate/scroll-reveal';
 *   ScrollReveal.init(document.querySelectorAll('.card'), { effect: 'fade-up' });
 *
 * Effects: fade | fade-up | fade-down | fade-left | fade-right |
 *          zoom-in | zoom-out | flip-x | flip-y | blur-in | slide-up
 *
 * ~1.2KB gzipped
 */

import type { LACore, ModuleDefinition } from '../core/index.js';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RevealOptions {
  effect?: keyof typeof EFFECTS;
  duration?: number;      // ms, default 600
  delay?: number;         // ms, default 0
  easing?: string;        // CSS timing function
  once?: boolean;         // true = don't re-hide on scroll out
  distance?: number;      // translation distance in px, default 40
  scale?: number;         // for zoom effects, default 0.85
  stagger?: number;       // ms delay between siblings, default 0
}

// ─── Built-in effects ────────────────────────────────────────────────────────

const EFFECTS = {
  fade: {
    hidden:  { opacity: '0' },
    visible: { opacity: '1' },
  },
  'fade-up': {
    hidden:  { opacity: '0', transform: 'translateY({d}px)' },
    visible: { opacity: '1', transform: 'translateY(0)' },
  },
  'fade-down': {
    hidden:  { opacity: '0', transform: 'translateY(-{d}px)' },
    visible: { opacity: '1', transform: 'translateY(0)' },
  },
  'fade-left': {
    hidden:  { opacity: '0', transform: 'translateX({d}px)' },
    visible: { opacity: '1', transform: 'translateX(0)' },
  },
  'fade-right': {
    hidden:  { opacity: '0', transform: 'translateX(-{d}px)' },
    visible: { opacity: '1', transform: 'translateX(0)' },
  },
  'zoom-in': {
    hidden:  { opacity: '0', transform: 'scale({s})' },
    visible: { opacity: '1', transform: 'scale(1)' },
  },
  'zoom-out': {
    hidden:  { opacity: '0', transform: 'scale({s2})' },
    visible: { opacity: '1', transform: 'scale(1)' },
  },
  'flip-x': {
    hidden:  { opacity: '0', transform: 'perspective(600px) rotateX(45deg)' },
    visible: { opacity: '1', transform: 'perspective(600px) rotateX(0deg)' },
  },
  'flip-y': {
    hidden:  { opacity: '0', transform: 'perspective(600px) rotateY(45deg)' },
    visible: { opacity: '1', transform: 'perspective(600px) rotateY(0deg)' },
  },
  'blur-in': {
    hidden:  { opacity: '0', filter: 'blur(12px)' },
    visible: { opacity: '1', filter: 'blur(0px)' },
  },
  'slide-up': {
    hidden:  { transform: 'translateY(100%)', overflow: 'hidden' },
    visible: { transform: 'translateY(0)' },
  },
} as const;

// ─── Core logic ───────────────────────────────────────────────────────────────

function resolveStyles(
  template: Record<string, string>,
  opts: RevealOptions
): Record<string, string> {
  const d = opts.distance ?? 40;
  const s = opts.scale ?? 0.85;
  const s2 = 1 / s;
  return Object.fromEntries(
    Object.entries(template).map(([k, v]) => [
      k,
      v.replace('{d}', String(d))
       .replace('{s}', String(s))
       .replace('{s2}', String(s2.toFixed(3))),
    ])
  );
}

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  Object.assign(el.style, styles);
}

function computeTransition(opts: RevealOptions): string {
  const dur = opts.duration ?? 600;
  const easing = opts.easing ?? 'cubic-bezier(0.16, 1, 0.3, 1)';
  return `all ${dur}ms ${easing} ${opts.delay ?? 0}ms`;
}

export function initReveal(
  el: HTMLElement,
  opts: RevealOptions = {},
  core?: LACore
): void {
  const reducedMotion = core?.reducedMotion ?? false;
  const effect = EFFECTS[opts.effect ?? 'fade-up'];

  if (reducedMotion) {
    // Skip animations, apply visible state immediately
    applyStyles(el, resolveStyles(effect.visible as Record<string, string>, opts));
    return;
  }

  const hidden = resolveStyles(effect.hidden as Record<string, string>, opts);
  const visible = resolveStyles(effect.visible as Record<string, string>, opts);

  // Set initial hidden state
  applyStyles(el, hidden);
  el.style.transition = computeTransition(opts);

  const reveal = (): void => {
    // Force reflow to ensure transition fires
    void el.offsetHeight;
    applyStyles(el, visible);
    el.setAttribute('data-la-revealed', '');
  };

  const hide = (): void => {
    el.removeAttribute('data-la-revealed');
    applyStyles(el, hidden);
  };

  const observerOpts = {
    rootMargin: core?.config.rootMargin ?? '0px 0px -10% 0px',
    threshold: core?.config.threshold ?? 0.1,
  };

  if (core) {
    core.observer.watch(el, (entry) => {
      if (entry.isIntersecting) {
        reveal();
        if (opts.once ?? true) core.observer.unwatch(el);
      } else if (!(opts.once ?? true)) {
        hide();
      }
    }, observerOpts);
  } else {
    // Standalone usage without core
    const obs = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          reveal();
          if (opts.once ?? true) obs.unobserve(el);
        } else if (!(opts.once ?? true)) {
          hide();
        }
      }
    }, observerOpts);
    obs.observe(el);
  }
}

/** Batch-init multiple elements with automatic stagger */
export function initRevealAll(
  els: NodeListOf<Element> | Element[],
  opts: RevealOptions = {},
  core?: LACore
): void {
  const stagger = opts.stagger ?? 0;
  Array.from(els).forEach((el, i) => {
    initReveal(el as HTMLElement, {
      ...opts,
      delay: (opts.delay ?? 0) + i * stagger,
    }, core);
  });
}

// ─── Module definition (for core.use()) ──────────────────────────────────────

export const ScrollRevealModule: ModuleDefinition = {
  name: 'scroll-reveal',
  selector: '[data-la="reveal"], [data-la~="reveal"]',
  init(el: Element, options: Record<string, unknown>) {
    initReveal(el as HTMLElement, options as RevealOptions);
  },
};

export default ScrollRevealModule;
