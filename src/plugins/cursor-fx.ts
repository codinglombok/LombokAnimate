/**
 * LombokAnimate — cursor-fx plugin
 * Custom cursors, magnetic effect, trail, and blend modes.
 * Fully GPU composited. Respects prefers-reduced-motion.
 *
 * Usage:
 *   import { CursorFx } from 'lombokanimate/cursor-fx';
 *   CursorFx.init({ shape: 'circle', size: 20, blend: 'difference' });
 *
 *   // Magnetic element:
 *   <button data-la-magnet="0.4">Hover me</button>
 *
 * ~1.0KB gzipped
 */

import type { LACore } from '../core/index.js';

export interface CursorFxOptions {
  shape?: 'circle' | 'dot' | 'ring' | 'cross' | 'custom';
  size?: number;            // default 20
  color?: string;           // CSS color
  blend?: CSSMixBlendMode;  // mix-blend-mode
  lag?: number;             // lerp factor 0-1, default 0.15 (higher=faster)
  hideNative?: boolean;     // hide system cursor, default true
  trail?: number;           // trail ghost count, default 0
  trailOpacity?: number;    // default 0.4
  html?: string;            // custom HTML for shape='custom'
}

type CSSMixBlendMode =
  | 'normal' | 'multiply' | 'screen' | 'overlay' | 'difference'
  | 'exclusion' | 'hue' | 'saturation' | 'color' | 'luminosity';

let cursorEl: HTMLElement | null = null;
let trailEls: HTMLElement[] = [];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function initCursorFx(opts: CursorFxOptions = {}, core?: LACore): () => void {
  const reducedMotion = core?.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return () => {};

  const size = opts.size ?? 20;
  const lag = opts.lag ?? 0.15;
  const color = opts.color ?? 'currentColor';

  // Create cursor element
  cursorEl = document.createElement('div');
  cursorEl.id = 'la-cursor';
  cursorEl.style.cssText = `
    position: fixed;
    top: 0; left: 0;
    width: ${size}px; height: ${size}px;
    pointer-events: none;
    z-index: 99999;
    will-change: transform;
    transition: width 0.2s, height 0.2s, opacity 0.2s;
    mix-blend-mode: ${opts.blend ?? 'normal'};
  `;

  if (opts.shape === 'ring') {
    cursorEl.style.cssText += `
      border: 2px solid ${color};
      border-radius: 50%;
    `;
  } else if (opts.shape === 'cross') {
    cursorEl.style.cssText += `
      background: ${color};
      clip-path: polygon(45% 0,55% 0,55% 45%,100% 45%,100% 55%,55% 55%,55% 100%,45% 100%,45% 55%,0 55%,0 45%,45% 45%);
    `;
  } else if (opts.shape === 'custom' && opts.html) {
    // Use a sanitized template: opts.html is treated as plain text label,
    // full custom HTML requires user to manipulate the element via the returned destroy fn.
    // For CSP safety we set textContent. If raw HTML is truly needed, user appends after init.
    const span = document.createElement('span');
    span.textContent = opts.html;
    cursorEl.appendChild(span);
  } else {
    // Default circle / dot
    cursorEl.style.cssText += `
      background: ${color};
      border-radius: 50%;
    `;
  }

  document.body.appendChild(cursorEl);

  // Trail ghosts
  if (opts.trail) {
    trailEls = Array.from({ length: opts.trail }, (_, i) => {
      const ghost = cursorEl!.cloneNode(true) as HTMLElement;
      ghost.id = `la-cursor-trail-${i}`;
      const scale = 1 - (i + 1) * (0.15 / opts.trail!);
      ghost.style.opacity = String((opts.trailOpacity ?? 0.4) * (1 - i / opts.trail!));
      ghost.style.transform = `scale(${scale})`;
      document.body.appendChild(ghost);
      return ghost;
    });
  }

  if (opts.hideNative !== false) {
    document.documentElement.style.cursor = 'none';
  }

  let mx = -100, my = -100;
  let cx = -100, cy = -100;
  const trailPositions: { x: number; y: number }[] = trailEls.map(() => ({ x: -100, y: -100 }));

  const onMove = (e: MouseEvent): void => {
    mx = e.clientX;
    my = e.clientY;
  };

  const onLeave = (): void => {
    if (cursorEl) cursorEl.style.opacity = '0';
  };

  const onEnter = (): void => {
    if (cursorEl) cursorEl.style.opacity = '1';
  };

  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseleave', onLeave);
  document.addEventListener('mouseenter', onEnter);

  let rafId: number;

  function tick(): void {
    cx = lerp(cx, mx, lag);
    cy = lerp(cy, my, lag);

    if (cursorEl) {
      cursorEl.style.transform = `translate(${cx - size / 2}px, ${cy - size / 2}px)`;
    }

    // Trail positions with cascading lag
    if (trailEls.length > 0) {
      let px = cx, py = cy;
      for (let i = 0; i < trailEls.length; i++) {
        const pos = trailPositions[i];
        const trailEl = trailEls[i];
        if (!pos || !trailEl) continue;
        pos.x = lerp(pos.x, px, lag * 0.8);
        pos.y = lerp(pos.y, py, lag * 0.8);
        trailEl.style.transform = `translate(${pos.x - size / 2}px, ${pos.y - size / 2}px)`;
        px = pos.x;
        py = pos.y;
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  tick();

  // Magnetic elements
  function applyMagnets(): void {
    document.querySelectorAll('[data-la-magnet]').forEach((el) => {
      const strength = parseFloat((el as HTMLElement).dataset.laMagnet ?? '0.4');
      el.addEventListener('mousemove', (ev: Event) => {
        const e = ev as MouseEvent;
        const rect = (el as HTMLElement).getBoundingClientRect();
        const relX = e.clientX - rect.left - rect.width / 2;
        const relY = e.clientY - rect.top - rect.height / 2;
        (el as HTMLElement).style.transform = `translate(${relX * strength}px, ${relY * strength}px)`;
      });
      el.addEventListener('mouseleave', () => {
        (el as HTMLElement).style.transform = '';
        (el as HTMLElement).style.transition = 'transform 0.4s cubic-bezier(0.4,0,0.2,1)';
      });
    });
  }
  applyMagnets();

  // Destroy function
  return function destroy(): void {
    cancelAnimationFrame(rafId);
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseleave', onLeave);
    document.removeEventListener('mouseenter', onEnter);
    cursorEl?.remove();
    trailEls.forEach((t) => t.remove());
    document.documentElement.style.cursor = '';
  };
}

export const CursorFxPlugin = {
  name: 'cursor-fx',
  install(core: LACore): void {
    // Expose on core for config access
    (core as any).cursor = { init: (opts: CursorFxOptions) => initCursorFx(opts, core) };
  },
};

export default CursorFxPlugin;
