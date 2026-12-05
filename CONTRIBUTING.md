# Contributing to 修身记

This repository is the H5 frontend. The optional sync backend is maintained separately and is not part of this repo.

## Branches

- `main` is stable and deployable.
- `develop` is the integration branch for the next release.
- Create `feat/*`, `fix/*` or `docs/*` from `develop`, then open a PR back to `develop`.
- Releases go through a `develop` → `main` PR. See [`docs/BRANCHING.md`](docs/BRANCHING.md).

## Before you start

- Read `PRODUCT.md` for the four-resource model and non-goals.
- For a sizeable UI or data-model change, open an issue first so we can agree on the smallest useful version.
- Do not add backend code, deployment secrets, or real personal records to this repository.

## Local checks

```bash
node run-tests.mjs
```

Then open `xiushenji-demo.html` and check the first screen, the bottom navigation, and the record flow at 320px, 375px and 430px widths.

## Design constraints

- Four resources share one data model. Do not add a one-off branch for money.
- Keep the single-file prototype runnable by double-click. Build tooling must not become a runtime dependency.
- Recording should stay quiet and low-friction. No leaderboard, social comparison, or dark-pattern streaks.
- Do not claim AI, cloud backup, or real notifications until they are actually implemented.

## Pull requests

- Keep the diff focused; avoid unrelated formatting or refactors.
- Include the commands you ran and the viewport(s) you checked.
- For copy or visual changes, add a screenshot when practical.
- By contributing, you agree that your contribution is licensed under the MIT License.