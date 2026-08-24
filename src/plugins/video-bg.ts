/**
 * LombokAnimate — video-bg plugin
 * Lazy-loaded video backgrounds with fallback image, autoplay controls,
 * prefers-reduced-motion support, and intersection-based play/pause.
 *
 * Usage:
 *   <div data-la="video-bg" data-la-src="hero.mp4" data-la-poster="hero.jpg">
 *     <div class="content">Your overlay content</div>
 *   </div>
 *
 * ~0.9KB gzipped
 */

import type { LACore, ModuleDefinition } from '../core/index.js';

export interface VideoBgOptions {
  src?: string;           // video src (mp4 recommended)
  srcWebm?: string;       // optional WebM source
  poster?: string;        // fallback image
  loop?: boolean;         // default true
  muted?: boolean;        // default true (required for autoplay)
  playsinline?: boolean;  // default true
  overlay?: string;       // CSS color for overlay, e.g. 'rgba(0,0,0,.4)'
  objectFit?: string;     // default 'cover'
  pauseOffscreen?: boolean; // pause when not visible, default true
}

const STYLE = `
.la-video-bg{position:relative;overflow:hidden}
.la-video-bg video{position:absolute;inset:0;width:100%;height:100%;object-fit:var(--la-vbg-fit,cover);z-index:0}
.la-video-bg__overlay{position:absolute;inset:0;z-index:1;pointer-events:none}
.la-video-bg > :not(video):not(.la-video-bg__overlay){position:relative;z-index:2}
`;

let cssInjected = false;
function injectCSS(): void {
  if (cssInjected) return;
  const s = document.createElement('style');
  s.textContent = STYLE;
  document.head.appendChild(s);
  cssInjected = true;
}

export function initVideoBg(el: HTMLElement, opts: VideoBgOptions = {}, core?: LACore): void {
  const src = opts.src ?? el.dataset.laSrc;
  if (!src) return;

  injectCSS();
  el.classList.add('la-video-bg');
  el.style.setProperty('--la-vbg-fit', opts.objectFit ?? 'cover');

  // Overlay
  if (opts.overlay) {
    const overlay = document.createElement('div');
    overlay.className = 'la-video-bg__overlay';
    overlay.style.background = opts.overlay;
    el.insertBefore(overlay, el.firstChild);
  }

  // Create video element
  const video = document.createElement('video');
  video.loop = opts.loop ?? true;
  video.muted = opts.muted ?? true;
  video.playsInline = opts.playsinline ?? true;
  video.setAttribute('aria-hidden', 'true');
  video.setAttribute('preload', 'none'); // lazy
  if (opts.poster) video.poster = opts.poster;

  // WebM source
  if (opts.srcWebm) {
    const s = document.createElement('source');
    s.src = opts.srcWebm;
    s.type = 'video/webm';
    video.appendChild(s);
  }

  // MP4 source
  const mp4 = document.createElement('source');
  mp4.src = src;
  mp4.type = 'video/mp4';
  video.appendChild(mp4);

  el.insertBefore(video, el.firstChild);

  // prefers-reduced-motion: show poster, no video
  const reducedMotion = core?.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    video.style.display = 'none';
    if (opts.poster) el.style.backgroundImage = `url(${opts.poster})`;
    return;
  }

  // Intersection-based load + play/pause
  let loaded = false;
  const obs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!loaded) {
            video.setAttribute('preload', 'auto');
            video.load();
            loaded = true;
          }
          if (opts.pauseOffscreen !== false) video.play().catch(() => {});
        } else {
          if (opts.pauseOffscreen !== false) video.pause();
        }
      }
    },
    { threshold: 0.1 }
  );
  obs.observe(el);
}

export const VideoBgPlugin = {
  name: 'video-bg',
  install(core: LACore): void {
    // Register as module so data-la="video-bg" works automatically
    const mod: ModuleDefinition = {
      name: 'video-bg',
      selector: '[data-la="video-bg"]',
      init(el: Element, options: Record<string, unknown>) {
        initVideoBg(el as HTMLElement, options as VideoBgOptions, core);
      },
    };
    core.use(mod);
  },
};

export default VideoBgPlugin;
