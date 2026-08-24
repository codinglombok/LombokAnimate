# LombokAnimate — Roadmap

> **Repository:** [github.com/codinglombok/LombokAnimate](https://github.com/codinglombok/LombokAnimate)  
> **npm:** [npmjs.com/package/lombokanimate](https://www.npmjs.com/package/lombokanimate)  
> **License:** Apache 2.0

---

## Architecture

![LombokAnimate Architecture](./assets/lombok_animate_architecture.png)

The diagram shows the full modular stack: **Core** (shared RAF scheduler, IntersectionObserver pool, easing engine) → **Modules** (load only what you use) → **Plugins** (opt-in extensions) → **Utils** (tree-shakeable helpers) → **Framework Adapters** (React, Vue, PHP, Python) → **Ecosystem bridges** (LombokCSS, LombokCharts, LombokTablesheet, LombokQRCode).

---

## Completed 

### v0.1.0 — Initial Release (August 2026)

**Core engine**
- [x] Unified RAF scheduler (batches all modules into one loop, priority-ordered)
- [x] Shared IntersectionObserver pool (one observer per config, not per element)
- [x] WeakMap element store — no memory leaks on DOM removal
- [x] `prefers-reduced-motion` gate — applies globally, zero config
- [x] Module + Plugin registration bus (`core.use()`)
- [x] CSP-safe — no `eval`, no unsafe `innerHTML` from user data
- [x] 20 built-in easing functions including `fromCubicBezier()` Newton solver

**Modules**
- [x] `scroll-reveal` — 11 effects, stagger, once/repeat (~1.7KB gz)
- [x] `hero-slider` — slide/fade/zoom, touch/keyboard/autoplay, ARIA, lazy images (~2.4KB gz)
- [x] `parallax` — Y/X axis, rotate, scale, opacity, CSS var output, lerp (~1.4KB gz)
- [x] `counter` — scroll-triggered number counting with full formatting (~0.7KB gz)
- [x] `typewriter` — multi-string cycling, cursor, loop (~0.8KB gz)
- [x] `sequence` — timeline chaining, play/pause/reverse/cancel controller (~1.0KB gz)
- [x] `morph` — SVG path morphing, 8 built-in shape presets (~1.1KB gz)
- [x] `lottie-lite` — Canvas 2D Lottie player, keyframe interpolation (~2.1KB gz)

**Plugins**
- [x] `video-bg` — lazy-loaded video backgrounds, WebM+MP4, intersection play/pause
- [x] `cursor-fx` — ring/circle/dot/cross cursors, trail, magnetic elements, blend-mode
- [x] `particle` — Canvas 2D system, 4 shapes, connect lines, mouse interact
- [x] `page-transitions` — View Transitions API + CSS fallback, FLIP helpers
- [x] `ecosystem` — event bridges for LombokCSS, LombokCharts, LombokTablesheet, LombokQRCode

**Server ports**
- [x] PHP port (`LombokAnimate.php`) — full CSS generator + HTML attribute helpers, XSS-safe
- [x] Python port (`lombok_animate.py`) — Jinja2/Django/FastAPI compatible

**Quality**
- [x] 54 TypeScript tests (3 suites), 56 Python tests — 100% passing
- [x] 0 TypeScript strict-mode errors (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`)
- [x] Real rollup build — `dist/la.auto.min.js` (4.9KB gz), `dist/la.min.js` (10.1KB gz)
- [x] Security audit: no XSS vectors, no memory leaks, CSP-safe

---

### v0.2.0 — New Modules + Adapters (August 2026)

**New modules**
- [x] `text-split` — chars/words/lines split, 8 effects, wave, scramble, ARIA-safe (~1.3KB gz)
- [x] `scroll-progress` — reading progress bar, element scrub, sticky panel, CSS var output (~0.9KB gz)
- [x] `magnetic` — standalone attract/repel, axis constraint, scale/rotate on hover (~0.6KB gz)

**Framework adapters**
- [x] React hooks — `useScrollReveal`, `useCounter`, `useTypewriter`, `useScrollProgress`, `useTextSplit`, `useParallax`, `useMagnetic`, `LAProvider`
- [x] Vue 3 composables — full mirror of React hooks, `LAPlugin` for `app.use()`
- [x] Polyfills — `roundRect`, `ResizeObserver`, `requestIdleCallback`, `PointerEvent→touch` map

**Infrastructure**
- [x] 78 JS tests + 56 Python tests — all passing
- [x] 0 TS errors
- [x] `docs/API.md` — complete API reference
- [x] `docs/ROADMAP.md` — this file + architecture PNG
- [x] Bug fixes from security audit (separator default, innerHTML XSS, ResizeObserver leak)

---

## In Progress 

### v0.3.0 — Performance + DX (Q4 2026)

**Scroll-driven animations (CSS native)**
- [ ] Native CSS `@scroll-timeline` + `animation-timeline` where supported (Chrome 115+)
- [ ] Graceful degradation to current JS scroll listener
- [ ] `scrub()` helper: tie any keyframe animation to scroll position via `animation-timeline: scroll()`

**Dev tooling**
- [ ] `@lombokanimate/devtools` — browser extension showing active modules, frame timing, observer count
- [ ] `la.debug()` runtime inspector overlay (elements, their states, next frame timing)
- [ ] Source maps for all dist files (ESM + CJS)

**Build integrations**
- [ ] Vite plugin: `vite-plugin-lombokanimate` — auto-import only used modules, zero dead code
- [ ] Webpack plugin: same tree-shaking + CSS extraction
- [ ] Astro integration: `@lombokanimate/astro` — server-rendered critical CSS + client hydration

**New modules**
- [ ] `count-up-path` — SVG stroke-dashoffset counter (fill in a circle/path as number rises)
- [ ] `tilt` — 3D perspective tilt on mouse move (cards, product images)
- [ ] `kinetic-text` — physics-based text scatter/gather (matter.js optional dep)

---

## Planned 

### v0.4.0 — Accessibility + Internationalization (Q1 2027)

- [ ] Full WCAG 2.2 AA audit and remediation across all modules
- [ ] `prefers-contrast: more` support — increase visible state transitions
- [ ] `prefers-color-scheme` aware easing (dark mode = slightly softer curves)
- [ ] RTL layout support for `scroll-reveal` direction effects (fade-left/right swap)
- [ ] I18n for ARIA labels (`data-la-lang="id"` → Indonesian `aria-label` values)
- [ ] Screen reader live region announcements for typewriter and counter updates

### v0.5.0 — Native App Ports (Q2 2027)

- [ ] **Go port** — same CSS generation API as PHP/Python, for Go web apps (gin/echo/chi)
- [ ] **React Native adapter** — `useScrollReveal` using Animated API + `useNativeDriver`
- [ ] **Flutter bindings** — `LombokAnimate` widget with scroll-triggered animations

### v0.6.0 — AI-assisted (Q3 2027)

- [ ] `la.suggest(element)` — AI reads element content and suggests appropriate animation
- [ ] Designer mode: natural language → animation config (`"bounce in from left with spring"`)
- [ ] Auto-detect hero/card/counter patterns in DOM and apply defaults
- [ ] `@lombokanimate/figma` plugin — export Figma prototyping interactions as LA code

---

## Ecosystem Integration Roadmap

| Library | Current | Target |
|---|---|---|
| LombokCSS |  `animate-*` class support, scroll-reveal bridge | CSS `@scroll-timeline` co-ordination |
| LombokCharts | Chart enter FX, data-change transitions | Scrub-driven chart reveals |
| LombokTablesheet |  Row/cell transitions, FLIP sort/filter | Column-level reveal stagger |
| LombokQRCode | Scan reveal, generate animation | Confetti burst on successful scan |
| LombokMarkdown | Planned | Animate headings/blocks on page render |
| LombokPDF | Future | Page-turn transition, lazy-reveal of PDF pages |

---

## Bundle Size Budget

| Artifact | v0.1.0 | v0.2.0 | Target v0.3.0 |
|---|---|---|---|
| `core` (gz) | 2.8KB | 2.8KB | ≤ 2.8KB |
| `auto-bundle` CDN (gz) | 4.9KB | 4.9KB | ≤ 5.5KB |
| `full` UMD (gz) | 10.1KB | 10.1KB | ≤ 12KB |
| Individual modules | 0.6–2.4KB | 0.6–2.4KB | No regression |

The size budget is a hard constraint — any module PR that increases the auto-bundle beyond 5.5KB gz must be justified and voted on by maintainers.

---

## Contributing

See [CONTRIBUTING.md](../CONTRIBUTING.md) for development setup, coding standards, and PR guidelines.

Key principles:
1. **Zero runtime dependencies** — any external dep requires maintainer sign-off
2. **Modular first** — no feature goes into core that can be a separate module
3. **Test first** — new modules require ≥ 80% branch coverage before merge
4. **Benchmark before and after** — size increases require measurement evidence
5. **Audit every release** — security and memory-leak checks are mandatory before tagging
