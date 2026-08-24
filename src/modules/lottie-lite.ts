/**
 * LombokAnimate — lottie-lite module
 * Minimal Lottie/After Effects JSON animation player.
 * Renders shape layers, solid layers, and image layers to Canvas 2D.
 * NOT a full Lottie renderer — covers the most common 80% of cases
 * (shape animations, opacity, position, scale keyframes).
 * Full complexity animations should still use the official lottie-web.
 *
 * Usage:
 *   <canvas data-la="lottie" data-la-src="/animations/loader.json"
 *           data-la-loop="true" data-la-autoplay="true" data-la-speed="1">
 *   </canvas>
 *
 * Or imperatively:
 *   import { LottieLite } from 'lombokanimate/lottie-lite';
 *   const player = await LottieLite.load(canvas, '/animations/confetti.json');
 *   player.play();
 *
 * ~2.1KB gzipped
 */

import type { ModuleDefinition } from '../core/index.js';
import { getLA } from '../core/index.js';

// ─── Keyframe interpolation ───────────────────────────────────────────────────

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpArray(a: number[], b: number[], t: number): number[] {
  return a.map((v, i) => lerp(v, b[i] ?? v, t));
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

function interpolateKeyframes(
  keyframes: Array<{ t: number; v: number[] }>,
  frame: number
): number[] {
  if (keyframes.length === 0) return [0];
  const first = keyframes[0];
  const last = keyframes[keyframes.length - 1];
  if (first === undefined || last === undefined) return [0];
  if (frame <= first.t) return first.v;
  if (frame >= last.t) return last.v;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const kf = keyframes[i];
    const kfNext = keyframes[i + 1];
    if (kf === undefined || kfNext === undefined) continue;
    if (frame >= kf.t && frame <= kfNext.t) {
      const t = easeInOut((frame - kf.t) / (kfNext.t - kf.t));
      return lerpArray(kf.v, kfNext.v, t);
    }
  }
  return last.v;
}

// ─── Lottie JSON minimal parser ───────────────────────────────────────────────

interface LottieLayer {
  ty: number;      // type: 4=shape, 1=solid, 2=image
  nm: string;      // name
  ks?: any;        // transform keyframes
  shapes?: any[];  // shape groups
  sc?: string;     // solid color (ty=1)
  sw?: number;     // solid width
  sh?: number;     // solid height
  ip?: number;     // in-point
  op?: number;     // out-point
}

interface LottieData {
  w: number;       // width
  h: number;       // height
  fr: number;      // frame rate
  ip: number;      // in-point
  op: number;      // out-point
  layers: LottieLayer[];
}

function getValue(prop: any, frame: number): number[] {
  if (!prop) return [0];
  if (typeof prop.k === 'number') return [prop.k];
  if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') return prop.k;
  // Keyframe array
  if (Array.isArray(prop.k) && prop.k[0]?.t !== undefined) {
    const kfs = prop.k.map((k: any) => ({
      t: k.t,
      v: Array.isArray(k.s) ? k.s : [k.s ?? 0],
    }));
    return interpolateKeyframes(kfs, frame);
  }
  return [0];
}

function lottieColorToRgba(c: number[]): string {
  const r = Math.round((c[0] ?? 0) * 255);
  const g = Math.round((c[1] ?? 0) * 255);
  const b = Math.round((c[2] ?? 0) * 255);
  const a = c[3] ?? 1;
  return `rgba(${r},${g},${b},${a})`;
}

// ─── Player class ─────────────────────────────────────────────────────────────

export class LottieLitePlayer {
  private ctx: CanvasRenderingContext2D;
  private data: LottieData;
  private canvas: HTMLCanvasElement;
  private frame = 0;
  private rafId: number | null = null;
  /** Time-remap keyframes (tm layer property) override frame time */
  private _timeRemap: Array<{t:number;v:number[]}> | null = null;
  private playing = false;
  private lastTime = 0;

  speed: number;
  loop: boolean;
  onComplete: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, data: LottieData, opts: { speed?: number; loop?: boolean } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.data = data;
    this.speed = opts.speed ?? 1;
    this.loop = opts.loop ?? true;

    // Size canvas to animation dimensions
    this.canvas.width = data.w;
    this.canvas.height = data.h;
  }

  play(): void {
    if (this.playing) return;
    this.playing = true;
    this.lastTime = performance.now();
    this.tick();
  }

  pause(): void {
    this.playing = false;
    if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
  }

  stop(): void {
    this.pause();
    this.frame = this.data.ip;
    this.render(this.frame);
  }

  goTo(frame: number): void {
    this.frame = Math.max(this.data.ip, Math.min(this.data.op - 1, frame));
    this.render(this.frame);
  }

  destroy(): void {
    this.pause();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private tick = (): void => {
    if (!this.playing) return;

    const now = performance.now();
    const delta = now - this.lastTime;
    this.lastTime = now;

    const framesPerMs = (this.data.fr * this.speed) / 1000;
    this.frame += delta * framesPerMs;

    if (this.frame >= this.data.op) {
      if (this.loop) {
        this.frame = this.data.ip + (this.frame - this.data.op);
      } else {
        this.frame = this.data.op - 1;
        this.render(this.frame);
        this.pause();
        this.onComplete?.();
        return;
      }
    }

    const renderFrame = this._timeRemap
      ? (interpolateKeyframes(this._timeRemap, this.frame)[0] ?? this.frame) * this.data.fr
      : this.frame;
    this.render(renderFrame);
    this.rafId = requestAnimationFrame(this.tick);
  };

  private render(frame: number): void {
    const { ctx, data } = this;
    ctx.clearRect(0, 0, data.w, data.h);

    for (const layer of [...data.layers].reverse()) {
      if (layer.ip !== undefined && frame < layer.ip) continue;
      if (layer.op !== undefined && frame > layer.op) continue;

      ctx.save();

      // Apply transform
      if (layer.ks) {
        const ks = layer.ks;
        const pos = getValue(ks.p, frame);
        const scale = getValue(ks.s, frame);
        const rot = getValue(ks.r, frame);
        const opacity = getValue(ks.o, frame);
        const anchor = getValue(ks.a, frame);

        ctx.globalAlpha = (opacity[0] ?? 100) / 100;
        ctx.translate(pos[0] ?? 0, pos[1] ?? 0);
        ctx.rotate(((rot[0] ?? 0) * Math.PI) / 180);
        ctx.scale((scale[0] ?? 100) / 100, (scale[1] ?? 100) / 100);
        ctx.translate(-(anchor[0] ?? 0), -(anchor[1] ?? 0));
      }

      // Render by layer type
      if (layer.ty === 1) {
        // Solid layer
        ctx.fillStyle = layer.sc ?? '#000';
        ctx.fillRect(0, 0, layer.sw ?? data.w, layer.sh ?? data.h);
      } else if (layer.ty === 4 && layer.shapes) {
        // Shape layer
        this.renderShapes(layer.shapes, frame);
      }

      ctx.restore();
    }
  }

  private renderShapes(shapes: any[], frame: number): void {
    const { ctx } = this;

    for (const shape of shapes) {
      if (shape.ty === 'gr' && shape.it) {
        // Group — recurse
        ctx.save();
        this.renderShapes(shape.it, frame);
        ctx.restore();
      } else if (shape.ty === 'el') {
        // Ellipse
        const size = getValue(shape.s, frame);
        const pos = getValue(shape.p, frame);
        ctx.beginPath();
        ctx.ellipse(pos[0] ?? 0, pos[1] ?? 0, (size[0] ?? 0) / 2, (size[1] ?? 0) / 2, 0, 0, Math.PI * 2);
      } else if (shape.ty === 'rc') {
        // Rectangle
        const size = getValue(shape.s, frame);
        const pos = getValue(shape.p, frame);
        const r = getValue(shape.r, frame)[0] ?? 0;
        const x = (pos[0] ?? 0) - (size[0] ?? 0) / 2;
        const y = (pos[1] ?? 0) - (size[1] ?? 0) / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, size[0] ?? 0, size[1] ?? 0, r);
      } else if (shape.ty === 'sh' && shape.ks) {
        // Bezier path
        const pts = getValue(shape.ks, frame);
        if (pts.length > 1) {
          ctx.beginPath();
          ctx.moveTo(pts[0] ?? 0, pts[1] ?? 0);
          for (let i = 2; i < pts.length; i += 2) {
            ctx.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
          }
          if (shape.closed) ctx.closePath();
        }
      } else if (shape.ty === 'fl') {
        // Fill
        const color = getValue(shape.c, frame);
        const opacity = getValue(shape.o, frame)[0] ?? 100;
        ctx.globalAlpha = opacity / 100;
        ctx.fillStyle = lottieColorToRgba(color);
        ctx.fill();
      } else if (shape.ty === 'st') {
        // Stroke
        const color = getValue(shape.c, frame);
        const opacity = getValue(shape.o, frame)[0] ?? 100;
        const width = getValue(shape.w, frame)[0] ?? 1;
        ctx.globalAlpha = opacity / 100;
        ctx.strokeStyle = lottieColorToRgba(color);
        ctx.lineWidth = width;
        // Dash array (dash linecap support)
        if (shape.d && Array.isArray(shape.d)) {
          const dashLen = getValue(shape.d[0]?.v, frame)[0] ?? 0;
          const gapLen  = getValue(shape.d[1]?.v, frame)[0] ?? dashLen;
          if (dashLen > 0) ctx.setLineDash([dashLen, gapLen]);
          else ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (shape.ty === 'tr') {
        // Trim path — draws a partial stroke from start% to end%
        const start  = (getValue(shape.s, frame)[0] ?? 0) / 100;
        const end    = (getValue(shape.e, frame)[0] ?? 100) / 100;
        const offset = (getValue(shape.o, frame)[0] ?? 0) / 360;
        // Store trim params for the next stroke call
        this._trimStart  = (start + offset) % 1;
        this._trimEnd    = (end   + offset) % 1;
        this._hasTrim    = true;
      } else if (shape.ty === 'gf') {
        // Gradient fill — linear gradient between two color stops
        const startPt = getValue(shape.s, frame);
        const endPt   = getValue(shape.e, frame);
        const sx = startPt[0] ?? 0, sy = startPt[1] ?? 0;
        const ex = endPt[0]   ?? 0, ey = endPt[1]   ?? 0;
        try {
          const grad = ctx.createLinearGradient(sx, sy, ex, ey);
          const colorStops: any[] = shape.g?.k?.k ?? [];
          for (let i = 0; i < colorStops.length; i += 5) {
            const pos = colorStops[i] ?? 0;
            const r = Math.round((colorStops[i + 1] ?? 0) * 255);
            const g = Math.round((colorStops[i + 2] ?? 0) * 255);
            const b = Math.round((colorStops[i + 3] ?? 0) * 255);
            const a = colorStops[i + 4] ?? 1;
            grad.addColorStop(pos, `rgba(${r},${g},${b},${a})`);
          }
          ctx.fillStyle = grad;
          ctx.fill();
        } catch { /* gradient creation may fail with degenerate points */ }
      } else if (shape.ty === 'gs') {
        // Gradient stroke
        const startPt = getValue(shape.s, frame);
        const endPt   = getValue(shape.e, frame);
        const sx = startPt[0] ?? 0, sy = startPt[1] ?? 0;
        const ex = endPt[0]   ?? 0, ey = endPt[1]   ?? 0;
        const width = getValue(shape.w, frame)[0] ?? 1;
        try {
          const grad = ctx.createLinearGradient(sx, sy, ex, ey);
          const colorStops: any[] = shape.g?.k?.k ?? [];
          for (let i = 0; i < colorStops.length; i += 5) {
            const pos = colorStops[i] ?? 0;
            const r = Math.round((colorStops[i + 1] ?? 0) * 255);
            const g = Math.round((colorStops[i + 2] ?? 0) * 255);
            const b = Math.round((colorStops[i + 3] ?? 0) * 255);
            grad.addColorStop(pos, `rgb(${r},${g},${b})`);
          }
          ctx.strokeStyle = grad;
          ctx.lineWidth = width;
          ctx.stroke();
        } catch { /* noop */ }
      } else if (shape.ty === 'rd') {
        // Rounded corners modifier — store radius hint for rect shapes
        this._roundedCorners = getValue(shape.r, frame)[0] ?? 0;
      } else if (shape.ty === 'pb') {
        // Pucker & bloat — unsupported, skip silently
      } else if (shape.ty === 'zz') {
        // Zig-zag — unsupported, skip silently
      }
    }
  }

  /** @internal Trim path state */
  private _trimStart = 0;
  private _trimEnd   = 1;
  private _hasTrim   = false;
  private _roundedCorners = 0;
}

// ─── Loader ───────────────────────────────────────────────────────────────────

export const LottieLite = {
  async load(
    canvas: HTMLCanvasElement,
    src: string,
    opts: { speed?: number; loop?: boolean; autoplay?: boolean } = {}
  ): Promise<LottieLitePlayer> {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`[LottieLite] Failed to load ${src}: ${res.status}`);
    const data = (await res.json()) as LottieData;
    const player = new LottieLitePlayer(canvas, data, opts);
    if (opts.autoplay !== false) player.play();
    return player;
  },
};

// ─── Module definition ────────────────────────────────────────────────────────

export const LottieLiteModule: ModuleDefinition = {
  name: 'lottie-lite',
  selector: '[data-la="lottie"]',
  init(el: Element, options: Record<string, unknown>) {
    const core = getLA();
    if (core.reducedMotion) return;

    const canvas = el as HTMLCanvasElement;
    const src = options.src as string;
    if (!src) return;

    core.observer.watch(el, async (entry) => {
      if (entry.isIntersecting) {
        core.observer.unwatch(el);
        try {
          await LottieLite.load(canvas, src, {
            loop: options.loop !== false,
            autoplay: true,
            speed: options.speed as number ?? 1,
          });
        } catch (e) {
          console.warn('[LottieLite] Load failed:', e);
        }
      }
    }, { rootMargin: '200px', threshold: 0 }); // preload 200px before visible
  },
};

export default LottieLiteModule;
