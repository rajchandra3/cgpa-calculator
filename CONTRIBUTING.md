# Contributing to CGPA Calculator

Thank you for helping improve **CGPA Calculator** (`cgpa-calculator.rajchandra.me`)! This project is open source and used by students across VIT, Anna University, KTU, SRMIST, and VTU.

> **Using an AI coding agent** (Claude Code, Codex, Gemini / Antigravity, Copilot, Cursor)? Point it at **[AGENTS.md](./AGENTS.md)** first — it documents every file contract, cache-buster rule, and test invariant enforced by this repository.

---

## Architecture Overview

This repository is intentionally **zero-build and zero-npm-dependency**:

- **ES Modules (`src/js/`)**:
  - `universities.js` — grade-point & credit scales (`vit`, `anna`, `ktu`, `srm`, `vtu`)
  - `math.js` — pure GPA, Quick CGPA, Expected Marks, All-Semester CGPA, and Target CGPA math/validation
  - `app.js` — accessible DOM controller, live calculation, carry-forward prefill, Giscus comments, and PWA hooks
  - `promos.js` — declarative student recommendation banner rules
  - `ads-manager.js` — lazy/action-unlocked display ad slot manager
  - `analytics.js` — GA4 & Mixpanel telemetry wrapper
- **Styles (`src/css/app.css`)**: Unlayered CSS loaded after `/src/css/vendor/pico.min.css` using CSS `light-dark(...)` tokens. Never wrap `app.css` in `@layer` blocks.
- **Pages**:
  - VIT multi-page calculators: `index.html` (`/`), `quick-cgpa/index.html`, `expected-marks/index.html`, `all-semester-cgpa/index.html`, `target-cgpa/index.html`
  - University pages: `college/anna-university.html`, `college/ktu.html`, `college/srm.html`, `college/vtu.html`
  - Classic VIT v1 UI snapshot: `legacy/`
  - Offline PWA cache: `serviceWorker.js` & `manifest/*.json`

---

## Running Locally

No `npm install` or bundler is required. Serve the repository root over HTTP using any static server:

```bash
python3 -m http.server 8080
# or
npx serve .
```

Then open `http://localhost:8080/` (append `?ads=preview` to inspect ad slot wireframes locally without loading AdSense scripts).

---

## Running Tests (Required Before Opening a PR)

Tests use Node's built-in test runner (`node:test`, Node 20+):

```bash
node --test --experimental-test-coverage test/*.test.mjs
```

All tests in `test/*.test.mjs` must pass with **0 failures** before submitting a pull request.

---

## Cache-Busting & Service Worker Checklist

Because assets are cached via Cloudflare and `serviceWorker.js` (stale-while-revalidate), whenever you modify a versioned CSS or JS file:

1. Increment its `?v=<N>` query parameter across **all** HTML pages (`index.html`, `quick-cgpa/index.html`, `expected-marks/index.html`, `all-semester-cgpa/index.html`, `target-cgpa/index.html`, `college/*.html`, `sitemap.html`, and `legacy/index.html` when applicable).
2. Increment `CACHE_NAME` (`'cgpa-calculator-v<N>'`) and update the matching URL in `PRECACHE_URLS` inside `serviceWorker.js`.
3. Update the matching version assertions in `test/app-structure.test.mjs` (both the `serviceWorker.js` test and the per-page HTML contract loop) and `test/service-worker.test.mjs` if needed, then re-run `node --test test/*.test.mjs`.

---

## UI, Accessibility & Security Guidelines

- **Responsive & Theme Checks**: Test UI changes across `320×568` (narrow mobile), `375×812` (mobile), `768×1024` (tablet), and `1440×900` (desktop) in both **Light** and **Dark** themes. Ensure `0px` horizontal overflow and verify dropdown/input text does not clip at `320px`.
- **Single-Column Course/Semester Rows**: Keep `.row-list` single-column across all viewports.
- **Safe DOM Construction**: Always use `document.createElement`, `setAttribute`, `textContent`, and `replaceChildren`. **Never** use `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`, `eval`, or blocking `alert` / `confirm` / `prompt` dialogs.
- **FAQ & JSON-LD Parity**: If you edit any visible `<details class="faq-item">` answer on an HTML page, update the matching `FAQPage` JSON-LD `acceptedAnswer.text` in `<head>` so they match 1:1 (enforced by `test/app-structure.test.mjs`).
- **Grade / Credit Scale Changes**: Include a link to the official university academic regulations in your PR description and add unit tests in `test/math.test.mjs`.

---

## Contributor Recognition & Attribution

Every contributor whose Pull Request is merged to `main` is permanently credited in:

1. **[`README.md`](./README.md)** under **Shipped by Student Contributors** (with your GitHub handle, merged PR link, and a summary of what you shipped).
2. **Live on [cgpa-calculator.rajchandra.me/contributors/](https://cgpa-calculator.rajchandra.me/contributors/)** and in the right-rail **Contribute** card across calculator pages — giving you a public, verifiable production link for your resume, portfolio, or LinkedIn.

You are welcome to include your entry in `README.md` and `contributors/index.html` as part of your PR, or the maintainer will add it when merging!
