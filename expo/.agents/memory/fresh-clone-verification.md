---
name: Grassroots Expo branch workflow
description: Repository, branch-layout, push, comparison, and fresh-clone rules for Grassroots FC.
---

Use GitHub repository `tbsnow04/grassroots-fc` and branch `grassroots-expo`. The local workspace keeps the app under `artifacts/grassroots-fc`, while the GitHub branch stores it under `expo/artifacts/grassroots-fc`. To push workspace changes, clone `grassroots-expo`, copy the workspace into that clone's `expo/` directory, and push to `origin/grassroots-expo`. Do not pull or merge `origin/main`; it contains only a placeholder README.

**Why:** the local workspace and GitHub branch have different layouts, and `main` is not the app branch.

**How to apply:** compare workspace app files against the remote `expo/` subtree. For every push, clone the exact pushed commit into a disposable directory, install from the frozen lockfile, run typecheck and the full test suite, and report the commit hash and actual output.
