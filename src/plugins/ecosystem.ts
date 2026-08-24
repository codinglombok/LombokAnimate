/**
 * LombokAnimate — ecosystem integrations
 *
 * Bidirectional bridges:
 *   - LombokCSS: generates animate utility classes (animate-fade-up, etc.)
 *   - LombokCharts: chart enter animations, data-change transitions
 *   - LombokTablesheet: row/cell transition animations
 *   - LombokQRCode: scan-reveal and generate animations
 *
 * All bridges are opt-in via separate imports. Zero coupling to core.
 * ~0.6KB each gzipped.
 */

import type { LACore } from '../core/index.js';

// ─── LombokCSS bridge ─────────────────────────────────────────────────────────
// When LombokCSS is present, generates utility classes that LombokAnimate handles.
// Pattern: .animate-{effect}-{duration} → scroll-reveal with those params.

export interface CSSBridgeOptions {
  prefix?: string;   // class prefix, default 'animate'
  autoInit?: boolean; // auto-watch for animated classes in DOM
}

export function bridgeCSS(core: LACore, opts: CSSBridgeOptions = {}): void {
  const prefix = opts.prefix ?? 'animate';

  // Inject CSS transition rules for LombokCSS animate classes
  const css = `
    [class*="${prefix}-"] {
      --la-dur: 600ms;
      --la-ease: cubic-bezier(0.16, 1, 0.3, 1);
      transition: opacity var(--la-dur) var(--la-ease),
                  transform var(--la-dur) var(--la-ease),
                  filter var(--la-dur) var(--la-ease);
    }
  `;

  const style = document.createElement('style');
  style.id = 'la-css-bridge';
  style.textContent = css;
  document.head.appendChild(style);

  if (opts.autoInit !== false) {
    // Auto-watch elements with animate-* classes and apply scroll-reveal
    const els = document.querySelectorAll(`[class*="${prefix}-"]`);
    for (const el of els) {
      // Parse class like "animate-fade-up-800" → effect=fade-up, duration=800
      const classes = Array.from(el.classList);
      for (const cls of classes) {
        if (!cls.startsWith(prefix + '-')) continue;
        const parts = cls.slice(prefix.length + 1).split('-');
        const last = parts[parts.length - 1] ?? '';
        const duration = /^\d+$/.test(last) ? Number(last) : 600;
        const effect = /^\d+$/.test(last) ? parts.slice(0, -1).join('-') : parts.join('-');

        core.observer.watch(el, (entry) => {
          if (entry.isIntersecting) {
            el.classList.add(`${prefix}-visible`);
            core.observer.unwatch(el);
          }
        }, { rootMargin: core.config.rootMargin, threshold: 0.1 });
      }
    }
  }
}

// ─── LombokCharts bridge ──────────────────────────────────────────────────────
// Adds enter animations when chart renders and data-change transitions.

export interface ChartAnimOptions {
  enterEffect?: 'grow' | 'fade' | 'slide-up'; // default 'grow'
  enterDuration?: number;                       // default 800ms
  changeEffect?: 'morph' | 'fade-update';     // default 'morph'
}

export function bridgeCharts(core: LACore, opts: ChartAnimOptions = {}): void {
  // Listen for LombokCharts custom events
  document.addEventListener('lombok:chart:ready', ((e: CustomEvent) => {
    const chartEl = e.detail?.element as HTMLElement;
    if (!chartEl) return;

    const effect = opts.enterEffect ?? 'grow';
    const duration = opts.enterDuration ?? 800;

    // Get chart SVG elements and animate them
    const bars = chartEl.querySelectorAll('.lc-bar, .lc-line, .lc-slice');
    if (bars.length > 0) {
      bars.forEach((bar, i) => {
        bar.animate(
          effect === 'grow'
            ? [{ transform: 'scaleY(0)', transformOrigin: 'bottom' }, { transform: 'scaleY(1)', transformOrigin: 'bottom' }]
            : [{ opacity: '0' }, { opacity: '1' }],
          {
            duration,
            delay: i * 40,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'forwards',
          }
        );
      });
    }
  }) as EventListener);

  // Data update transition
  document.addEventListener('lombok:chart:update', ((e: CustomEvent) => {
    const chartEl = e.detail?.element as HTMLElement;
    if (!chartEl) return;

    chartEl.animate(
      [{ opacity: '1' }, { opacity: '0.6' }, { opacity: '1' }],
      { duration: 300, easing: 'ease' }
    );
  }) as EventListener);
}

// ─── LombokTablesheet bridge ──────────────────────────────────────────────────
// Row/cell enter animations and sort/filter transitions.

export interface TablesheetAnimOptions {
  rowEnter?: 'fade-right' | 'fade-up' | 'fade';   // default 'fade-right'
  sortTransition?: boolean;                          // default true
  filterTransition?: boolean;                        // default true
  stagger?: number;                                  // ms between rows, default 30
}

export function bridgeTablesheet(core: LACore, opts: TablesheetAnimOptions = {}): void {
  const rowEffect = opts.rowEnter ?? 'fade-right';
  const stagger = opts.stagger ?? 30;

  // Initial table render
  document.addEventListener('lombok:table:ready', ((e: CustomEvent) => {
    const tableEl = e.detail?.element as HTMLElement;
    if (!tableEl) return;

    const rows = tableEl.querySelectorAll('tbody tr');
    rows.forEach((row, i) => {
      const keyframes =
        rowEffect === 'fade-right'
          ? [{ opacity: '0', transform: 'translateX(-16px)' }, { opacity: '1', transform: 'translateX(0)' }]
          : rowEffect === 'fade-up'
          ? [{ opacity: '0', transform: 'translateY(8px)' }, { opacity: '1', transform: 'translateY(0)' }]
          : [{ opacity: '0' }, { opacity: '1' }];

      row.animate(keyframes, {
        duration: 350,
        delay: i * stagger,
        easing: 'ease',
        fill: 'forwards',
      });
    });
  }) as EventListener);

  // Sort/filter: FLIP animation
  document.addEventListener('lombok:table:sorted', ((e: CustomEvent) => {
    if (!opts.sortTransition) return;
    const rows = e.detail?.rows as HTMLElement[];
    if (!rows) return;

    // Record positions before re-render (FLIP First step)
    const firsts = new Map<HTMLElement, DOMRect>();
    rows.forEach((r) => firsts.set(r, r.getBoundingClientRect()));

    requestAnimationFrame(() => {
      rows.forEach((r) => {
        const first = firsts.get(r)!;
        const last = r.getBoundingClientRect();
        const dy = first.top - last.top;
        if (Math.abs(dy) > 1) {
          r.animate(
            [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
            { duration: 300, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
          );
        }
      });
    });
  }) as EventListener);
}

// ─── LombokQRCode bridge ──────────────────────────────────────────────────────
// Scan and generate reveal animations for QR codes.

export interface QRCodeAnimOptions {
  generateEffect?: 'pixel-reveal' | 'fade-scale' | 'draw'; // default 'fade-scale'
  scanEffect?: 'pulse' | 'ring' | 'flash';                   // default 'pulse'
  scanSuccessEffect?: 'bounce' | 'checkmark';                 // default 'bounce'
}

export function bridgeQRCode(core: LACore, opts: QRCodeAnimOptions = {}): void {
  const genEffect = opts.generateEffect ?? 'fade-scale';

  document.addEventListener('lombok:qr:generated', ((e: CustomEvent) => {
    const svgEl = e.detail?.svg as SVGElement;
    if (!svgEl) return;

    if (genEffect === 'fade-scale') {
      svgEl.animate(
        [{ opacity: '0', transform: 'scale(0.8)' }, { opacity: '1', transform: 'scale(1)' }],
        { duration: 400, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
      );
    } else if (genEffect === 'pixel-reveal') {
      // Stagger individual QR modules (rects in the SVG)
      const rects = svgEl.querySelectorAll('rect:not(:first-child)');
      rects.forEach((rect, i) => {
        rect.animate(
          [{ opacity: '0', transform: 'scale(0)' }, { opacity: '1', transform: 'scale(1)' }],
          { duration: 200, delay: i * 0.5, easing: 'ease-out', fill: 'forwards' }
        );
      });
    }
  }) as EventListener);

  document.addEventListener('lombok:qr:scan-start', ((e: CustomEvent) => {
    const containerEl = e.detail?.element as HTMLElement;
    if (!containerEl) return;

    if (opts.scanEffect === 'ring') {
      const ring = document.createElement('div');
      ring.style.cssText = `
        position:absolute;inset:0;border-radius:inherit;
        border:2px solid var(--la-scan-color,#3B82F6);
        animation:la-scan-ring 1.2s ease-out infinite;
      `;
      containerEl.style.position = 'relative';
      containerEl.appendChild(ring);
    }
  }) as EventListener);

  document.addEventListener('lombok:qr:scan-success', ((e: CustomEvent) => {
    const containerEl = e.detail?.element as HTMLElement;
    if (!containerEl) return;

    containerEl.animate(
      opts.scanSuccessEffect === 'checkmark'
        ? [{ filter: 'brightness(1)' }, { filter: 'brightness(1.5)' }, { filter: 'brightness(1)' }]
        : [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
      { duration: 400, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
  }) as EventListener);
}

// ─── Combined ecosystem plugin ─────────────────────────────────────────────────

export interface EcosystemOptions {
  css?: CSSBridgeOptions | false;
  charts?: ChartAnimOptions | false;
  tablesheet?: TablesheetAnimOptions | false;
  qrcode?: QRCodeAnimOptions | false;
}

export const EcosystemPlugin = {
  name: 'ecosystem',
  install(core: LACore, opts: EcosystemOptions = {}): void {
    if (opts.css !== false) bridgeCSS(core, opts.css ?? {});
    if (opts.charts !== false) bridgeCharts(core, opts.charts ?? {});
    if (opts.tablesheet !== false) bridgeTablesheet(core, opts.tablesheet ?? {});
    if (opts.qrcode !== false) bridgeQRCode(core, opts.qrcode ?? {});
  },
};

export default EcosystemPlugin;
