/**
 * LombokAnimate — extras bundle
 * counter · typewriter · sequence
 * ~2.5KB gzipped combined
 */

import type { ModuleDefinition, EasingFn } from '../core/index.js';
import { Easing, getLA } from '../core/index.js';

// ═══════════════════════════════════════════════════════════════════════════════
// COUNTER — animated number increment
// Usage: <span data-la="counter" data-la-from="0" data-la-to="1250" data-la-suffix="+" data-la-duration="1800">
// ═══════════════════════════════════════════════════════════════════════════════

export interface CounterOptions {
  from?: number;
  to?: number;
  duration?: number;     // ms, default 1500
  easing?: string;       // easing key or 'custom'
  prefix?: string;       // text before number
  suffix?: string;       // text after number
  decimals?: number;     // decimal places, default 0
  separator?: string;    // thousands separator, default ','
  once?: boolean;        // animate once on enter, default true
}

function formatNumber(n: number, opts: CounterOptions): string {
  const decimals = opts.decimals ?? 0;
  const sep = opts.separator ?? '';
  const parts = n.toFixed(decimals).split('.');
  const intPart = parts[0] ?? '';
  parts[0] = sep ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : intPart;
  return `${opts.prefix ?? ''}${parts.join('.')}${opts.suffix ?? ''}`;
}

export function initCounter(el: HTMLElement, opts: CounterOptions = {}): void {
  const core = getLA();
  const from = opts.from ?? 0;
  const to = opts.to ?? Number(el.textContent) ?? 100;
  const duration = (opts.duration ?? 1500) * core.config.durationScale;
  const easingKey = opts.easing ?? 'easeOutQuad';
  const easeFn: EasingFn = (Easing as unknown as Record<string, EasingFn>)[easingKey] ?? Easing.easeOutQuad;

  function run(): void {
    if (core.reducedMotion) {
      el.textContent = formatNumber(to, opts);
      return;
    }

    let startTime: number | null = null;

    function step(ts: number): void {
      if (!startTime) startTime = ts;
      const elapsed = ts - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeFn(progress);
      const current = from + (to - from) * eased;
      el.textContent = formatNumber(current, opts);
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  // Trigger on intersection
  core.observer.watch(el, (entry) => {
    if (entry.isIntersecting) {
      run();
      if (opts.once !== false) core.observer.unwatch(el);
    }
  }, { rootMargin: core.config.rootMargin, threshold: 0.3 });
}

export const CounterModule: ModuleDefinition = {
  name: 'counter',
  selector: '[data-la="counter"]',
  init(el: Element, options: Record<string, unknown>) {
    initCounter(el as HTMLElement, options as CounterOptions);
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// TYPEWRITER — character-by-character text reveal
// Usage: <span data-la="typewriter" data-la-speed="50" data-la-cursor="|">Hello world</span>
// Multi-string cycling: data-la-strings='["Hello", "World", "!"]'
// ═══════════════════════════════════════════════════════════════════════════════

export interface TypewriterOptions {
  speed?: number;      // ms per character, default 50
  deleteSpeed?: number;// ms per delete, default 30
  pause?: number;      // ms between strings, default 1500
  loop?: boolean;      // default true
  cursor?: string;     // cursor char, default '|', '' to disable
  strings?: string[];  // array of strings to cycle. If absent, uses el.textContent
  startDelay?: number; // ms before starting, default 0
}

export function initTypewriter(el: HTMLElement, opts: TypewriterOptions = {}): void {
  const core = getLA();
  if (core.reducedMotion) return;

  const texts = opts.strings ?? [el.textContent?.trim() ?? ''];
  el.textContent = '';

  const cursor = opts.cursor !== undefined ? opts.cursor : '|';
  const speed = opts.speed ?? 50;
  const deleteSpeed = opts.deleteSpeed ?? 30;
  const pause = opts.pause ?? 1500;

  let textIdx = 0;
  let charIdx = 0;
  let deleting = false;

  function tick(): void {
    const current = texts[textIdx % texts.length] ?? '';

    if (!deleting) {
      el.textContent = current.slice(0, charIdx) + cursor;
      charIdx++;
      if (charIdx > current.length) {
        deleting = true;
        setTimeout(tick, pause);
        return;
      }
    } else {
      el.textContent = current.slice(0, charIdx) + cursor;
      charIdx--;
      if (charIdx < 0) {
        deleting = false;
        charIdx = 0;
        textIdx++;
        if (!opts.loop && textIdx >= texts.length) return;
      }
    }

    setTimeout(tick, deleting ? deleteSpeed : speed);
  }

  setTimeout(tick, opts.startDelay ?? 0);
}

export const TypewriterModule: ModuleDefinition = {
  name: 'typewriter',
  selector: '[data-la="typewriter"]',
  init(el: Element, options: Record<string, unknown>) {
    const opts = { ...options } as TypewriterOptions;
    // Parse strings array if passed as JSON string
    if (typeof opts.strings === 'string') {
      try { opts.strings = JSON.parse(opts.strings as string); } catch { /* noop */ }
    }
    initTypewriter(el as HTMLElement, opts);
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// SEQUENCE — timeline-based animation chaining
// Usage:
//   import { sequence } from 'lombokanimate/sequence';
//   sequence([
//     { el: '.hero', keyframes: [{opacity:0},{opacity:1}], duration: 400 },
//     { el: '.title', keyframes: [{transform:'translateY(20px)'},{transform:'translateY(0)'}], delay: 200 },
//   ]);
// ═══════════════════════════════════════════════════════════════════════════════

export interface SequenceStep {
  el: Element | string;
  keyframes: Keyframe[];
  duration?: number;
  delay?: number;       // relative to previous step's START (not end)
  easing?: string;
  fill?: FillMode;
  onComplete?: () => void;
}

export interface SequenceOptions {
  autoplay?: boolean;   // default true
  onComplete?: () => void;
}

export interface SequenceController {
  play(): void;
  pause(): void;
  reverse(): void;
  cancel(): void;
}

export function sequence(steps: SequenceStep[], opts: SequenceOptions = {}): SequenceController {
  const core = getLA();
  const animations: Animation[] = [];

  function play(): void {
    let cumulativeDelay = 0;

    for (const step of steps) {
      const target = typeof step.el === 'string' ? document.querySelector(step.el) : step.el;
      if (!target) continue;

      const delay = (step.delay ?? 0) + cumulativeDelay;
      const duration = (step.duration ?? 400) * core.config.durationScale;

      const anim = target.animate(step.keyframes, {
        duration,
        delay,
        easing: step.easing ?? 'ease',
        fill: step.fill ?? 'forwards',
      });

      anim.addEventListener('finish', () => step.onComplete?.());
      animations.push(anim);

      cumulativeDelay += delay;
    }

    animations[animations.length - 1]?.addEventListener('finish', () => opts.onComplete?.());
  }

  if (opts.autoplay !== false) play();

  return {
    play,
    pause: () => animations.forEach((a) => a.pause()),
    reverse: () => animations.forEach((a) => a.reverse()),
    cancel: () => animations.forEach((a) => a.cancel()),
  };
}

export const SequenceModule: ModuleDefinition = {
  name: 'sequence',
  selector: '[data-la="sequence"]',
  init(el: Element) {
    // Read child step definitions
    const steps = Array.from(el.querySelectorAll('[data-la-step]')).map((step, i) => ({
      el: step,
      keyframes: [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'translateY(0)' }],
      delay: i * 100,
      duration: 500,
    }));
    sequence(steps);
  },
};
