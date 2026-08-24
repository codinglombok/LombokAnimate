/**
 * LombokAnimate — main entry point
 *
 * Re-exports everything for ESM tree-shaking.
 * For CDN use, import the pre-built bundles in /dist/.
 *
 * @example Minimal (core only — 4KB):
 *   import { createLA } from 'lombokanimate';
 *
 * @example Kitchen sink:
 *   import LA, { ScrollRevealModule, HeroSliderModule } from 'lombokanimate';
 *   LA.use(ScrollRevealModule).use(HeroSliderModule).init();
 *
 * @example CDN (UMD):
 *   <script src="https://cdn.jsdelivr.net/npm/lombokanimate/dist/la.min.js"></script>
 *   <script>
 *     LA.use(LA.ScrollReveal).use(LA.HeroSlider).init();
 *   </script>
 *
 * @example CDN (ESM module):
 *   <script type="module">
 *     import LA, { ScrollRevealModule } from 'https://cdn.jsdelivr.net/npm/lombokanimate/dist/la.esm.js';
 *     LA.use(ScrollRevealModule).init();
 *   </script>
 *
 * @example Declarative HTML only (no JS required for basic use):
 *   <script src="la.auto.min.js"></script>
 *   <!-- data-la="reveal" data-la-effect="fade-up" just works -->
 */

// Core
export { createLA, getLA, LACore, Easing } from './core/index.js';
export type { LAConfig, EasingFn, AnimationTask, ModuleDefinition, PluginDefinition } from './core/index.js';

// Modules
export { default as ScrollRevealModule, initReveal, initRevealAll } from './modules/scroll-reveal.js';
export type { RevealOptions } from './modules/scroll-reveal.js';

export { default as HeroSliderModule, initSlider } from './modules/hero-slider.js';
export type { SliderOptions } from './modules/hero-slider.js';

export { default as ParallaxModule, initParallax, destroyParallax } from './modules/parallax.js';
export type { ParallaxOptions } from './modules/parallax.js';

export {
  CounterModule, initCounter,
  TypewriterModule, initTypewriter,
  SequenceModule, sequence,
} from './modules/extras.js';
export type { CounterOptions, TypewriterOptions, SequenceStep, SequenceOptions, SequenceController } from './modules/extras.js';

// Plugins
export { default as VideoBgPlugin, initVideoBg } from './plugins/video-bg.js';
export type { VideoBgOptions } from './plugins/video-bg.js';

export { default as CursorFxPlugin, initCursorFx } from './plugins/cursor-fx.js';
export type { CursorFxOptions } from './plugins/cursor-fx.js';

export { EcosystemPlugin, bridgeCSS, bridgeCharts, bridgeTablesheet, bridgeQRCode } from './plugins/ecosystem.js';
export type { EcosystemOptions } from './plugins/ecosystem.js';

// Default export: singleton instance (auto-created on first import)
import { getLA } from './core/index.js';
export default getLA();

// New modules (v0.2.0)
export { default as TextSplitModule, splitText, animateSplit } from './modules/text-split.js';
export type { SplitOptions, SplitResult, SplitBy, SplitEffect, AnimateSplitOptions } from './modules/text-split.js';

export { default as ScrollProgressModule, watchScrollProgress, watchElementProgress, createProgressBar, scrubAnimation, stickyProgress } from './modules/scroll-progress.js';
export type { ProgressBarOptions, ElementProgressOptions, ScrubOptions } from './modules/scroll-progress.js';

export { default as MagneticModule, initMagnetic, initMagneticAll } from './modules/magnetic.js';
export type { MagneticOptions } from './modules/magnetic.js';
