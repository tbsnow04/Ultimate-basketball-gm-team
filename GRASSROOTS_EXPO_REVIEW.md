# Grassroots FC Expo review

This branch preserves the original prototype files. The new implementation is isolated in **`expo/`**, a self-contained pnpm workspace.

Source baseline: branch `claude/continue-from-chat-6qaj7g`, commit `34a9ccb30b93ca650476d04fd8399d806b0f644e`.

## Review and reproduce

Using the checked-in pnpm version:

```sh
cd expo
pnpm install --frozen-lockfile
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc test
pnpm --filter @workspace/grassroots-fc debug:seasons --save
```

The diagnostic command prints the actual 10-season output, top AI clubs, all seven original rivals' rating trajectories and the 5,000-game mismatch result. Its optional JSON output includes all 23 AI clubs for each season.

The lockfile and source workspace configuration are preserved from the verified Replit environment. JavaScript exports were checked on Linux; this is not a claim that store builds, a Mac/Windows install or physical-device play were verified.

## Read first

- `expo/artifacts/grassroots-fc/docs/chance-engine.md`: current chance model, AI recruitment and exact benchmark protocols.
- `expo/artifacts/grassroots-fc/docs/engine-output.txt`: current raw diagnostics, including tactics, stadium and 20-season stability.
- `expo/artifacts/grassroots-fc/docs/engine-test-output.txt`: current raw test output.
- `expo/artifacts/grassroots-fc/docs/feature-audit.md`: kept/simplified/missing comparison against the exact original.
- `expo/artifacts/grassroots-fc/docs/test-coverage.md`: original 19 tests plus seven new checks.
- `expo/artifacts/grassroots-fc/docs/verification.md`: commands and actual results.
- `expo/artifacts/grassroots-fc/game/`: React-free game modules.
- `expo/artifacts/grassroots-fc/tests/`: unit tests and reproducible diagnostics.

The game is local-first and needs no API credentials or database. Shared template libraries are included only to keep workspace dependencies complete. Generated exports, node_modules, local saves, secrets and private conversation files are excluded.
