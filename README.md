# weighpoint

![weighpoint — Local-first decision sensitivity matrix, tornado chart & Git-ready ADR studio](docs/social-preview.png)

**Local-first weighted decision matrix with analytical rank-reversal sensitivity tornado chart, pre-mortem assumption stress-test, and Git-ready `ADR-001.md` export.**

[Launch Live App](https://zeroneblaize.github.io/weighpoint/) · [Security Policy](SECURITY.md) · [Credits](CREDITS.md)

---

## Why `weighpoint`?

Spreadsheets hide decision fragility. When engineering teams evaluate architectures or vendors in a weighted table, it is easy to tune weights until a favorite wins — without seeing that a `15%` shift in a single weight flips `#1` and `#2`, or forgetting to record what signal should trigger a revisit six months later.

`weighpoint` turns high-stakes technical trade-offs into **auditable, stress-tested Architecture Decision Records** 100% locally in your browser:

- **Exact Analytical Rank-Reversal Solver** — solves directly for the exact weight perturbation where `#2` overtakes `#1` on every criterion and classifies the decision as `ROBUST`, `MODERATE`, or `FRAGILE`.
- **Live SVG Sensitivity Tornado Chart** — visualizes the `#1 vs. #2` margin sweep across a `-50%` to `+50%` weight change per criterion, highlighting axes that cross the `0.00` rank-flip threshold.
- **Pre-Mortem & Revisit Triggers** — capture failure modes, measurable 90-day early warning signals, and concrete mitigations right alongside your decision scores.
- **Git-Ready `ADR-001.md` & `.weighpoint.json` Export** — copy or download a clean Markdown ADR ready to commit into `docs/adr/`, plus save/reload full JSON snapshots offline.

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
