/**
 * LombokAnimate — page-transitions plugin
 * FLIP-based smooth page/view transitions using the View Transitions API
 * with a graceful CSS fallback for older browsers.
 *
 * Also provides element-level FLIP animations for:
 *   - Layout shifts (reordering, grid changes)
 *   - Route changes (SPA navigation)
 *   - Modal open/close
 *
 * Usage:
 *   import { PageTransitions } from 'lombokanimate/page-transitions';
 *   PageTransitions.init({ effect: 'slide', duration: 400 });
 *
 *   // On navigation links (adds transition before page load):
 *   <a href="/about" data-la-transition="slide">About</a>
 *
 *   // FLIP animation on a specific element:
 *   import { flip } from 'lombokanimate/page-transitions';
 *   const done = flip(el);  // record first position
 *   // ... DOM change happens ...
 *   done();                 // play animation from first to last position
 *
 * ~1.1KB gzipped
 */

import type { LACore, ModuleDefinition } from '../core/index.js';

export type PageEffect = 'fade' | 'slide' | 'slide-up' | 'zoom' | 'none';

export interface PageTransitionOptions {
  effect?: PageEffect;
  duration?: number;
  easing?: string;
  selector?: string;  // link selector to intercept, default 'a[data-la-transition]'
}

// ─── FLIP helper ──────────────────────────────────────────────────────────────
// Records element position before a DOM change, then animates from old to new.

export function flip(
  el: HTMLElement,
  options: { duration?: number; easing?: string } = {}
): () => void {
  const first = el.getBoundingClientRect();

  return function play(): void {
    const last = el.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sw = first.width / last.width;
    const sh = first.height / last.height;

    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sw - 1) < 0.01 && Math.abs(sh - 1) < 0.01) {
      return; // no change
    }

    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sw}, ${sh})`, transformOrigin: 'top left' },
        { transform: 'translate(0, 0) scale(1)', transformOrigin: 'top left' },
      ],
      {
        duration: options.duration ?? 350,
        easing: options.easing ?? 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'forwards',
      }
    );
  };
}

/** Batch FLIP: record all, update DOM, play all */
export function flipAll(
  els: Element[],
  update: () => void,
  options: { duration?: number; easing?: string; stagger?: number } = {}
): void {
  const firsts = els.map((el) => ({ el: el as HTMLElement, rect: el.getBoundingClientRect() }));

  update();

  requestAnimationFrame(() => {
    firsts.forEach(({ el, rect: first }, i) => {
      const last = el.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;

      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;

      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: 'translate(0, 0)' },
        ],
        {
          duration: options.duration ?? 350,
          delay: i * (options.stagger ?? 0),
          easing: options.easing ?? 'cubic-bezier(0.4, 0, 0.2, 1)',
          fill: 'forwards',
        }
      );
    });
  });
}

// ─── Page transition keyframes ────────────────────────────────────────────────

const ENTER_FRAMES: Record<PageEffect, Keyframe[]> = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  slide: [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
  'slide-up': [{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
  zoom: [{ transform: 'scale(0.96)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
  none: [{ opacity: 1 }, { opacity: 1 }],
};

const EXIT_FRAMES: Record<PageEffect, Keyframe[]> = {
  fade: [{ opacity: 1 }, { opacity: 0 }],
  slide: [{ transform: 'translateX(0)' }, { transform: 'translateX(-40%)' }],
  'slide-up': [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-30px)', opacity: 0 }],
  zoom: [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.04)', opacity: 0 }],
  none: [{ opacity: 1 }, { opacity: 1 }],
};

// ─── Page transition init ──────────────────────────────────────────────────────

export function initPageTransitions(opts: PageTransitionOptions = {}, core?: LACore): void {
  const effect = opts.effect ?? 'fade';
  const duration = opts.duration ?? 400;
  const easing = opts.easing ?? 'cubic-bezier(0.4, 0, 0.2, 1)';
  const reducedMotion = core?.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion) return;

  const wrapper = document.body; // transition target

  // View Transitions API (Chrome 111+, Safari 18+)
  const hasVTA = 'startViewTransition' in document;

  function animateOut(): Promise<void> {
    return new Promise((resolve) => {
      const anim = wrapper.animate(EXIT_FRAMES[effect], { duration: duration / 2, easing, fill: 'forwards' });
      anim.addEventListener('finish', () => resolve());
    });
  }

  function animateIn(): void {
    wrapper.animate(ENTER_FRAMES[effect], { duration, easing, fill: 'forwards' });
  }

  // Intercept qualifying links
  const selector = opts.selector ?? 'a[data-la-transition], a[href]:not([target]):not([href^="#"]):not([href^="mailto"])';

  document.addEventListener('click', async (e: MouseEvent) => {
    const link = (e.target as Element).closest(selector) as HTMLAnchorElement | null;
    if (!link || !link.href) return;

    // Only same-origin
    if (new URL(link.href).origin !== location.origin) return;

    e.preventDefault();
    const href = link.href;

    if (hasVTA) {
      // Modern: View Transitions API
      (document as any).startViewTransition(() => {
        window.location.href = href;
      });
    } else {
      // Fallback: manual animate out → navigate
      await animateOut();
      window.location.href = href;
    }
  });

  // On load: animate in
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', animateIn);
  } else {
    animateIn();
  }
}

// ─── Modal open/close transitions ─────────────────────────────────────────────

export interface ModalTransitionOptions {
  openEffect?: 'zoom' | 'slide-up' | 'fade';
  closeEffect?: 'zoom' | 'slide-up' | 'fade';
  duration?: number;
  backdrop?: boolean;
}

export function openModal(modal: HTMLElement, opts: ModalTransitionOptions = {}): void {
  const effect = opts.openEffect ?? 'zoom';
  modal.style.display = 'flex';
  modal.animate(ENTER_FRAMES[effect], {
    duration: opts.duration ?? 300,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    fill: 'forwards',
  });
}

export function closeModal(modal: HTMLElement, opts: ModalTransitionOptions = {}): void {
  const effect = opts.closeEffect ?? 'zoom';
  const anim = modal.animate(EXIT_FRAMES[effect], {
    duration: opts.duration ?? 250,
    easing: 'ease-in',
    fill: 'forwards',
  });
  anim.addEventListener('finish', () => {
    modal.style.display = 'none';
    modal.getAnimations().forEach((a) => a.cancel());
  });
}

// ─── Plugin definition ────────────────────────────────────────────────────────

export const PageTransitionsPlugin = {
  name: 'page-transitions',
  install(core: LACore): void {
    // Expose on core
    (core as any).pageTransitions = {
      init: (opts: PageTransitionOptions) => initPageTransitions(opts, core),
      flip,
      flipAll,
      openModal,
      closeModal,
    };

    // Auto-init if data-la-page-transitions on body
    const bodyOpts = core.parseOptions(document.body, 'la-pt');
    if (document.body.hasAttribute('data-la-page-transitions')) {
      initPageTransitions(bodyOpts as PageTransitionOptions, core);
    }
  },
};

export default PageTransitionsPlugin;
