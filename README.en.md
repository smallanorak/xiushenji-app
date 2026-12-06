# Xiushenji · 修身记

> A local-first life ledger for money, time, mood and energy. Record less, see more.

[中文](README.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Support](SUPPORT.md) · [Architecture](docs/ARCHITECTURE.md)

[![CI](https://github.com/smallanorak/xiushenji-app/actions/workflows/ci.yml/badge.svg)](https://github.com/smallanorak/xiushenji-app/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/demo-online-5B8C85)](http://www.nohub.site/xiushenji/)
[![Release](https://img.shields.io/github/v/release/smallanorak/xiushenji-app?display_name=tag&sort=semver)](https://github.com/smallanorak/xiushenji-app/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-5B8C85)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-5B8C85)](CONTRIBUTING.md)

![Xiushenji home, stats and profile](docs/assets/hero.png)

**Not another budgeting app.** Xiushenji does not try to capture every transaction, and it has no social feed, leaderboard or gamified streak. It exists for a simpler question: when money, time, mood and energy are all being drained, where exactly are you overdrawing?

> This repository contains the H5 frontend only. The optional sync backend is maintained separately in a private repository; the demo and local app do not need it.

## Maintenance status

- **Version**: `v0.1.0`, usable day to day, still iterating quickly.
- **Branches**: `main` is stable, `develop` integrates the next release; see [`docs/BRANCHING.md`](docs/BRANCHING.md).
- **Releases**: as needed, no fixed cadence; see [`CHANGELOG.md`](CHANGELOG.md).
- **Feedback**: Discussions for usage questions, Issues for reproducible bugs; support boundaries in [`SUPPORT.md`](SUPPORT.md).
- **Maintenance**: single maintainer, public roadmap, tagged releases; small PRs welcome, large rewrites are not.

## Try it in 30 seconds

1. Open `xiushenji-demo.html`. No install, no sign-up.
2. Pick one resource you want to understand first, then record one entry in about a minute.
3. Come back to Stats at the weekend, or generate a short self-review.

Live demo: `http://www.nohub.site/xiushenji/`.

## What works today

- **One ledger, four resources**: money, time, mood and energy share the same records, budgets, achievements and level model.
- **Low-friction capture**: default categories, default amounts for mood/energy, voice amount input, optional backdating and location.
- **Daily reflection slip**: deterministic for the date and the last 7 days of ledger state; one "do / avoid" line for each resource, using classical imagery as a self-check prompt, not a prediction.
- **Birth chart (BaZi)**: enter birth date, time and birthplace; the app applies solar terms and true solar time, then shows the four pillars, five-element counts, hidden stems and a simplified day-master strength reference. Traditional calendar display only, with no fortune, wealth, health or investment claims.
- **Budget warnings**: weekly/monthly consumption with 60% / 80% thresholds; advisory, never blocking.
- **Reflection report**: data summary, classical Chinese quotes and a private self-review card.
- **Local-first**: records go to IndexedDB first and survive refresh; the app is complete without a backend.
- **Data portability**: CSV import/export and full JSON backup/restore.
- **Restrained UI**: nine themes (ink green, warm autumn, bamboo, ocean, sakura pink, cream yellow, lilac, dark, system), safe-area support and 44px touch targets.

## Screens

| Home | Stats | Profile |
| --- | --- | --- |
| ![Home](docs/assets/home.png) | ![Stats](docs/assets/stats.png) | ![Profile](docs/assets/profile.png) |

First run asks for one resource instead of dropping four forms on the user:

<img src="docs/assets/onboarding.png" alt="First-run onboarding" width="280">

## Why four resources

Most self-tracking tools answer one question: where did the money go, where did the time go, how is my mood, or how much energy do I have? Xiushenji puts those questions on one timeline, so “why am I so tired lately” is not reduced to a single metric.

Three design constraints:

1. **Same model, four resources**: the data layer shares records, budgets, achievements and levels; no special-case branch for one resource.
2. **Recording is reflection**: quiet, classical Chinese tone; no leaderboard or social comparison.
3. **Lightweight first**: the single-file H5 runs by double-clicking; backend, accounts and AI are optional enhancements, not prerequisites.

## Architecture

```text
xiushenji-demo.html      Single-file H5 prototype: UI + state + IndexedDB
constants-*.js           Resource / category / achievement / quote constants
core-*.js                Pure logic: decimal math, achievements, import/export, migration, daily slip, BaZi
store-db.js              IndexedDB wrapper (DB v2, with upgrade branches)
test-*.mjs               Zero-dependency Node tests
scripts/build-pages.mjs  Packages only the frontend demo into dist/ for GitHub Pages
```

The release artifact is still a single file, but the pure logic modules are exercised directly by Node tests; a consistency test guards part of the inline copy.

## Local tests

```bash
node run-tests.mjs
```

Then open `xiushenji-demo.html` and walk through “pick a resource → record once → open Stats” at 320 / 375 / 430 widths.

## Current boundaries

- This repository has no backend. The cloud-sync entry remains in the UI, but without a configured server it is local-only.
- Reminder settings save local preferences only. **No system notification is delivered yet.**
- Reports and “smart analysis” are rule-based, not LLM-generated.
- No community, leaderboard, family ledger, payments or bank connections.
- The BaZi chart only displays the four pillars, five-element counts and a simplified day-master reference. It makes no fortune, wealth, health or investment claims; birth data stays on the local device and is excluded from CSV, cloud sync and full JSON backup.
- JSON backup is plaintext; restore merges by `clientId` and does not delete existing local records.

## Roadmap

- **P0 trust**: real-device validation, first-entry onboarding, JSON backup, mobile keyboard and safe areas.
- **P1 lower friction**: resource-specific capture, WeChat/Alipay bill import, weekly review, PWA and real reminders.
- **P2 optional hosting**: encrypted sync, hosted beta, privacy policy and account deletion.

## Contributing

Issues, design feedback and real-world usage reports are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) first. New contributors can start from [`good first issue`](https://github.com/smallanorak/xiushenji-app/labels/good%20first%20issue).

## Docs

- Product notes: [`PRODUCT.md`](PRODUCT.md)
- Changelog: [`CHANGELOG.md`](CHANGELOG.md)
- Roadmap: [`ROADMAP.md`](ROADMAP.md)
- Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Branching: [`docs/BRANCHING.md`](docs/BRANCHING.md)
- Releasing: [`docs/RELEASING.md`](docs/RELEASING.md)
- Regression checklist: [`REGRESSION.md`](REGRESSION.md)
- Support: [`SUPPORT.md`](SUPPORT.md)

## License

MIT License. See [`LICENSE`](LICENSE). Copyright 2026 smallanorak.
