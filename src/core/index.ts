/**
 * LombokAnimate — Core Engine
 * @version 0.1.0
 * @license Apache-2.0
 * @see https://github.com/codinglombok/LombokAnimate
 *
 * Responsibilities:
 *   - Unified RAF scheduler (batches all modules into one rAF loop)
 *   - Easing function registry
 *   - IntersectionObserver pool (shared, not one per element)
 *   - Plugin/module registration bus
 *   - prefers-reduced-motion gate
 *   - Global config & per-element state store
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type EasingFn = (t: number) => number;

export interface AnimationTask {
  id: string;
  fn: (timestamp: number, delta: number) => boolean; // return false = remove
  priority?: number; // lower = runs first, default 50
}

export interface LAConfig {
  /** Root margin for scroll detection, default "0px 0px -10% 0px" */
  rootMargin?: string;
  /** Intersection threshold, default 0.1 */
  threshold?: number;
  /** Honor prefers-reduced-motion, default true */
  respectMotion?: boolean;
  /** Global duration multiplier, default 1 */
  durationScale?: number;
  /** Debug: log all lifecycle events */
  debug?: boolean;
}

export interface ModuleDefinition {
  name: string;
  selector?: string; // auto-query on init if provided
  init(el: Element, options: Record<string, unknown>): void;
  destroy?(el: Element): void;
}

export interface PluginDefinition {
  name: string;
  install(core: LACore): void;
}

// ─── Easing Library (built-in, tree-shakeable via re-export) ─────────────────

// eslint-disable-next-line @typescript-eslint/consistent-type-assertions
export const Easing = {
  linear:        (t: number) => t,
  easeIn:        (t: number) => t * t * t,
  easeOut:       (t: number) => 1 - Math.pow(1 - t, 3),
  easeInOut:     (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  easeInQuad:    (t: number) => t * t,
  easeOutQuad:   (t: number) => t * (2 - t),
  easeInOutQuad: (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  easeInBack:    (t: number) => { const c = 1.70158; return t * t * ((c + 1) * t - c); },
  easeOutBack:   (t: number) => { const c = 1.70158; return 1 + (--t) * t * ((c + 1) * t + c); },
  easeOutElastic:(t: number) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  easeOutBounce: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
  spring:        (t: number) => 1 - Math.cos(t * Math.PI * 4) * Math.pow(1 - t, 2.5),
  /** Parse cubic-bezier → numeric easing fn */
  fromCubicBezier(x1: number, y1: number, x2: number, y2: number): EasingFn {
    function bezier(t: number, p1: number, p2: number): number {
      return 3 * t * (1 - t) ** 2 * p1 + 3 * t * t * (1 - t) * p2 + t ** 3;
    }
    return (x: number): number => {
      let t = x;
      for (let i = 0; i < 8; i++) {
        const xCur = bezier(t, x1, x2) - x;
        const dx = 3 * (1 - t) ** 2 * x1 + 6 * t * (1 - t) * (x2 - x1) + 3 * t * t * (1 - x2);
        if (Math.abs(dx) < 1e-6) break;
        t -= xCur / dx;
      }
      return bezier(t, y1, y2);
    };
  },
};

// ─── RAF Scheduler ───────────────────────────────────────────────────────────

class Scheduler {
  private tasks = new Map<string, AnimationTask>();
  private rafId: number | null = null;
  private lastTime = 0;

  add(task: AnimationTask): void {
    this.tasks.set(task.id, task);
    if (!this.rafId) this.tick();
  }

  remove(id: string): void {
    this.tasks.delete(id);
    if (this.tasks.size === 0 && this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (timestamp = 0): void => {
    const delta = Math.min(timestamp - this.lastTime, 100); // cap delta to 100ms
    this.lastTime = timestamp;

    // Sort by priority once per frame
    const sorted = [...this.tasks.values()].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));

    for (const task of sorted) {
      const keep = task.fn(timestamp, delta);
      if (!keep) this.tasks.delete(task.id);
    }

    if (this.tasks.size > 0) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.rafId = null;
    }
  };
}

// ─── Observer Pool (shared IntersectionObserver) ─────────────────────────────

type ObserverCallback = (entry: IntersectionObserverEntry) => void;

class ObserverPool {
  private observers = new Map<string, IntersectionObserver>();
  private callbacks = new Map<Element, ObserverCallback>();

  watch(
    el: Element,
    cb: ObserverCallback,
    options: IntersectionObserverInit = {}
  ): void {
    const key = `${options.rootMargin ?? '0px'}:${options.threshold ?? 0.1}`;
    if (!this.observers.has(key)) {
      this.observers.set(
        key,
        new IntersectionObserver((entries) => {
          for (const entry of entries) {
            this.callbacks.get(entry.target)?.(entry);
          }
        }, options)
      );
    }
    this.callbacks.set(el, cb);
    this.observers.get(key)!.observe(el);
  }

  unwatch(el: Element): void {
    this.callbacks.delete(el);
    for (const obs of this.observers.values()) {
      obs.unobserve(el);
    }
  }

  destroy(): void {
    for (const obs of this.observers.values()) obs.disconnect();
    this.observers.clear();
    this.callbacks.clear();
  }
}

// ─── Core Class ──────────────────────────────────────────────────────────────

export class LACore {
  readonly scheduler = new Scheduler();
  readonly observer = new ObserverPool();
  readonly config: Required<LAConfig>;
  readonly reducedMotion: boolean;

  private modules = new Map<string, ModuleDefinition>();
  private plugins = new Map<string, PluginDefinition>();
  private elementStore = new WeakMap<Element, Map<string, unknown>>();
  private initialized = false;

  constructor(config: LAConfig = {}) {
    this.config = {
      rootMargin: config.rootMargin ?? '0px 0px -10% 0px',
      threshold: config.threshold ?? 0.1,
      respectMotion: config.respectMotion ?? true,
      durationScale: config.durationScale ?? 1,
      debug: config.debug ?? false,
    };
    this.reducedMotion =
      this.config.respectMotion &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Register an animation module */
  use(module: ModuleDefinition | PluginDefinition): this {
    if ('selector' in module) {
      this.modules.set((module as ModuleDefinition).name, module as ModuleDefinition);
    } else {
      const plugin = module as PluginDefinition;
      this.plugins.set(plugin.name, plugin);
      plugin.install(this);
    }
    return this;
  }

  /** Initialize all registered modules, scan DOM */
  init(): this {
    if (this.initialized) return this;
    this.initialized = true;

    for (const mod of this.modules.values()) {
      if (mod.selector) {
        const els = document.querySelectorAll(mod.selector);
        for (const el of els) {
          this.initElement(el, mod);
        }
      }
    }

    if (this.config.debug) {
      console.log(`[LombokAnimate] init: ${this.modules.size} modules, ${document.querySelectorAll('[data-la]').length} elements`);
    }

    return this;
  }

  /** Animate a single element imperatively */
  animate(
    el: Element | string,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions & { easing?: string | EasingFn } = {}
  ): Animation | null {
    const target = typeof el === 'string' ? document.querySelector(el) : el;
    if (!target) return null;

    if (this.reducedMotion) {
      // Apply final state immediately
      const last = keyframes[keyframes.length - 1];
      Object.assign((target as HTMLElement).style, last);
      return null;
    }

    const duration = ((options.duration as number) ?? 400) * this.config.durationScale;
    return target.animate(keyframes, { ...options, duration });
  }

  /** Store arbitrary data per element (WeakMap-based, no memory leaks) */
  setData(el: Element, key: string, value: unknown): void {
    if (!this.elementStore.has(el)) this.elementStore.set(el, new Map());
    this.elementStore.get(el)!.set(key, value);
  }

  getData<T>(el: Element, key: string): T | undefined {
    return this.elementStore.get(el)?.get(key) as T | undefined;
  }

  /** Parse data-la-* attributes into options object */
  parseOptions(el: Element, prefix = 'la'): Record<string, unknown> {
    const opts: Record<string, unknown> = {};
    for (const attr of el.attributes) {
      if (attr.name.startsWith(`data-${prefix}-`)) {
        const key = attr.name
          .slice(`data-${prefix}-`.length)
          .replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        // Auto-parse numbers and booleans
        const val = attr.value;
        if (val === 'true') opts[key] = true;
        else if (val === 'false') opts[key] = false;
        else if (!isNaN(Number(val)) && val !== '') opts[key] = Number(val);
        else opts[key] = val;
      }
    }
    return opts;
  }

  /** Destroy everything */
  destroy(): void {
    this.observer.destroy();
    this.initialized = false;
    if (this.config.debug) console.log('[LombokAnimate] destroyed');
  }

  private initElement(el: Element, mod: ModuleDefinition): void {
    const opts = this.parseOptions(el);
    try {
      mod.init(el, opts);
    } catch (e) {
      if (this.config.debug) console.warn(`[LombokAnimate] ${mod.name} init failed on`, el, e);
    }
  }
}

// ─── Singleton factory ────────────────────────────────────────────────────────

let _instance: LACore | null = null;

export function createLA(config?: LAConfig): LACore {
  _instance = new LACore(config);
  return _instance;
}

export function getLA(): LACore {
  if (!_instance) _instance = new LACore();
  return _instance;
}
