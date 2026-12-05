# Xiushenji · 修身记

> A local-first life ledger for money, time, mood and energy. Record less, see more.

[中文](README.md) · [English](README.en.md) · [Product notes](PRODUCT.md) · [Regression checklist](REGRESSION.md)

![Xiushenji home, stats and profile](docs/assets/hero.png)

**Not another budgeting app.** Xiushenji does not try to capture every transaction, and it has no social feed, leaderboard or gamified streak. It exists for a simpler question: when money, time, mood and energy are all being drained, where exactly are you overdrawing?

## Try it in 30 seconds

1. Open `xiushenji-demo.html`. No install, no sign-up.
2. Pick one resource you want to understand first, then record one entry in about a minute.
3. Come back to Stats at the weekend, or generate a short self-review.

> Online demo: after the repository is public and Pages is enabled (Settings → Pages → GitHub Actions), visit `https://smallanorak.github.io/xiushenji/`. The repository is currently private, so this URL is not live yet.

## What works today

- **One ledger, four resources**: money, time, mood and energy share the same records, budgets, achievements and level model.
- **Low-friction capture**: default categories, default amounts for mood/energy, voice amount input, optional backdating and location.
- **Budget warnings**: weekly/monthly consumption with 60% / 80% thresholds; advisory, never blocking.
- **Reflection report**: data summary, classical Chinese quotes and a private self-review card.
- **Local-first**: records go to IndexedDB first and survive refresh; cloud sync is optional.
- **Data portability**: CSV import/export and full JSON backup/restore.
- **Restrained UI**: six themes, dark mode, safe-area support and 44px touch targets.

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
core-*.js                Pure logic: decimal math, achievements, import/export, migration, sync mapping
store-db.js              IndexedDB wrapper (DB v2, with upgrade branches)
test-*.mjs               Zero-dependency Node tests
xiushenji-server/        Optional Spring Boot 3 + MySQL/H2 backend
scripts/build-pages.mjs  Packages only the frontend demo into dist/ for GitHub Pages
```

The release artifact is still a single file, but the pure logic modules are exercised directly by Node tests; a consistency test guards part of the inline copy. The next step is to make the runtime itself one source of truth: source modules plus a build that generates the single-file artifact.

## Local development

```bash
# Frontend: zero-dependency tests
node run-tests.mjs

# Backend: dev profile uses in-memory H2 and auto-creates tables
cd xiushenji-server
mvn spring-boot:run -Dspring-boot.run.profiles=dev
mvn test
```

Cloud sync is optional and off by default:

1. Start the backend at `http://localhost:8080`.
2. Open Profile → Cloud sync (optional) → enter server, username, password → register or log in.
3. Each new record is pushed in the background; on another device, press “Sync now” to pull remote records.

See [`DEPLOY.md`](DEPLOY.md), [`SECURITY.md`](SECURITY.md) and [`xiushenji-server/README.md`](xiushenji-server/README.md) for deployment and security boundaries.

## Current boundaries

- Cloud sync is off by default; the token lives in localStorage and is suitable for self-hosting, not public multi-tenant hosting without an auth upgrade.
- Reminder settings currently save local preferences only. **No system notification is delivered yet.**
- Reports and “smart analysis” are rule-based, not LLM-generated. The project will not call them AI insights before an LLM is actually integrated.
- No community, leaderboard, family ledger, payments or bank connections.
- Editing/deleting, trash, CSV import/export and JSON backup are available; scheduled sync and cross-device delete tombstones are still on the roadmap.

## Roadmap

- **P0 trust**: real-device validation, first-entry onboarding, JSON backup, mobile keyboard and safe areas.
- **P1 lower friction**: resource-specific capture, WeChat/Alipay bill import, weekly review, PWA and real reminders.
- **P2 optional hosting**: encrypted sync, hosted beta, privacy policy and account deletion.

## Contributing

Issues, design feedback and real-world usage reports are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) first.

## Docs

- Product notes: [`PRODUCT.md`](PRODUCT.md)
- Security: [`SECURITY.md`](SECURITY.md)
- Deployment: [`DEPLOY.md`](DEPLOY.md)
- Regression checklist: [`REGRESSION.md`](REGRESSION.md)
- Backend: [`xiushenji-server/README.md`](xiushenji-server/README.md)

## License

MIT License. See [`LICENSE`](LICENSE). Copyright 2026 smallanorak.