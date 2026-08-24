# Contributing to LombokAnimate

> Thank you for considering a contribution. This guide covers setup, coding standards, testing, and the PR process.

## Table of Contents

- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Adding a New Module](#adding-a-new-module)
- [Coding Standards](#coding-standards)
- [Testing](#testing)
- [Size Budget](#size-budget)
- [Pull Request Process](#pull-request-process)
- [Issue Reporting](#issue-reporting)

---

## Development Setup

```bash
git clone https://github.com/codinglombok/LombokAnimate.git
cd LombokAnimate

# Install JS dev dependencies
npm install

# Run tests
npm test               # vitest (JS/TS)
python3 -m pytest      # Python port
php tests/LombokAnimateTest.php  # PHP port (requires php-cli)

# TypeScript typecheck
npm run typecheck

# Build dist/
npm run build

# Interactive demo
open examples/demo.html
```

**Requirements:**
- Node.js 18+
- TypeScript 5.4+ (installed via npm)
- Python 3.10+ (for Python port tests)
- PHP 8.1+ with `php-mbstring` (for PHP port tests, optional)

---

## Project Structure

```
LombokAnimate/
├── src/
│   ├── core/              ← shared RAF scheduler, IO pool, easing engine
│   ├── modules/           ← opt-in animation modules (~0.6–2.4KB each)
│   ├── plugins/           ← opt-in plugins (heavier, optional features)
│   ├── utils/             ← tree-shakeable utility functions
│   ├── react.ts           ← React 18+ hooks adapter
│   ├── vue.ts             ← Vue 3 composables adapter
│   ├── polyfills.ts       ← browser API polyfills
│   ├── auto.ts            ← CDN auto-bundle entry point
│   ├── index.ts           ← main ESM export
│   ├── LombokAnimate.php  ← PHP server-side port
│   └── lombok_animate.py  ← Python server-side port
├── tests/
│   ├── core.test.ts
│   ├── modules.test.ts
│   ├── newmodules.test.ts
│   ├── test_lombok_animate.py
│   └── LombokAnimateTest.php
├── docs/
│   ├── API.md             ← public API reference
│   ├── ROADMAP.md         ← public roadmap + architecture diagram
│   └── internal/          ← NOT published (see .gitignore)
├── examples/
│   └── demo.html          ← interactive live demo
└── dist/                  ← generated build output (not in git)
```

---

## Adding a New Module

Every new animation feature goes into `src/modules/` or `src/plugins/`.

### 1. Create the module file

```ts
// src/modules/my-feature.ts

import type { ModuleDefinition } from '../core/index.js';
import { getLA } from '../core/index.js';

export interface MyFeatureOptions {
  speed?: number;
}

export function initMyFeature(el: HTMLElement, opts: MyFeatureOptions = {}): void {
  const core = getLA();
  if (core.reducedMotion) return; // always respect reduced motion

  // your animation logic here
}

export const MyFeatureModule: ModuleDefinition = {
  name: 'my-feature',
  selector: '[data-la="my-feature"]',  // auto-init on data-la="my-feature"
  init(el: Element, options: Record<string, unknown>) {
    initMyFeature(el as HTMLElement, options as MyFeatureOptions);
  },
};

export default MyFeatureModule;
```

### 2. Export from index.ts

```ts
// src/index.ts — add:
export { default as MyFeatureModule, initMyFeature } from './modules/my-feature.js';
export type { MyFeatureOptions } from './modules/my-feature.js';
```

### 3. Add to rollup.config.js

```js
// In the individual module files array:
'src/modules/my-feature.ts',
```

### 4. Write tests (required — no PR merged without tests)

```ts
// tests/modules.test.ts or a new file
describe('MyFeature', () => {
  it('does not crash', () => {
    const el = document.createElement('div');
    expect(() => initMyFeature(el, { speed: 1 })).not.toThrow();
  });
  // minimum 80% branch coverage
});
```

### 5. Document in docs/API.md

Add a section under the appropriate heading in `docs/API.md`.

### Checklist before submitting
- [ ] `prefers-reduced-motion` respected (return early if `core.reducedMotion`)
- [ ] No `innerHTML` from user-controlled data
- [ ] Cleanup on `destroy()` — remove event listeners, cancel RAF, disconnect observers
- [ ] `data-la="name"` declarative HTML works
- [ ] Tests written with ≥ 80% branch coverage
- [ ] `npm run typecheck` passes (0 errors)
- [ ] `npm run build` passes without size regression
- [ ] `docs/API.md` entry added

---

## Coding Standards

### TypeScript
- **Strict mode** enforced: `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`
- No `any` casts without a comment explaining why
- Always handle the `undefined` case for indexed array access
- No `eval`, no `new Function`, no `innerHTML` from user data
- Every exported function needs a JSDoc comment

### Naming
- Module files: `kebab-case.ts`
- Exported classes/types: `PascalCase`
- Exported functions: `camelCase`
- CSS custom properties set by modules: `--la-*` prefix
- `data-la-*` attributes: kebab-case

### CSS / DOM
- Use `will-change: transform` only on elements actually animating
- Always use `transform` over positional properties (left/top) for animations
- Avoid forced reflows inside animation loops — read then write, never interleave
- Use `pointer-events: none` on decorative animation elements

### Commit messages
Follow [Conventional Commits](https://www.conventionalcommits.org/):
```
feat(morph): add cubic-bezier easing per-step support
fix(counter): default separator should be '' not ','
docs(api): add scroll-progress scrubAnimation example
test(text-split): add stagger reverse order test
chore(deps): upgrade typescript to 5.5
```

---

## Testing

### JS/TS tests (vitest + jsdom)

```bash
npm test                  # run all tests once
npm run test:watch        # watch mode
```

All browser APIs must be mocked — tests run in jsdom, not a real browser. Check existing test files for the standard mock setup (IntersectionObserver, ResizeObserver, matchMedia, requestAnimationFrame).

**Coverage expectations:**
- Core: 95%+
- Modules: 80%+
- Plugins: 70%+
- Utils: 90%+

### Python tests

```bash
python3 -m pytest tests/test_lombok_animate.py -v
```

### PHP tests

```bash
php tests/LombokAnimateTest.php
```

Requires `php-cli` and `php-mbstring`. No PHPUnit — uses the assertion API directly.

---

## Size Budget

This is a **hard constraint** enforced on every PR:

| Bundle | Current | Maximum |
|---|---|---|
| `core` gz | 2.8KB | **3.0KB** |
| `la.auto.min.js` gz | 4.9KB | **5.5KB** |
| `la.min.js` gz | 10.1KB | **12KB** |
| Any single module gz | ≤ 2.4KB | **3.0KB** |

Check your impact before submitting:

```bash
npm run build
node -e "
const {gzipSync}=require('zlib'),{readFileSync}=require('fs');
const gz=f=>gzipSync(readFileSync(f)).length;
console.log('auto:', (gz('dist/la.auto.min.js')/1024).toFixed(1)+'KB');
console.log('full:', (gz('dist/la.min.js')/1024).toFixed(1)+'KB');
"
```

PRs that exceed the budget need a maintainer sign-off with justification.

---

## Pull Request Process

1. **Fork** the repo and create a feature branch: `git checkout -b feat/my-feature`
2. **Make changes** following the standards above
3. **Run the full test suite** — all must pass:
   ```bash
   npm test && npm run typecheck && python3 -m pytest
   ```
4. **Check sizes** — no budget violations
5. **Update docs** — `docs/API.md` and `CHANGELOG.md`
6. **Open a PR** against `main`
7. **PR description** must include:
   - What the change does
   - Bundle size impact (before/after gz)
   - Test coverage added
   - Browser/platform tested

### Review checklist (for maintainers)

- [ ] Tests pass in CI
- [ ] TypeScript strict — 0 errors
- [ ] Size budget not exceeded
- [ ] No security issues (innerHTML, eval, new Function)
- [ ] prefers-reduced-motion respected
- [ ] ARIA/accessibility considered
- [ ] docs/API.md updated
- [ ] CHANGELOG.md entry added

---

## Issue Reporting

**Bug reports:** include browser, OS, LombokAnimate version, minimal reproduction case.

**Feature requests:** describe the use case, not just the API. If it fits an existing module, open a PR instead.

**Security issues:** do NOT open a public issue. Email `security@codinglombok.com` with details.

---

## License

By contributing, you agree your code will be licensed under [Apache 2.0](../LICENSE).
