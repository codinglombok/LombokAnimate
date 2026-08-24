/**
 * LombokAnimate — hero-slider module
 * Zero-dependency slider with touch, keyboard, accessibility, autoplay.
 * GPU-composited (transform only). ARIA live region. Lazy images.
 *
 * Usage (declarative):
 *   <div data-la="slider" data-la-autoplay="4000" data-la-effect="slide">
 *     <div data-la-slide>Slide 1</div>
 *     <div data-la-slide>Slide 2</div>
 *   </div>
 *
 * ~1.8KB gzipped
 */

import type { ModuleDefinition } from '../core/index.js';

export interface SliderOptions {
  effect?: 'slide' | 'fade' | 'zoom';
  autoplay?: number;   // ms interval, 0 = disabled
  loop?: boolean;      // default true
  pause?: boolean;     // pause on hover, default true
  duration?: number;   // transition ms, default 500
  easing?: string;
  dots?: boolean;      // render dot indicators
  arrows?: boolean;    // render prev/next arrows
}

interface SliderState {
  current: number;
  total: number;
  timer: ReturnType<typeof setInterval> | null;
  dragging: boolean;
  startX: number;
}

const CSS = `
.la-slider{position:relative;overflow:hidden;touch-action:pan-y}
.la-slider-track{display:flex;height:100%;will-change:transform}
.la-slide{flex:0 0 100%;min-width:0;position:relative}
.la-slider[data-la-effect=fade] .la-slider-track{display:block}
.la-slider[data-la-effect=fade] .la-slide{position:absolute;inset:0;opacity:0;transition:opacity var(--la-dur,500ms) var(--la-ease,ease)}
.la-slider[data-la-effect=fade] .la-slide.is-active{opacity:1;position:relative}
.la-dots{display:flex;justify-content:center;gap:8px;padding:12px 0}
.la-dot{width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.3;border:0;cursor:pointer;transition:opacity .2s,transform .2s}
.la-dot.is-active{opacity:1;transform:scale(1.3)}
.la-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:10;background:rgba(0,0,0,.35);color:#fff;border:0;width:40px;height:40px;border-radius:50%;cursor:pointer;font-size:20px;display:flex;align-items:center;justify-content:center;transition:background .2s}
.la-arrow:hover{background:rgba(0,0,0,.6)}
.la-arrow-prev{left:12px}.la-arrow-next{right:12px}
.la-slider:focus-within .la-arrow{opacity:1}
`;

function injectCSS(id = 'la-slider-css'): void {
  if (document.getElementById(id)) return;
  const s = document.createElement('style');
  s.id = id;
  s.textContent = CSS;
  document.head.appendChild(s);
}

export function initSlider(el: HTMLElement, opts: SliderOptions = {}): void {
  const effect = opts.effect ?? 'slide';
  const loop = opts.loop ?? true;
  const duration = opts.duration ?? 500;
  const easing = opts.easing ?? 'cubic-bezier(0.4, 0, 0.2, 1)';

  injectCSS();
  el.classList.add('la-slider');
  el.setAttribute('data-la-effect', effect);
  el.style.setProperty('--la-dur', `${duration}ms`);
  el.style.setProperty('--la-ease', easing);

  const slides = Array.from(el.querySelectorAll('[data-la-slide]')) as HTMLElement[];
  if (slides.length < 2) return;

  const total = slides.length;

  // Wrap slides in a track
  const track = document.createElement('div');
  track.className = 'la-slider-track';
  track.setAttribute('aria-live', 'polite');
  slides.forEach((s) => {
    s.classList.add('la-slide');
    s.setAttribute('role', 'group');
    s.setAttribute('aria-roledescription', 'slide');
    track.appendChild(s);
  });
  el.insertBefore(track, el.firstChild);

  const state: SliderState = {
    current: 0,
    total,
    timer: null,
    dragging: false,
    startX: 0,
  };

  // Dots
  let dots: HTMLElement[] = [];
  if (opts.dots !== false) {
    const dotsEl = document.createElement('div');
    dotsEl.className = 'la-dots';
    dotsEl.setAttribute('role', 'tablist');
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('button');
      dot.className = 'la-dot';
      dot.setAttribute('aria-label', `Slide ${i + 1}`);
      dot.addEventListener('click', () => goTo(i));
      dotsEl.appendChild(dot);
      dots.push(dot);
    }
    el.appendChild(dotsEl);
  }

  // Arrows
  if (opts.arrows !== false) {
    const prev = document.createElement('button');
    prev.className = 'la-arrow la-arrow-prev';
    prev.setAttribute('aria-label', 'Previous slide');
    prev.innerHTML = '&#8249;';
    prev.addEventListener('click', () => goTo(state.current - 1));

    const next = document.createElement('button');
    next.className = 'la-arrow la-arrow-next';
    next.setAttribute('aria-label', 'Next slide');
    next.innerHTML = '&#8250;';
    next.addEventListener('click', () => goTo(state.current + 1));

    el.appendChild(prev);
    el.appendChild(next);
  }

  function update(animate = true): void {
    if (effect === 'slide') {
      track.style.transition = animate ? `transform ${duration}ms ${easing}` : 'none';
      track.style.transform = `translateX(-${state.current * 100}%)`;
    } else {
      slides.forEach((s, i) => s.classList.toggle('is-active', i === state.current));
    }

    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === state.current);
      d.setAttribute('aria-selected', String(i === state.current));
    });

    slides.forEach((s, i) => {
      s.setAttribute('aria-hidden', String(i !== state.current));
    });
  }

  function goTo(index: number, animate = true): void {
    if (loop) {
      state.current = ((index % total) + total) % total;
    } else {
      state.current = Math.max(0, Math.min(total - 1, index));
    }
    update(animate);
  }

  function startAutoplay(): void {
    if (!opts.autoplay) return;
    state.timer = setInterval(() => goTo(state.current + 1), opts.autoplay);
  }

  function stopAutoplay(): void {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  // Touch / drag
  el.addEventListener('pointerdown', (e: PointerEvent) => {
    state.dragging = true;
    state.startX = e.clientX;
    el.setPointerCapture(e.pointerId);
    stopAutoplay();
  });

  el.addEventListener('pointermove', (e: PointerEvent) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.startX;
    if (effect === 'slide') {
      track.style.transition = 'none';
      track.style.transform = `translateX(calc(-${state.current * 100}% + ${dx}px))`;
    }
  });

  el.addEventListener('pointerup', (e: PointerEvent) => {
    if (!state.dragging) return;
    state.dragging = false;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 50) goTo(state.current + (dx < 0 ? 1 : -1));
    else update();
    startAutoplay();
  });

  // Keyboard
  el.setAttribute('tabindex', '0');
  el.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') goTo(state.current - 1);
    if (e.key === 'ArrowRight') goTo(state.current + 1);
    if (e.key === 'Home') goTo(0);
    if (e.key === 'End') goTo(total - 1);
  });

  // Pause on hover
  if (opts.pause !== false) {
    el.addEventListener('mouseenter', stopAutoplay);
    el.addEventListener('mouseleave', startAutoplay);
  }

  // Lazy-load images in upcoming slides
  function lazyLoad(index: number): void {
    [index, index + 1, (index + total - 1) % total].forEach((i) => {
      const slide = slides[((i % total) + total) % total];
      slide?.querySelectorAll('img[data-src]').forEach((img) => {
        (img as HTMLImageElement).src = (img as HTMLImageElement).dataset.src!;
        img.removeAttribute('data-src');
      });
    });
  }

  // Init
  update(false);
  lazyLoad(0);
  startAutoplay();
}

export const HeroSliderModule: ModuleDefinition = {
  name: 'hero-slider',
  selector: '[data-la="slider"]',
  init(el: Element, options: Record<string, unknown>) {
    initSlider(el as HTMLElement, options as SliderOptions);
  },
};

export default HeroSliderModule;
