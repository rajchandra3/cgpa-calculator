# AGENTS.md — AI Coding Agent Guide

Instructions for AI coding agents (Claude Code, OpenAI Codex, Google Antigravity / Gemini CLI, GitHub Copilot, Cursor, Windsurf, etc.) working in `cgpa-calculator`.

Read this file and `CONTRIBUTING.md` before modifying any code.

---

## 1. Repository Architecture (Zero-Build, Zero-Dependency)

- **No bundler, no transpiler, no npm runtime dependencies**: Everything ships directly as static HTML, CSS, and native browser ES modules. Do **not** introduce `package.json` dependencies, TypeScript, Tailwind, or build tools unless explicitly requested by the maintainer.
- **Key source paths**:
  - `src/js/universities.js` — frozen university grade scales & credit weights (`vit`, `anna`, `ktu`, `srm`, `vtu`)
  - `src/js/math.js` — pure calculation & validation functions (`calculateGpa`, `calculateQuickCgpa`, `calculateExpectedMarks`, `calculateRequiredFat`, `calculateAllSemCgpa`, `calculateTargetCgpa`)
  - `src/js/app.js` — accessible DOM controller, live calculation, query carry-forward prefill, Giscus comments, PWA install/share
  - `src/js/promos.js` — declarative student promo rules (`isSafeHttpUrl` enforced)
  - `src/js/ads-manager.js` — sole module permitted to touch AdSense (`adsbygoogle`) in the 2.0 UI
  - `src/js/analytics.js` — GA4 & Mixpanel telemetry wrapper (`window.track`)
  - `src/css/app.css` — unlayered stylesheet loaded after `/src/css/vendor/pico.min.css`
  - `index.html`, `quick-cgpa/index.html`, `expected-marks/index.html`, `all-semester-cgpa/index.html`, `target-cgpa/index.html` — VIT multi-page calculator routes
  - `college/anna-university.html`, `college/ktu.html`, `college/srm.html`, `college/vtu.html` — university-specific calculator pages
  - `legacy/` — isolated VIT Classic v1 UI snapshot (`noindex, follow`)
  - `serviceWorker.js` — offline precache + stale-while-revalidate / network-first router

---

## 2. Commands

```bash
# Run full unit, DOM-contract, security & coverage suite (Node 20+, zero install)
node --test --experimental-test-coverage test/*.test.mjs

# Serve locally for browser/responsive verification
python3 -m http.server 8080
# Tip: open http://localhost:8080/?ads=preview to inspect ad wireframes without loading AdSense
```

Every PR **must** pass `node --test test/*.test.mjs` with **0 failures** and preserve ~100% coverage on `src/js/math.js`, `src/js/universities.js`, `src/js/promos.js`, and `src/js/ads-manager.js`.

---

## 3. Mandatory Cache-Busting Synchronization

Whenever you edit a versioned static asset (`src/css/app.css`, `src/js/app.js`, `src/js/analytics.js`, `src/js/ads-manager.js`, or `legacy/js/legacy.js`), update **all four** places in the same commit:

1. **HTML references**: Bump `?v=<N>` across **all** referencing HTML files (`index.html`, `quick-cgpa/index.html`, `expected-marks/index.html`, `all-semester-cgpa/index.html`, `target-cgpa/index.html`, `college/anna-university.html`, `college/ktu.html`, `college/srm.html`, `college/vtu.html`, `sitemap.html`, and `legacy/index.html` if applicable — check both `<link rel="modulepreload">` and `<script>`).
2. **`serviceWorker.js`**: Increment `CACHE_NAME` (`'cgpa-calculator-v<N>'`) and update the matching versioned entry in `PRECACHE_URLS`. Keep cache deletion scoped to `key.startsWith('cgpa-calculator-')`.
3. **`test/app-structure.test.mjs`**: Update **both** the `serviceWorker.js` precache test (near top of file) **and** the per-page HTML contract loop (`for (const page of pages)`).
4. **Re-run `node --test test/*.test.mjs`** to confirm nothing missed a version bump.

---

## 4. Non-Negotiable Code & UI Invariants

`test/app-structure.test.mjs` enforces strict architectural, accessibility, and security invariants. Never violate these:

- **Safe DOM Sinks Only**: Build and update DOM strictly via `document.createElement`, `setAttribute`, `textContent`, `appendChild`, and `replaceChildren`. **Never** use `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`, `eval`, `alert`, `confirm`, or `prompt`.
- **Numeric `0` vs Blank Inputs**: Keep empty `<option value="">` distinct from `0`-point grades (`F`, `N`, `U / RA`, `Ab`). Always validate optional numeric inputs (`Lab`, `J-Component`, `Additional Learning`) via `parseOptionalNumber(val) !== null` — never JS truthiness (`if (val)` fails when a student scores `0`).
- **Unlayered CSS & Single Theme Source**:
  - Never wrap rules in `src/css/app.css` inside `@layer` (unlayered `pico.min.css` overrides layered rules).
  - Use CSS `light-dark(...)` and `:root[data-theme="light" | "dark"]` tokens — never add `@media (prefers-color-scheme: dark)` overrides that leak into explicit Light mode.
  - Keep `Google Sans` at weights `400` and `500` only (`font-weight: 700` is disallowed).
  - Keep desktop sidebars (`.workspace-left`, `.workspace-right`) non-sticky (`position: static`).
- **Responsive & `320px` Narrow-Screen Check**:
  - Keep `.row-list` strictly single-column across all viewports.
  - Verify changes at `320×568`, `375×812`, `768×1024`, and `1440×900` in both Light and Dark themes: confirm `document.documentElement.scrollWidth <= window.innerWidth` (`0px` overflow) and confirm `<select>` / `<input>` labels and placeholders (`"Choose grade"`, `"Credits"`, etc.) do **not** clip at `320px`.
- **1:1 FAQ & JSON-LD Parity**: Every page's visible `<details class="faq-item"><summary>...</summary><p>...</p></details>` answers must match its `<script type="application/ld+json">` `FAQPage` `acceptedAnswer.text` entries 1:1.
- **Ad & Analytics Boundaries**:
  - Direct AdSense logic (`adsbygoogle`, `pagead2`) belongs **only** in `src/js/ads-manager.js` (and `legacy/js/legacy.js` for `/legacy/`).
  - Never place `.ad-slot` containers inside `<form>`, `.calculator-shell`, or `#comments-section`, and never enable Auto Ads (`enable_page_level_ads`).
- **Surgical Diffs**: Touch only files required for the task. Do not reformat unrelated files or refactor adjacent working code.
