# CGPA Calculator — Open-Source Academic Calculators for Engineering Students

[![Live Site](https://img.shields.io/badge/Live-cgpa--calculator.rajchandra.me-1f4e79)](https://cgpa-calculator.rajchandra.me/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20npm%20packages-0f6b54)](#quickstart-zero-npm-install)
[![Node Tests](https://img.shields.io/badge/Tests-node%3Atest%20(Node%2020%2B)-1f4e79)](#running-tests)
[![PRs Welcome](https://img.shields.io/badge/Student%20PRs-Welcome-1f4e79)](https://github.com/rajchandra3/cgpa-calculator/labels/good%20first%20issue)

Started in a VIT dorm room in **2017** (originally `vit_grades`) and used **1M+ times** over **9+ years**, **CGPA Calculator** is a fast, offline-capable, open-source suite of GPA, CGPA, Expected Course Marks, and Target CGPA planners for engineering students across **VIT**, **Anna University**, **KTU**, **SRMIST**, and **VTU**.

The entire codebase ships as **pure HTML, CSS, and native ES Modules with zero npm runtime dependencies and zero build step** — designed so any college student can clone the repo, understand how it works in 10 minutes, and ship real production improvements used by hundreds of thousands of peers.

- **Live App**: [cgpa-calculator.rajchandra.me](https://cgpa-calculator.rajchandra.me/)
- **Live Contributor Hall of Fame**: [cgpa-calculator.rajchandra.me/contributors/](https://cgpa-calculator.rajchandra.me/contributors/)
- **Open Beginner Tickets**: [`good first issue`](https://github.com/rajchandra3/cgpa-calculator/labels/good%20first%20issue) · [`help wanted`](https://github.com/rajchandra3/cgpa-calculator/labels/help%20wanted)

---

## Live Calculators

| University / Tool | Live Route | Highlights |
| --- | --- | --- |
| **VIT — Semester GPA** | [`/`](https://cgpa-calculator.rajchandra.me/) | 10-point FFCS grade & credit weights (`1`–`20` credits), live partial-row calc, `sessionStorage` drafts & Undo |
| **VIT — Quick CGPA** | [`/quick-cgpa/`](https://cgpa-calculator.rajchandra.me/quick-cgpa/) | Instant cumulative CGPA update with 1-click carry-forward from Semester GPA |
| **VIT — Expected Course Marks** | [`/expected-marks/`](https://cgpa-calculator.rajchandra.me/expected-marks/) | CAT-1, CAT-2, DA, Additional Learning, Lab & J-Comp weights + **Reverse FAT** (`Total you want` → required FAT marks) |
| **VIT — All-Semester CGPA** | [`/all-semester-cgpa/`](https://cgpa-calculator.rajchandra.me/all-semester-cgpa/) | Multi-semester (`1`–`12`) credit-weighted CGPA (`0`–`39` credits/sem) |
| **Target CGPA Planner (All Colleges)** | [`/target-cgpa/`](https://cgpa-calculator.rajchandra.me/target-cgpa/) | Required average GPA across remaining credits (`?uni=vit\|anna\|ktu\|srm\|vtu`) |
| **Anna University** | [`/college/anna-university.html`](https://cgpa-calculator.rajchandra.me/college/anna-university.html) | CBCS 10-point scale (`O` to `C`, `U / RA`), Semester GPA, Quick CGPA, All-Sem & Target CGPA |
| **KTU (APJ Abdul Kalam Tech Univ)** | [`/college/ktu.html`](https://cgpa-calculator.rajchandra.me/college/ktu.html) | Half-point grade scale (`S / O = 10` down to `P = 5.5`), SGPA, CGPA (`CGPA × 10` for 2015/2019/2024 B.Tech schemes) & Target CGPA |
| **SRMIST** | [`/college/srm.html`](https://cgpa-calculator.rajchandra.me/college/srm.html) | 10-point SRM credit grading (`O` to `C`, `F / Ab / I`), Semester GPA, CGPA & Target CGPA |
| **VTU** | [`/college/vtu.html`](https://cgpa-calculator.rajchandra.me/college/vtu.html) | 10-point scale for the 2021, 2022 & 2025 schemes (`O` to `P = 4`, `F / Ab`), SGPA, CGPA & Target CGPA |
| **MIT Manipal** | [`/college/manipal.html`](https://cgpa-calculator.rajchandra.me/college/manipal.html) | 2022 B.Tech 10-point scale (`A+` to `E = 5`, `F / I / DT = 0`, audit passes excluded), credits `1–4, 8, 12, 20`, SGPA, CGPA & Target CGPA |

---

## Shipped by Student Contributors

Every merged contributor is credited here and live on **[cgpa-calculator.rajchandra.me/contributors/](https://cgpa-calculator.rajchandra.me/contributors/)** so you can link your production work directly on your resume, GitHub profile, or internship applications.

| Contributor | Merged PRs | What They Shipped to Production |
| --- | --- | --- |
| **[@MingTao-James](https://github.com/MingTao-James)** | [#42](https://github.com/rajchandra3/cgpa-calculator/pull/42) | Added the **MIT Manipal** 2022 B.Tech calculator (`/college/manipal.html`, `manifest/manipal.json`, `universities.js?v=2`), backed by MAHE academic regulations (`A+` to `E = 5`, `F / I / DT = 0`, audit passes excluded, no percentage conversion), plus unit tests and offline/sitemap wiring |
| **[@an-shi](https://github.com/an-shi)** | [#40](https://github.com/rajchandra3/cgpa-calculator/pull/40) | Added official KTU B.Tech percentage conversion (`CGPA × 10` from the displayed two-decimal CGPA) for the 2015, 2019, and 2024 schemes on Quick CGPA & All-Sem CGPA (`calculateKtuPercentage`), with regulation citations (`U.O. 1867/2023/KTU`, `U.O. 1584/2023/KTU`, 2024 R9.4/R9.5) synced across KTU FAQ & JSON-LD |
| **[@BillKindCode](https://github.com/BillKindCode)** | [#41](https://github.com/rajchandra3/cgpa-calculator/pull/41), [#43](https://github.com/rajchandra3/cgpa-calculator/pull/43) | Linked all 12 college calculator mode tabs (Anna University, KTU, SRMIST, VTU) to their `role="tabpanel"` sections via `aria-controls`, and kept college tab focus in sync with browser Back/Forward (`popstate`) when focus is inside the tablist |
| **[@xeyynon](https://github.com/xeyynon)** (Surya Pratik) | [#31](https://github.com/rajchandra3/cgpa-calculator/pull/31), [#37](https://github.com/rajchandra3/cgpa-calculator/pull/37), [#39](https://github.com/rajchandra3/cgpa-calculator/pull/39) | Fixed IEEE-754 half-up GPA rounding (`roundToTwo`) and exact-`10.00` Target CGPA boundaries; added **Reverse FAT** (`calculateRequiredFat`), optional `/50` raw CAT marks mode (`× 0.3`), the VTU calculator (`/college/vtu.html`), per-college `?uni=` routing & Target CGPA tabs, `39`-credit All-Semester parity, and per-tab `sessionStorage` drafts with Reset/row-remove Undo |
| **[@Saad07Khan](https://github.com/Saad07Khan)** | [#30](https://github.com/rajchandra3/cgpa-calculator/pull/30) | Built the zero-CLS unfilled ad-slot collapse observer (`src/js/ad-slot-collapse.js`) with scroll-anchoring protection and unit tests so pages never jump while reading or typing |
| **[@Nikhila-Dhevi-R](https://github.com/Nikhila-Dhevi-R)** | [#26](https://github.com/rajchandra3/cgpa-calculator/pull/26), [#27](https://github.com/rajchandra3/cgpa-calculator/pull/27) | Prefix-scoped Service Worker activation cleanup (`cgpa-calculator-*`) + tests, and built the `<= 360px` stacked mobile row layout so narrow-phone dropdowns stay readable at `16px` without iOS Safari auto-zoom |

> Want your name here? Check out [`good first issue`](https://github.com/rajchandra3/cgpa-calculator/labels/good%20first%20issue) or [propose your university's grading scale](https://github.com/rajchandra3/cgpa-calculator/issues/new?template=new_university.yml)!

---

## Quickstart (Zero `npm install`)

You only need **Python 3** (or any static file server) to preview in the browser, and **Node.js 20+** to run the built-in test runner:

```bash
git clone https://github.com/rajchandra3/cgpa-calculator.git
cd cgpa-calculator

# 1. Start a local static server (no build step, no npm install)
python3 -m http.server 8080 --bind 127.0.0.1
# Open http://127.0.0.1:8080/ (add ?ads=preview to inspect ad slot wireframes locally)
```

### Running Tests

```bash
# Run the full unit, math, DOM-contract, accessibility & coverage suite
node --test --experimental-test-coverage test/*.test.mjs
```

---

## Ways Students Can Contribute

1. **Add Your University Calculator** — Studying at Manipal (MIT), BITS Pilani, JNTU, Mumbai University, an NIT, or an IIIT? [Open a New University Calculator issue](https://github.com/rajchandra3/cgpa-calculator/issues/new?template=new_university.yml) with your official academic regulations PDF and add your college scale to `src/js/universities.js` + `college/<slug>.html`.
2. **Pick Up a [`good first issue`](https://github.com/rajchandra3/cgpa-calculator/labels/good%20first%20issue)** — Self-contained enhancements like cross-browser and screen-reader accessibility polish.
3. **Keep University Regulations Accurate** — If your college updates credit weights or grading rules for a new batch, [report a Grade Scale Update](https://github.com/rajchandra3/cgpa-calculator/issues/new?template=grade_scale_update.yml).
4. **Build With or Without AI Coding Agents** — Read **[CONTRIBUTING.md](./CONTRIBUTING.md)** for our human contributor guide, and point Claude Code, Codex, Gemini / Antigravity, Copilot, or Cursor at **[AGENTS.md](./AGENTS.md)** (`CLAUDE.md`) so it follows every cache-busting and DOM-safety contract automatically.

---

## Repository Structure

```text
cgpa-calculator/
├── index.html                  # VIT Semester GPA Calculator (/)
├── quick-cgpa/index.html       # VIT Quick CGPA (/quick-cgpa/)
├── expected-marks/index.html   # VIT Expected Marks + Reverse FAT (/expected-marks/)
├── all-semester-cgpa/          # VIT All-Semester CGPA (/all-semester-cgpa/)
├── target-cgpa/index.html      # Multi-university Target CGPA Planner (/target-cgpa/?uni=...)
├── college/                    # Anna University, KTU, SRMIST & VTU calculators
├── contributors/index.html     # Live Open-Source Student Contributors Hall of Fame
├── legacy/                     # Classic VIT v1 UI snapshot (/legacy/)
├── src/
│   ├── css/app.css             # Unlayered light-dark() design tokens & responsive layout
│   └── js/
│       ├── universities.js     # Frozen university grade scales & credit weights
│       ├── math.js             # Pure GPA/CGPA/FAT calculation & validation functions
│       ├── app.js              # Accessible DOM controller, drafts, Undo & navigation
│       ├── promos.js           # Declarative student recommendation engine
│       ├── color-tile-funnel.js# Two Minute Break study-break arcade shelf
│       ├── ads-manager.js      # Lazy & action-unlocked display ad controller
│       ├── ad-slot-collapse.js # Zero-CLS unfilled ad collapse observer
│       └── analytics.js        # Privacy-safe GA4 & Mixpanel telemetry wrapper
├── serviceWorker.js            # Offline PWA precache & stale-while-revalidate router
└── test/*.test.mjs             # Zero-dependency Node 20+ unit & DOM-contract tests
```

---

## Community Discussions & Announcements

- [Announcements (`Discussion #10`)](https://github.com/rajchandra3/cgpa-calculator/discussions/10)
- [VIT Discussions (`Discussion #5`)](https://github.com/rajchandra3/cgpa-calculator/discussions/5)
- [Anna University Discussions (`Discussion #6`)](https://github.com/rajchandra3/cgpa-calculator/discussions/6)
- [KTU Discussions (`Discussion #7`)](https://github.com/rajchandra3/cgpa-calculator/discussions/7)
- [SRMIST Discussions (`Discussion #8`)](https://github.com/rajchandra3/cgpa-calculator/discussions/8)
- [VTU Discussions (`Discussion #38`)](https://github.com/rajchandra3/cgpa-calculator/discussions/38)

Created in 2017 by **[Raj Chandra](https://rajchandra.me)** and improved alongside open-source student contributors across India.
