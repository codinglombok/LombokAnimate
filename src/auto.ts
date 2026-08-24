/**
 * LombokAnimate — auto bundle (CDN one-liner)
 *
 * Drop this in and every [data-la="*"] element animates automatically.
 * No JS configuration required for standard use cases.
 *
 *   <script src="la.auto.min.js" defer></script>
 *
 * Includes: core + scroll-reveal + hero-slider + parallax + counter + typewriter
 * Bundle size: ~9KB gzipped
 *
 * Override config via window.LA_CONFIG before script loads:
 *   <script>window.LA_CONFIG = { rootMargin: '0px 0px -20% 0px', durationScale: 0.8 };</script>
 */

import { createLA } from './core/index.js';
import ScrollRevealModule from './modules/scroll-reveal.js';
import HeroSliderModule from './modules/hero-slider.js';
import ParallaxModule from './modules/parallax.js';
import { CounterModule, TypewriterModule } from './modules/extras.js';

// Allow config from window
const config = (typeof window !== 'undefined' && (window as any).LA_CONFIG) ?? {};

const LA = createLA(config);

LA.use(ScrollRevealModule)
  .use(HeroSliderModule)
  .use(ParallaxModule)
  .use(CounterModule)
  .use(TypewriterModule);

// Init on DOMContentLoaded or immediately if already loaded
function boot(): void {
  LA.init();
  // Expose global for imperative access
  (window as any).LA = LA;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

export default LA;
