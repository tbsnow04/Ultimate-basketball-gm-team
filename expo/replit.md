# Grassroots FC

A local-first football management prototype for web, iOS and Android, built with Expo, React Native and TypeScript.

## Run & verify

- Managed workflow: `artifacts/grassroots-fc: expo`
- `pnpm --filter @workspace/grassroots-fc typecheck`
- `pnpm --filter @workspace/grassroots-fc test`
- `pnpm --filter @workspace/grassroots-fc debug:seasons`
- Native JavaScript check: `pnpm --filter @workspace/grassroots-fc exec expo export --platform ios --platform android --output-dir ../../generated-artifacts/native-check`
- Use pnpm, pinned in the root package manifest. Do not start Metro manually; use the managed workflow.
- No backend, credentials or database are required by the game. The template API and canvas are not part of the game.

## Structure

- `artifacts/grassroots-fc/game/`: UI-independent game rules, seeded randomness, save validation and diagnostic simulation.
- `artifacts/grassroots-fc/context/`: React state and serialized AsyncStorage persistence.
- `artifacts/grassroots-fc/components/game/`: plain game screens and shared controls.
- `artifacts/grassroots-fc/constants/colors.ts`: the single visual theme.
- `artifacts/grassroots-fc/tests/`: Node unit tests and reproducible diagnostics.
- `artifacts/grassroots-fc/docs/verification.md`: verification commands, actual measured results and limitations.

## Standing product constraints

- The user requested a LOGIC-only port of their old single-page game into separate TypeScript modules, with no UI inside game logic.
- Keep the UI plain: default system fonts, simple lists and a single theme file. Do not copy old styling, images or HTML.
- The stadium must be represented by one grey placeholder box.
- Preserve AI club identities and real 18-player squads, using the same simulator as the player's fixtures. All three divisions must be simulated.
- Young players develop toward hidden potential, peak around 27–30, decline afterwards and can retire starting at 35.
- Target 2.5–3.0 goals per match, with roughly 45% home wins, 25% draws and 30% away wins for equally matched teams.
- A mid-table, unchanged club should approximately break even. Starting cash is £80,000.
- Keep the 10-season debug simulation isolated from the user's career. It must report actual metrics, not hardcoded results.

## Gameplay decisions

- Match result home/away fields always mean physical venue, including when the player's club is away.
- Twenty-four persistent clubs form three eight-club divisions. Each plays 14 rounds/56 games per season, giving 168 world games per season.
- All divisions are simulated each round. Simultaneous top-two/bottom-two exchanges move actual clubs between levels without re-randomising them.
- Every club receives free basic youth replacements after retirements to remain playable without user action; academy graduates are additional and prioritize positional shortages. Wages still apply.
- Wages use a minimum 55 rating per player to prevent ageing into a cost-free squad.
- Expo v2 saves migrate to the three-division world while preserving original squads, table, cash and career RNG. Old Capacitor/browser prototype save import is not claimed.

## Persistence and checks

- Saves are device/browser-local, not cross-device synced.
- Persist the RNG state so loading preserves the next simulation result.
- Serialize writes, validate saves before loading, preserve a validated previous save as backup and never silently replace a broken save.
- The Debug screen and command use seed `20261202`, no purchases/upgrades and automatic available lineups.
- Diagnostics include division, final position, income/wages, per-division match counts, top-three AI clubs and all AI club trajectories; mismatch uses 5,000 games with balanced venues.
- Generated exports belong in ignored `generated-artifacts/`, not source history or publishing payloads.
- Native JavaScript exports do not establish physical-device, signing, native build or store readiness.
