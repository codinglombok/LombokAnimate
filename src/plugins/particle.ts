/**
 * LombokAnimate — particle plugin
 * Lightweight Canvas 2D particle system. GPU-composited, self-contained.
 * Respects prefers-reduced-motion (reduces to static dots).
 *
 * Usage:
 *   <canvas data-la="particles"
 *           data-la-count="60"
 *           data-la-color="#3B82F6"
 *           data-la-connect="true"
 *           data-la-interact="true">
 *   </canvas>
 *
 * Or imperatively:
 *   import { initParticles } from 'lombokanimate/particle';
 *   initParticles(canvas, { count: 80, shape: 'circle', connect: true });
 *
 * ~1.6KB gzipped
 */

import type { LACore, ModuleDefinition } from '../core/index.js';

export interface ParticleOptions {
  count?: number;         // particle count, default 60
  color?: string;         // CSS color or 'auto' (uses --la-particle-color), default '#3B82F6'
  size?: number;          // max particle radius px, default 3
  speed?: number;         // max speed multiplier, default 1
  shape?: 'circle' | 'square' | 'triangle' | 'star';
  connect?: boolean;      // draw lines between nearby particles, default false
  connectDistance?: number; // px, default 120
  interact?: boolean;     // mouse repel/attract, default false
  interactMode?: 'repel' | 'attract';
  interactStrength?: number; // default 80 (px influence radius)
  opacity?: number;       // particle opacity, default 0.7
  minOpacity?: number;    // particles pulse between minOpacity and opacity
  gradient?: boolean;     // color gradient from css vars, overrides color
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  opacity: number;
  opacityDir: number; // 1 or -1
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function resolveColor(el: HTMLElement, color: string): string {
  if (color === 'auto') {
    return getComputedStyle(el).getPropertyValue('--la-particle-color').trim() || '#3B82F6';
  }
  return color;
}

export function initParticles(canvas: HTMLCanvasElement, opts: ParticleOptions = {}, core?: LACore): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion = core?.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const count = opts.count ?? 60;
  const color = resolveColor(canvas, opts.color ?? '#3B82F6');
  const maxSize = opts.size ?? 3;
  const speed = opts.speed ?? 1;
  const connectDist = opts.connectDistance ?? 120;
  const interactR = opts.interactStrength ?? 80;
  const maxOpacity = opts.opacity ?? 0.7;
  const minOpacity = opts.minOpacity ?? 0.2;
  const shape = opts.shape ?? 'circle';

  let rgb: [number, number, number];
  try { rgb = hexToRgb(color); } catch { rgb = [59, 130, 246]; }

  // Resize canvas to match CSS size
  function resize(): void {
    canvas.width = canvas.offsetWidth * devicePixelRatio;
    canvas.height = canvas.offsetHeight * devicePixelRatio;
    ctx!.scale(devicePixelRatio, devicePixelRatio);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const W = () => canvas.offsetWidth;
  const H = () => canvas.offsetHeight;

  // Init particles
  const particles: Particle[] = Array.from({ length: count }, () => ({
    x: Math.random() * W(),
    y: Math.random() * H(),
    vx: (Math.random() - 0.5) * speed,
    vy: (Math.random() - 0.5) * speed,
    r: Math.random() * maxSize + 1,
    opacity: Math.random() * (maxOpacity - minOpacity) + minOpacity,
    opacityDir: Math.random() > 0.5 ? 1 : -1,
  }));

  if (reducedMotion) {
    // Static render only
    ctx.clearRect(0, 0, W(), H());
    for (const p of particles) {
      ctx.globalAlpha = p.opacity * 0.5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    return () => ro.disconnect();
  }

  let mouse = { x: -9999, y: -9999 };
  let rafId: number;
  let running = true;

  if (opts.interact) {
    canvas.addEventListener('mousemove', (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    });
    canvas.addEventListener('mouseleave', () => { mouse = { x: -9999, y: -9999 }; });
  }

  function drawShape(p: Particle): void {
    if (shape === 'square') {
      ctx!.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    } else if (shape === 'triangle') {
      ctx!.beginPath();
      ctx!.moveTo(p.x, p.y - p.r);
      ctx!.lineTo(p.x + p.r, p.y + p.r);
      ctx!.lineTo(p.x - p.r, p.y + p.r);
      ctx!.closePath();
      ctx!.fill();
    } else if (shape === 'star') {
      ctx!.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const b = ((i * 4 + 2) * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx!.moveTo(p.x + p.r * Math.cos(a), p.y + p.r * Math.sin(a));
        else ctx!.lineTo(p.x + p.r * Math.cos(a), p.y + p.r * Math.sin(a));
        ctx!.lineTo(p.x + (p.r * 0.4) * Math.cos(b), p.y + (p.r * 0.4) * Math.sin(b));
      }
      ctx!.closePath();
      ctx!.fill();
    } else {
      ctx!.beginPath();
      ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx!.fill();
    }
  }

  function tick(): void {
    if (!running) return;
    const w = W(), h = H();
    ctx!.clearRect(0, 0, w, h);

    for (const p of particles) {
      // Mouse interaction
      if (opts.interact) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < interactR) {
          const force = (interactR - dist) / interactR;
          const dir = opts.interactMode === 'attract' ? -1 : 1;
          p.vx += dir * force * (dx / dist) * 0.5;
          p.vy += dir * force * (dy / dist) * 0.5;
        }
      }

      // Dampen velocity
      p.vx *= 0.99;
      p.vy *= 0.99;

      // Move
      p.x += p.vx;
      p.y += p.vy;

      // Wrap edges
      if (p.x < -p.r) p.x = w + p.r;
      if (p.x > w + p.r) p.x = -p.r;
      if (p.y < -p.r) p.y = h + p.r;
      if (p.y > h + p.r) p.y = -p.r;

      // Pulse opacity
      p.opacity += p.opacityDir * 0.005;
      if (p.opacity >= maxOpacity) p.opacityDir = -1;
      if (p.opacity <= minOpacity) p.opacityDir = 1;

      ctx!.globalAlpha = p.opacity;
      ctx!.fillStyle = color;
      drawShape(p);
    }

    // Connect nearby particles
    if (opts.connect) {
      ctx!.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i], b = particles[j];
          if (!a || !b) continue;
          const dx = a.x - b.x, dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < connectDist) {
            const alpha = (1 - dist / connectDist) * 0.4;
            ctx!.globalAlpha = alpha;
            ctx!.strokeStyle = color;
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.stroke();
          }
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  tick();

  return function destroy(): void {
    running = false;
    cancelAnimationFrame(rafId);
    ro.disconnect();
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
  };
}

export const ParticlePlugin = {
  name: 'particle',
  install(core: LACore): void {
    const mod: ModuleDefinition = {
      name: 'particle',
      selector: '[data-la="particles"]',
      init(el: Element, options: Record<string, unknown>) {
        if (el.tagName !== 'CANVAS') {
          // Auto-create canvas if user put it on a div
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
          (el as HTMLElement).style.position = 'relative';
          el.appendChild(canvas);
          initParticles(canvas, options as ParticleOptions, core);
        } else {
          initParticles(el as HTMLCanvasElement, options as ParticleOptions, core);
        }
      },
    };
    core.use(mod);
  },
};

export default ParticlePlugin;
