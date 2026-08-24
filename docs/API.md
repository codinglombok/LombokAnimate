# LombokAnimate — API Reference

> Version 0.2.0 | Apache-2.0 | [GitHub](https://github.com/codinglombok/LombokAnimate)

## Table of Contents

- [Installation](#installation)
- [Core API](#core-api)
- [Modules](#modules)
  - [scroll-reveal](#scroll-reveal)
  - [hero-slider](#hero-slider)
  - [parallax](#parallax)
  - [counter](#counter)
  - [typewriter](#typewriter)
  - [sequence](#sequence)
  - [morph](#morph)
  - [lottie-lite](#lottie-lite)
  - [text-split](#text-split)
  - [scroll-progress](#scroll-progress)
  - [magnetic](#magnetic)
- [Plugins](#plugins)
  - [particle](#particle)
  - [cursor-fx](#cursor-fx)
  - [video-bg](#video-bg)
  - [page-transitions](#page-transitions)
  - [ecosystem](#ecosystem)
- [Utils](#utils)
- [React Hooks](#react-hooks)
- [Vue Composables](#vue-composables)
- [PHP Port](#php-port)
- [Python Port](#python-port)
- [Bundle sizes](#bundle-sizes)

---

## Installation

**npm**
```bash
npm install lombokanimate
```

**yarn**
```bash
yarn add lombokanimate
```

**CDN (auto-bundle, all standard modules, 4.9KB gz):**
```html
<script src="https://cdn.jsdelivr.net/npm/lombokanimate/dist/la.auto.min.js" defer></script>
```

**CDN (full, 10.1KB gz):**
```html
<script src="https://cdn.jsdelivr.net/npm/lombokanimate/dist/la.min.js" defer></script>
```

---

## Core API

### `createLA(config?)`

Creates a new LA instance. Usually called once per app.

```ts
import { createLA } from 'lombokanimate';

const LA = createLA({
  rootMargin:    '0px 0px -10% 0px', // IntersectionObserver margin
  threshold:     0.1,                 // intersection threshold
  respectMotion: true,                // honor prefers-reduced-motion
  durationScale: 1,                   // multiply all durations (0.8 = 20% faster)
  debug:         false,               // log lifecycle events
});
```

### `getLA()`

Returns the current singleton instance, creating one if needed.

```ts
import { getLA } from 'lombokanimate';
const LA = getLA();
```

### `LACore`

| Method | Signature | Description |
|--------|-----------|-------------|
| `use(module)` | `(ModuleDefinition \| PluginDefinition) → this` | Register a module or plugin |
| `init()` | `() → this` | Scan DOM and initialize all modules |
| `animate(el, keyframes, opts?)` | `→ Animation \| null` | Imperative Web Animations API wrapper with reduced-motion support |
| `parseOptions(el, prefix?)` | `→ Record<string, unknown>` | Parse `data-la-*` attributes into typed options |
| `setData(el, key, value)` | `→ void` | Store data per element (WeakMap, no leaks) |
| `getData(el, key)` | `→ T \| undefined` | Retrieve stored data |
| `destroy()` | `→ void` | Disconnect all observers, stop all RAF loops |

### `Easing`

All easing functions accept `t: number` (0–1) and return a number.

```ts
import { Easing } from 'lombokanimate';

Easing.linear         // t
Easing.easeIn         // cubic
Easing.easeOut        // cubic
Easing.easeInOut      // cubic
Easing.easeInQuad
Easing.easeOutQuad
Easing.easeInOutQuad
Easing.easeInBack
Easing.easeOutBack
Easing.easeOutElastic
Easing.easeOutBounce
Easing.spring

// Custom cubic-bezier:
const myEase = Easing.fromCubicBezier(0.16, 1, 0.3, 1);
```

---

## Modules

### scroll-reveal

> ~1.7KB gz

**11 effects:** `fade` · `fade-up` · `fade-down` · `fade-left` · `fade-right` · `zoom-in` · `zoom-out` · `flip-x` · `flip-y` · `blur-in` · `slide-up`

```ts
import { initReveal, initRevealAll, ScrollRevealModule } from 'lombokanimate/scroll-reveal';

// Single element
initReveal(el, {
  effect:   'fade-up',                        // effect name
  duration: 600,                              // ms
  delay:    0,                                // ms
  distance: 40,                               // px translation
  scale:    0.85,                             // for zoom effects
  easing:   'cubic-bezier(0.16, 1, 0.3, 1)', // CSS easing
  once:     true,                             // don't re-animate on scroll back
});

// Batch with stagger
initRevealAll(document.querySelectorAll('.card'), {
  effect:  'fade-up',
  stagger: 80,  // ms between each element
});
```

**Declarative:**
```html
<div data-la="reveal" data-la-effect="fade-up" data-la-delay="200" data-la-stagger="80">
```

---

### hero-slider

> ~2.4KB gz

```ts
import { initSlider, HeroSliderModule } from 'lombokanimate/hero-slider';

initSlider(el, {
  effect:   'slide',   // 'slide' | 'fade' | 'zoom'
  autoplay: 4000,      // ms, 0 = disabled
  loop:     true,
  pause:    true,      // pause on hover
  duration: 500,       // transition ms
  dots:     true,
  arrows:   true,
});
```

**Declarative:**
```html
<div data-la="slider" data-la-autoplay="4000" data-la-effect="fade">
  <div data-la-slide>Slide 1</div>
  <div data-la-slide><img data-src="lazy.jpg" alt="..."></div>
</div>
```

---

### parallax

> ~1.4KB gz

```ts
import { initParallax, destroyParallax, ParallaxModule } from 'lombokanimate/parallax';

initParallax(el, {
  speed:   0.3,          // multiplier (negative = opposite)
  axis:    'y',          // 'y' | 'x'
  rotate:  15,           // max rotation degrees
  scale:   0.2,          // additional scale on scroll
  opacity: 0.3,          // min opacity
  cssVar:  '--scroll',   // set CSS variable instead of transform
});

destroyParallax(el);     // cleanup (removes from RAF, disconnects ResizeObserver)
```

---

### counter

> part of extras, ~1.8KB gz

```ts
import { initCounter, CounterModule } from 'lombokanimate';

initCounter(el, {
  from:      0,
  to:        9500,
  duration:  2000,       // ms
  easing:    'easeOutQuad',
  prefix:    '$',
  suffix:    'K',
  decimals:  1,
  separator: '',         // '' = no separator (default); ',' for 1,000
  once:      true,
});
```

---

### typewriter

> part of extras, ~1.8KB gz

```ts
import { initTypewriter, TypewriterModule } from 'lombokanimate';

initTypewriter(el, {
  strings:     ['Hello', 'World', 'LombokAnimate'],
  speed:       50,    // ms per char
  deleteSpeed: 30,
  pause:       1500,  // ms between strings
  loop:        true,
  cursor:      '|',   // '' to hide cursor
  startDelay:  500,
});
```

---

### sequence

> part of extras, ~1.8KB gz

```ts
import { sequence } from 'lombokanimate';

const ctrl = sequence([
  {
    el:        '.hero-title',
    keyframes: [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'translateY(0)' }],
    duration:  600,
    easing:    'cubic-bezier(0.16, 1, 0.3, 1)',
    onComplete: () => console.log('title done'),
  },
  {
    el:       '.subtitle',
    keyframes:[{ opacity: 0 }, { opacity: 1 }],
    duration: 400,
    delay:    200,   // ms after previous step START
  },
], {
  autoplay:   true,
  onComplete: () => console.log('all done'),
});

// Controller:
ctrl.play();
ctrl.pause();
ctrl.reverse();
ctrl.cancel();
```

---

### morph

> ~1.1KB gz (estimated from source)

**8 presets:** `circle` · `square` · `triangle` · `star` · `hexagon` · `heart` · `diamond` · `cross`

```ts
import { morphPath, morphPreset, morphSequence, SHAPES } from 'lombokanimate/morph';

// Preset → preset
morphPreset(pathEl, 'circle', 'star', {
  duration: 600,
  loop:     false,
  easing:   'cubic-bezier(0.34, 1.56, 0.64, 1)',
  onComplete: () => {},
});

// Any SVG path string
morphPath(pathEl, 'M 0 0 L 100 50 L 0 100 Z', { duration: 400 });

// Multiple paths, staggered
morphSequence([
  { el: path1, to: SHAPES.star,   delay: 0 },
  { el: path2, to: SHAPES.circle, delay: 150 },
]);
```

---

### lottie-lite

> ~2.1KB gz (estimated from source)

Subset Lottie renderer for simple shape/solid-layer animations. Full complex animations still need official lottie-web.

```ts
import { LottieLite, LottieLiteModule } from 'lombokanimate/lottie-lite';

const player = await LottieLite.load(canvasEl, '/animation.json', {
  loop:     true,
  autoplay: true,
  speed:    1,
});

player.play();
player.pause();
player.stop();
player.goTo(30);   // jump to frame 30
player.destroy();
```

---

### text-split

> ~1.3KB gz (estimated from source)

```ts
import { splitText, animateSplit, TextSplitModule } from 'lombokanimate/text-split';

const result = splitText(el, {
  by: 'words',   // 'chars' | 'words' | 'lines' | 'both'
});

animateSplit(result.words, 'fade-up', {
  stagger:  60,
  duration: 600,
  delay:    0,
  order:    'normal',   // 'normal' | 'reverse' | 'random'
  easing:   'cubic-bezier(0.16, 1, 0.3, 1)',
  onComplete: () => {},
});

result.restore(); // remove all spans, restore original text

// Effects: 'fade-up' | 'fade-down' | 'fade-left' | 'fade-right'
//          'zoom-in' | 'flip-x' | 'wave' | 'scramble' | 'reveal'
```

**Declarative:**
```html
<h1 data-la="text-split" data-la-by="chars" data-la-effect="wave" data-la-stagger="40">
  Hello World
</h1>
```

---

### scroll-progress

> ~0.9KB gz

```ts
import {
  watchScrollProgress, createProgressBar,
  watchElementProgress, scrubAnimation, stickyProgress,
  ScrollProgressModule,
} from 'lombokanimate/scroll-progress';

// Page reading progress bar
const bar = createProgressBar({
  position:     'top',    // 'top' | 'bottom'
  height:       3,        // px
  color:        '#5D8EFF',
  smooth:       true,     // lerp the fill
  borderRadius: 0,
  zIndex:       999,
});
document.body.appendChild(bar);

// Subscribe to page scroll (0–1)
const unsub = watchScrollProgress((pct) => {
  el.style.setProperty('--scroll', String(pct));
});
unsub(); // cleanup

// Element-level progress
watchElementProgress('#my-section', (pct) => {
  el.style.opacity = String(pct);
});

// Sticky panel scroll-scrub
stickyProgress(stickyEl, (pct) => {
  innerEl.style.transform = `translateX(${-pct * 300}px)`;
});
```

**Declarative:**
```html
<!-- Reading progress bar at page top: -->
<div data-la="scroll-progress" data-la-position="top" data-la-height="3"></div>
```

---

### magnetic

> ~0.6KB gz

```ts
import { initMagnetic, initMagneticAll, MagneticModule } from 'lombokanimate/magnetic';

const destroy = initMagnetic(el, {
  strength: 0.4,      // 0–1 attraction factor
  radius:   80,       // influence radius px
  mode:     'attract',// 'attract' | 'repel'
  axis:     'both',   // 'both' | 'x' | 'y'
  scale:    1.05,     // scale on hover
  rotation: 10,       // max rotation degrees
  restDuration: 400,  // ms to return to rest position
});

destroy(); // remove all listeners, clear transform

// Batch
const destroyAll = initMagneticAll(document.querySelectorAll('.btn'));
```

**Declarative:**
```html
<button data-la="magnet" data-la-strength="0.4">Hover me</button>
```

---

## Plugins

### particle

```ts
import { ParticlePlugin, initParticles } from 'lombokanimate/particle';

const destroy = initParticles(canvasEl, {
  count:           60,
  color:           '#5D8EFF',
  size:            3,
  speed:           1,
  shape:           'circle',   // 'circle' | 'square' | 'triangle' | 'star'
  connect:         false,      // draw lines between nearby particles
  connectDistance: 120,        // px
  interact:        false,      // mouse repel
  interactMode:    'repel',    // 'repel' | 'attract'
  interactStrength:80,
  opacity:         0.7,
  minOpacity:      0.2,
});

destroy(); // stop RAF, disconnect ResizeObserver
```

---

### cursor-fx

```ts
import { CursorFxPlugin, initCursorFx } from 'lombokanimate/cursor-fx';

const destroy = initCursorFx({
  shape:      'ring',    // 'circle' | 'dot' | 'ring' | 'cross' | 'custom'
  size:       24,
  color:      'var(--accent)',
  blend:      'difference',  // CSS mix-blend-mode
  lag:        0.15,          // lerp smoothness (higher = faster)
  trail:      3,             // ghost trail count
  trailOpacity: 0.4,
  hideNative: true,
});

destroy(); // cleanup

// Magnetic buttons — just add attribute, no extra JS:
// <button data-la-magnet="0.4">I'm magnetic</button>
```

---

### video-bg

```ts
import { VideoBgPlugin, initVideoBg } from 'lombokanimate/video-bg';

initVideoBg(el, {
  src:          'hero.mp4',
  srcWebm:      'hero.webm',
  poster:       'hero.jpg',
  loop:         true,
  muted:        true,
  playsinline:  true,
  overlay:      'rgba(0,0,0,0.4)',
  objectFit:    'cover',
  pauseOffscreen: true,
});
```

**Declarative:**
```html
<div data-la="video-bg" data-la-src="hero.mp4" data-la-poster="hero.jpg"
     data-la-overlay="rgba(0,0,0,0.4)">
  <div class="content">Overlay content</div>
</div>
```

---

### page-transitions

```ts
import { PageTransitionsPlugin, flip, flipAll, openModal, closeModal } from 'lombokanimate/page-transitions';

// Intercept links and animate page transitions
initPageTransitions({ effect: 'slide', duration: 400 });

// FLIP animation (record → update DOM → play)
const play = flip(el);
// ... DOM change ...
play();

// Batch FLIP
flipAll(elements, () => { /* DOM update */ }, { stagger: 30 });

// Modal
openModal(modalEl, { openEffect: 'zoom', duration: 300 });
closeModal(modalEl, { closeEffect: 'fade', duration: 250 });
```

---

### ecosystem

Bidirectional bridges with the Lombok suite:

```ts
import { EcosystemPlugin } from 'lombokanimate/ecosystem';

LA.use({
  name: 'ecosystem',
  install(core) {
    EcosystemPlugin.install(core, {
      charts:     { enterEffect: 'grow', enterDuration: 800 },
      tablesheet: { rowEnter: 'fade-right', stagger: 30 },
      qrcode:     { generateEffect: 'fade-scale', scanEffect: 'ring' },
      css:        { prefix: 'animate', autoInit: true },
    });
  },
});
```

| Event fired by library | What LA does |
|---|---|
| `lombok:chart:ready` | Animate bar/line/pie enter |
| `lombok:chart:update` | Flash on data change |
| `lombok:table:ready` | Row stagger-in |
| `lombok:table:sorted` | FLIP rows |
| `lombok:qr:generated` | fade-scale or pixel-reveal |
| `lombok:qr:scan-success` | bounce or checkmark pulse |

---

## Utils

All tree-shakeable, zero-dependency:

```ts
import {
  lerp, clamp, mapRange, round, dist2D, deg2rad, rad2deg,
  raf, rafDebounce, idle, nextPaint, wait,
  isVisible, scrollProgress, viewportOffset,
  prefersReducedMotion, onMotionPreferenceChange,
  reflow, parseDuration, getCSSVar, setCSSVars,
  lerpColor, hexToRgba,
} from 'lombokanimate/utils';

// Math
lerp(0, 100, 0.5)          // → 50
clamp(1.5, 0, 1)           // → 1
mapRange(50, 0, 100, 0, 1) // → 0.5
dist2D(0, 0, 3, 4)         // → 5

// RAF
const cancel = raf((ts, delta) => {
  x += delta * speed;
  return true; // keep running; return false to stop
});
cancel();

// DOM
reflow(el);                // force layout recalculation
await nextPaint();         // wait for next frame
await wait(300);           // wait 300ms

// Color
lerpColor('#ff0000', '#0000ff', 0.5) // → 'rgb(128,0,128)'
hexToRgba('#5D8EFF', 0.8)            // → 'rgba(93,142,255,0.8)'

// CSS vars
setCSSVars(el, { '--dur': '500ms', '--color': 'red' });
```

---

## React Hooks

```tsx
import {
  useScrollReveal, useParallax, useMagnetic,
  useCounter, useTypewriter, useScrollProgress, useTextSplit,
} from 'lombokanimate/react';

function HeroSection() {
  const titleRef = useTextSplit<HTMLHeadingElement>({ by: 'words', effect: 'fade-up', stagger: 60 });
  const count    = useCounter({ to: 12500, suffix: '+', separator: ',', duration: 2000 });
  const typed    = useTypewriter({ strings: ['Fast', 'Beautiful', 'Modular'] });
  const scrollPct = useScrollProgress(); // 0–1

  return (
    <section>
      <h1 ref={titleRef}>LombokAnimate</h1>
      <p>Downloads: {count}</p>
      <p>We build {typed}</p>
      <div style={{ width: `${scrollPct * 100}%` }} />
    </section>
  );
}
```

---

## Vue Composables

```vue
<script setup>
import {
  useScrollReveal, useParallax, useMagnetic,
  useCounter, useTypewriter, useScrollProgress,
} from 'lombokanimate/vue';

const { ref: heroRef } = useScrollReveal({ effect: 'fade-up', duration: 600 });
const count  = useCounter({ to: 9500, suffix: 'K', duration: 2000 });
const typed  = useTypewriter({ strings: ['Hello', 'World'] });
const scroll = useScrollProgress();
</script>

<template>
  <div :ref="heroRef">
    <p>{{ count }} — {{ typed }}</p>
    <progress :value="scroll" max="1" />
  </div>
</template>
```

---

## PHP Port

```php
use Lombok\Animate\LombokAnimate;

$la = new LombokAnimate();

// In your blade/twig/php template:
echo $la->styleTag(minify: true);
```

```html
<div <?= $la->reveal('fade-up', delay: 200) ?>>Reveal</div>
<span <?= $la->counter(1250, suffix: '+') ?>>1250+</span>
<div <?= $la->slider(autoplay: 4000) ?>>
  <div data-la-slide>...</div>
</div>

<!-- Critical CSS for above-the-fold (prevents FOUC): -->
<h1 <?= $la->criticalCSS('fade-up') ?>>Hero</h1>
```

---

## Python Port

```python
from lombok_animate import LombokAnimate

la = LombokAnimate()
```

**Jinja2 / Django templates:**
```html
<!-- In your template: -->
<style>{{ la.css()|safe }}</style>

<div {{ la.reveal('fade-up', delay=200)|safe }}>Reveal</div>
<span {{ la.counter(1250, suffix='+')|safe }}>1250+</span>
<span {{ la.typewriter(['Hello', 'World', 'LombokAnimate'])|safe }}></span>
<div {{ la.slider(autoplay=4000)|safe }}>
  <div data-la-slide>Slide 1</div>
</div>

{# Critical CSS to prevent FOUC: #}
<h1 {{ la.critical_css('fade-up')|safe }}>Hero</h1>
```

**FastAPI:**
```python
from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from lombok_animate import LombokAnimate

app = FastAPI()
la = LombokAnimate()

@app.get("/", response_class=HTMLResponse)
def index():
    return f"""
    <html>
      <head>{la.style_tag(minify=True)}</head>
      <body>
        <h1 {la.reveal('fade-up')}>Hello</h1>
        <script src="la.auto.min.js" defer></script>
      </body>
    </html>
    """
```

---

## Bundle Sizes

Measured from actual built dist files:

| Artifact | Raw | Gzipped |
|---|---|---|
| `core/index.js` | — | **2.8KB** |
| `modules/scroll-reveal.js` | — | 1.7KB |
| `modules/hero-slider.js` | — | 2.4KB |
| `modules/parallax.js` | — | 1.4KB |
| `modules/extras.js` (counter+typewriter+sequence) | — | 1.8KB |
| `plugins/cursor-fx.js` | — | 2.1KB |
| `plugins/ecosystem.js` | — | 2.3KB |
| `plugins/video-bg.js` | — | 1.4KB |
| **`la.auto.min.js`** (all standard modules, CDN) | 13KB | **4.9KB** |
| **`la.min.js`** (full suite, CDN) | 32KB | **10.1KB** |
| Typical selective bundle (core+reveal+counter+TW) | — | **~5.5KB** |

**GSAP core:** ~27KB gz. **AOS:** ~6KB gz. **Animate.css:** ~3KB (CSS only, no JS).
