/**
 * LombokAnimate — Test suite
 * Covers: core, easing, scroll-reveal, counter, typewriter, sequence
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LACore, Easing, createLA } from '../src/core/index.js';
import { initReveal, initRevealAll } from '../src/modules/scroll-reveal.js';
import { initCounter } from '../src/modules/extras.js';
import { sequence } from '../src/modules/extras.js';

// ─── Mock IntersectionObserver ────────────────────────────────────────────────

const observerCallbacks = new Map<Element, (entry: IntersectionObserverEntry) => void>();

(globalThis as any).IntersectionObserver = class {
  callback: (entries: IntersectionObserverEntry[]) => void;
  options: IntersectionObserverInit;
  constructor(cb: any, opts: any = {}) {
    this.callback = cb;
    this.options = opts;
  }
  observe(el: Element) {
    observerCallbacks.set(el, (entry: IntersectionObserverEntry) => this.callback([entry]));
  }
  unobserve(el: Element) { observerCallbacks.delete(el); }
  disconnect() { observerCallbacks.clear(); }
};

function triggerIntersection(el: Element, isIntersecting = true): void {
  const cb = observerCallbacks.get(el);
  if (cb) cb({ target: el, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 } as any);
}

// ─── Mock requestAnimationFrame ───────────────────────────────────────────────

let rafCallbacks: FrameRequestCallback[] = [];
(globalThis as any).requestAnimationFrame = (cb: FrameRequestCallback) => {
  rafCallbacks.push(cb);
  return rafCallbacks.length;
};
(globalThis as any).cancelAnimationFrame = () => {};
(globalThis as any).matchMedia = () => ({ matches: false });

function flushRAF(timestamp = 16): void {
  const cbs = [...rafCallbacks];
  rafCallbacks = [];
  cbs.forEach((cb) => cb(timestamp));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function el(tag = 'div', attrs: Record<string, string> = {}): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  document.body.appendChild(e);
  return e;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('LACore — initialization', () => {
  let core: LACore;

  beforeEach(() => { core = createLA(); });
  afterEach(() => { core.destroy(); document.body.innerHTML = ''; observerCallbacks.clear(); });

  it('creates with default config', () => {
    expect(core.config.rootMargin).toBe('0px 0px -10% 0px');
    expect(core.config.threshold).toBe(0.1);
    expect(core.config.respectMotion).toBe(true);
    expect(core.config.durationScale).toBe(1);
  });

  it('accepts custom config', () => {
    const c = createLA({ rootMargin: '0px', durationScale: 0.5 });
    expect(c.config.rootMargin).toBe('0px');
    expect(c.config.durationScale).toBe(0.5);
    c.destroy();
  });

  it('parseOptions converts data-la-* attributes', () => {
    const div = el('div', {
      'data-la-duration': '800',
      'data-la-once': 'true',
      'data-la-effect': 'fade-up',
    });
    const opts = core.parseOptions(div);
    expect(opts.duration).toBe(800);
    expect(opts.once).toBe(true);
    expect(opts.effect).toBe('fade-up');
  });

  it('setData / getData works per element', () => {
    const div = el();
    core.setData(div, 'progress', 0.5);
    expect(core.getData(div, 'progress')).toBe(0.5);
  });

  it('setData does not leak between elements', () => {
    const a = el(), b = el();
    core.setData(a, 'x', 1);
    core.setData(b, 'x', 2);
    expect(core.getData(a, 'x')).toBe(1);
    expect(core.getData(b, 'x')).toBe(2);
  });

  it('registers and inits a module', () => {
    const inited: Element[] = [];
    core.use({
      name: 'test-mod',
      selector: '[data-la="test"]',
      init(e) { inited.push(e); },
    });
    el('div', { 'data-la': 'test' });
    core.init();
    expect(inited.length).toBe(1);
  });

  it('does not double-init', () => {
    const inited: Element[] = [];
    core.use({ name: 'dbl', selector: '[data-la="dbl"]', init(e) { inited.push(e); } });
    el('div', { 'data-la': 'dbl' });
    core.init();
    core.init();
    expect(inited.length).toBe(1);
  });
});

describe('Easing functions', () => {
  it('linear returns t', () => {
    expect(Easing.linear(0)).toBe(0);
    expect(Easing.linear(0.5)).toBe(0.5);
    expect(Easing.linear(1)).toBe(1);
  });

  it('easeOut reaches 1 at t=1', () => {
    expect(Easing.easeOut(1)).toBeCloseTo(1, 5);
    expect(Easing.easeOut(0)).toBeCloseTo(0, 5);
  });

  it('easeInOut is symmetric', () => {
    const a = Easing.easeInOut(0.25);
    const b = 1 - Easing.easeInOut(0.75);
    expect(a).toBeCloseTo(b, 5);
  });

  it('easeOutBounce ends at 1', () => {
    expect(Easing.easeOutBounce(1)).toBeCloseTo(1, 3);
  });

  it('easeOutElastic ends at 1', () => {
    expect(Easing.easeOutElastic(1)).toBe(1);
    expect(Easing.easeOutElastic(0)).toBe(0);
  });

  it('spring ends at 1', () => {
    expect(Easing.spring(1)).toBeCloseTo(1, 1);
  });

  it('fromCubicBezier returns a function', () => {
    const ease = (Easing as any).fromCubicBezier(0.4, 0, 0.2, 1);
    expect(typeof ease).toBe('function');
    expect(ease(0)).toBeCloseTo(0, 2);
    expect(ease(1)).toBeCloseTo(1, 2);
  });
});

describe('ScrollReveal — initReveal', () => {
  afterEach(() => { document.body.innerHTML = ''; observerCallbacks.clear(); });

  it('sets hidden state immediately', () => {
    const div = el();
    initReveal(div, { effect: 'fade-up' });
    expect(div.style.opacity).toBe('0');
    expect(div.style.transform).toContain('translateY');
  });

  it('reveals on intersection', () => {
    const div = el();
    initReveal(div, { effect: 'fade' });
    triggerIntersection(div, true);
    expect(div.style.opacity).toBe('1');
  });

  it('re-hides when once=false and element leaves', () => {
    const div = el();
    initReveal(div, { effect: 'fade', once: false });
    triggerIntersection(div, true);
    expect(div.style.opacity).toBe('1');
    triggerIntersection(div, false);
    expect(div.style.opacity).toBe('0');
  });

  it('does not re-hide when once=true (default)', () => {
    const div = el();
    initReveal(div, { effect: 'fade', once: true });
    triggerIntersection(div, true);
    expect(div.style.opacity).toBe('1');
    // After reveal with once=true, observer is removed, so triggering leave doesn't matter
    triggerIntersection(div, false);
    expect(div.style.opacity).toBe('1');
  });

  it('applies custom distance', () => {
    const div = el();
    initReveal(div, { effect: 'fade-up', distance: 80 });
    expect(div.style.transform).toContain('80px');
  });

  it('applies stagger in initRevealAll', () => {
    const divs = [el(), el(), el()];
    initRevealAll(divs, { effect: 'fade', stagger: 100 });
    // Verify each div has increasing delay encoded in its CSS transition
    // transition format: "all 600ms ease 0ms" / "all 600ms ease 100ms"
    const transitions = divs.map((d) => d.style.transition);
    const getDelay = (t: string) => {
      const m = t.match(/\s(\d+)ms\s*$/);
      return m ? parseInt(m[1]) : 0;
    };
    expect(getDelay(transitions[0])).toBe(0);
    expect(getDelay(transitions[1])).toBe(100);
    expect(getDelay(transitions[2])).toBe(200);
  });

  it('respects reducedMotion — shows element immediately', () => {
    const div = el();
    const mockCore = { reducedMotion: true, config: { rootMargin: '0px', threshold: 0.1 } } as any;
    initReveal(div, { effect: 'fade-up' }, mockCore);
    expect(div.style.opacity).toBe('1');
    expect(div.style.transform).toBe('translateY(0)');
  });

  it('all built-in effects work without throwing', () => {
    const effects = ['fade', 'fade-up', 'fade-down', 'fade-left', 'fade-right',
                     'zoom-in', 'zoom-out', 'flip-x', 'flip-y', 'blur-in', 'slide-up'] as const;
    for (const effect of effects) {
      const div = el();
      expect(() => initReveal(div, { effect })).not.toThrow();
      triggerIntersection(div);
    }
  });
});

describe('Counter — initCounter', () => {
  beforeEach(() => { document.body.innerHTML = ''; observerCallbacks.clear(); rafCallbacks = []; });

  it('formats number with suffix', () => {
    const core = createLA();
    const span = el('span', { 'data-la': 'counter' });
    initCounter(span, { from: 0, to: 100, suffix: '+', duration: 100 });
    triggerIntersection(span, true);
    // Flush several RAF frames to simulate animation
    for (let i = 0; i < 10; i++) flushRAF(i * 20);
    const text = span.textContent ?? '';
    expect(text).toContain('+');
    core.destroy();
  });

  it('uses thousands separator', () => {
    const core = createLA();
    const span = el('span');
    initCounter(span, { from: 0, to: 1000, separator: ',', duration: 100 });
    triggerIntersection(span, true);
    // Flush RAF frames simulating elapsed time well beyond duration
    for (let i = 0; i < 10; i++) flushRAF(200 + i * 50);
    expect(span.textContent).toBe('1,000');
    core.destroy();
  });

  it('applies prefix', () => {
    const core = createLA();
    const span = el('span');
    initCounter(span, { from: 0, to: 50, prefix: '$', duration: 1 });
    triggerIntersection(span, true);
    flushRAF(9999);
    expect(span.textContent?.startsWith('$')).toBe(true);
    core.destroy();
  });
});

describe('Sequence', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('returns controller with play/pause/cancel', () => {
    const div = el();
    div.animate = vi.fn().mockReturnValue({ addEventListener: vi.fn() } as any);
    const ctrl = sequence([{ el: div, keyframes: [{ opacity: '0' }, { opacity: '1' }] }]);
    expect(typeof ctrl.play).toBe('function');
    expect(typeof ctrl.pause).toBe('function');
    expect(typeof ctrl.cancel).toBe('function');
    expect(typeof ctrl.reverse).toBe('function');
  });

  it('calls animate on each element', () => {
    const a = el(), b = el();
    a.animate = vi.fn().mockReturnValue({ addEventListener: vi.fn() } as any);
    b.animate = vi.fn().mockReturnValue({ addEventListener: vi.fn() } as any);
    sequence([
      { el: a, keyframes: [{ opacity: '0' }, { opacity: '1' }], duration: 300 },
      { el: b, keyframes: [{ opacity: '0' }, { opacity: '1' }], duration: 300 },
    ]);
    expect(a.animate).toHaveBeenCalledTimes(1);
    expect(b.animate).toHaveBeenCalledTimes(1);
  });

  it('handles string selectors', () => {
    const div = el();
    div.id = 'seq-test';
    div.animate = vi.fn().mockReturnValue({ addEventListener: vi.fn() } as any);
    sequence([{ el: '#seq-test', keyframes: [{ opacity: '0' }, { opacity: '1' }] }]);
    expect(div.animate).toHaveBeenCalled();
  });

  it('does not play when autoplay=false', () => {
    const div = el();
    div.animate = vi.fn().mockReturnValue({ addEventListener: vi.fn() } as any);
    sequence([{ el: div, keyframes: [{ opacity: '0' }, { opacity: '1' }] }], { autoplay: false });
    expect(div.animate).not.toHaveBeenCalled();
  });

  it('fires onComplete callback', () => {
    const div = el();
    let finishCb: (() => void) | undefined;
    div.animate = vi.fn().mockReturnValue({
      addEventListener: (ev: string, cb: () => void) => { if (ev === 'finish') finishCb = cb; }
    } as any);
    const onComplete = vi.fn();
    sequence([{ el: div, keyframes: [{ opacity: '0' }, { opacity: '1' }] }], { onComplete });
    finishCb?.();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
