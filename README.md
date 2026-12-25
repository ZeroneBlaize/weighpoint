# weighpoint

![weighpoint — Local-first decision sensitivity matrix, tornado chart & Git-ready ADR studio](docs/social-preview.png)

**Local-first weighted decision matrix with analytical rank-reversal sensitivity tornado chart, pre-mortem assumption stress-test, and Git-ready `ADR-001.md` export.**

[Launch Live App](https://zeroneblaize.github.io/weighpoint/) · [Security Policy](SECURITY.md) · [Credits](CREDITS.md)

---

## Why `weighpoint`?

Spreadsheets hide decision fragility. When engineering teams evaluate architectures or vendors in a weighted table, it is easy to tune weights until a favorite wins — without seeing that a `15%` shift in a single weight flips `#1` and `#2`, or forgetting to record what signal should trigger a revisit six months later.

`weighpoint` turns high-stakes technical trade-offs into **auditable, stress-tested Architecture Decision Records** 100% locally in your browser:

- **Exact Analytical Rank-Reversal Solver** — solves directly for the exact weight perturbation where `#2` overtakes `#1` on every criterion and classifies the decision as `ROBUST`, `MODERATE`, or `FRAGILE`.
- **"Freeze Weights Before Scoring" Anti-Bias Mode** — lock criterion weights with a UTC timestamp before scoring options, and record weight-governance status directly in exported `ADR-001.md`.
- **Live SVG Sensitivity Tornado Chart & Full Matrix Editing** — rename, summarize, add, or delete options and criteria live while watching the `#1 vs. #2` sensitivity sweep update instantaneously.
- **Shareable `#state=` URL & Peer Reviewer Disagreement Diff** — share full matrices with zero backend via URL hash and compare teammates' `.weighpoint.json` files to spotlight high-disagreement scores (`Δ >= 3`).
- **Pre-Mortem & Git-Ready `ADR-001.md` Export** — capture failure modes, 90-day early warning signals, and mitigations alongside your decision scores and export clean Markdown ready for `docs/adr/`.
- **Local Multi-ADR Workspace History & Executive Print/PDF Handout** — organize `ADR-001`, `ADR-002`, ... offline in `localStorage` and print or save a clean monochrome 1-page review handout (`@media print`).

---

## Screenshots

| Desktop (`1440×900`) | Mobile (`390×844`) |
| :---: | :---: |
| ![weighpoint desktop](docs/screenshots/desktop.png) | ![weighpoint mobile](docs/screenshots/mobile.png) |

---

## Local Development

```bash
npm ci
npm run verify   # tsc --noEmit && eslint src && vitest run && vite build
npm run dev
```

---

## License & Credits

MIT License — see [LICENSE](LICENSE), [CREDITS.md](CREDITS.md), and [SECURITY.md](SECURITY.md).
