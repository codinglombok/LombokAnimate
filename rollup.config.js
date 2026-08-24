/**
 * Rollup build config for LombokAnimate
 * Outputs:
 *   dist/la.esm.js      — ES module (tree-shakeable)
 *   dist/la.cjs         — CommonJS
 *   dist/la.min.js      — UMD (CDN, iife, global LA)
 *   dist/la.auto.min.js — UMD auto-bundle (all standard modules, CDN one-liner)
 *   dist/modules/*.js   — Individual module ESM files
 *   dist/plugins/*.js   — Individual plugin ESM files
 */
import typescript from '@rollup/plugin-typescript';
import { terser } from 'rollup-plugin-terser';

const tscPlugin = typescript({ tsconfig: './tsconfig.json' });
const minify = terser({
  compress: { passes: 3, unsafe_math: true },
  mangle: { properties: { regex: /^_/ } }, // mangle private-ish props
  format: { comments: false },
});

const BANNER = `/* LombokAnimate v0.1.0 | Apache-2.0 | github.com/codinglombok/LombokAnimate | npm:lombokanimate */`;

/** @type {import('rollup').RollupOptions[]} */
export default [
  // Core ESM (tree-shakeable)
  {
    input: 'src/index.ts',
    output: [
      {
        file: 'dist/la.esm.js',
        format: 'es',
        banner: BANNER,
        sourcemap: true,
      },
      {
        file: 'dist/la.cjs',
        format: 'cjs',
        banner: BANNER,
        sourcemap: true,
      },
    ],
    plugins: [tscPlugin],
    external: [], // zero deps
  },

  // UMD bundle (CDN core, minified)
  {
    input: 'src/index.ts',
    output: {
      file: 'dist/la.min.js',
      format: 'iife',
      name: 'LA',
      banner: BANNER,
      sourcemap: false,
    },
    plugins: [tscPlugin, minify],
  },

  // Auto-bundle (CDN drop-in, all standard modules)
  {
    input: 'src/auto.ts',
    output: {
      file: 'dist/la.auto.min.js',
      format: 'iife',
      name: '__LA_AUTO__',
      banner: BANNER,
      sourcemap: false,
    },
    plugins: [tscPlugin, minify],
  },

  // Individual module files for selective import
  ...[
    'src/modules/scroll-reveal.ts',
    'src/modules/hero-slider.ts',
    'src/modules/parallax.ts',
    'src/modules/extras.ts',
    'src/plugins/video-bg.ts',
    'src/plugins/cursor-fx.ts',
    'src/plugins/ecosystem.ts',
    'src/core/index.ts',
  ].map((input) => ({
    input,
    output: {
      file: input.replace('src/', 'dist/').replace('.ts', '.js'),
      format: 'es',
      sourcemap: true,
    },
    plugins: [tscPlugin],
    external: [/^\.\.\/core/, /^\.\.\/modules/],
  })),
];
