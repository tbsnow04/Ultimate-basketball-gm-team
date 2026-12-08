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
- Keep the 17 stadium milestones in their existing order; the seven facilities are independent purchases available in any order, and debt blocks both kinds of construction.
- Existing Academy levels and already-built facilities must survive save migration; Academy level upgrades remain separate from facility ownership.
- Preserve AI club identities and real 18-player squads, using the same simulator as the player's fixtures. All three divisions must be simulated.
- Young players develop toward hidden potential, peak around 27–30, decline afterwards and can retire starting at 35.
- Target 2.6–2.8 goals per match over mixed-strength career simulations, with roughly 45% home wins, 25% draws and 30% away wins for equally matched teams.
- A 15-OVR mismatch must produce 65–75% strong-team wins and at most 15% losses with balanced venues.
- A mid-table, unchanged club should approximately break even. Starting cash is £80,000.
- Keep the 10-season debug simulation isolated from the user's career. It must report actual metrics, not hardcoded results.

## Gameplay decisions

- Match result home/away fields always mean physical venue, including when the player's club is away.
- Twenty-four persistent clubs form three eight-club divisions. Each plays 14 rounds/56 games per season, giving 168 world games per season.
- All divisions are simulated each round. Simultaneous top-two/bottom-two exchanges move actual clubs between levels without re-randomising them.
- All clubs receive free basic positional youth replacements after retirements to remain playable. The player's academy intake requires manual signings; academy players develop separately and must be promoted or released. Loaned players cannot play for the player's club, and their club covers wages for that season.
- AI clubs use external recruits for vacancies and up to three additional annual signings, including departures after relegation. Existing players are never rerated by recruitment.
- Anchor AI recruitment to each division's initial quality, not its declining current average. Check both AI-only and all-eight-club averages over 20 seasons.
- Simulate possessions and individual chances chronologically; derive the score, shots, SOT and possession from them. Preserve structured chance data for a future live screen.
- Formation and play style must trade scoring opportunities against defensive exposure; full occupancy plus tier 7 targets +4–6 percentage points of home wins.
- Player purchases and development are blocked while cash is negative. A debt season ends with the most valuable player sold to an AI club for 60% value.
- Expo v2/v3 saves migrate to the current three-division world while preserving career data, stadium progress and built facilities. Old Capacitor/browser prototype save import is not claimed.

## Persistence and checks

- Saves are device/browser-local, not cross-device synced.
- Persist the RNG state so loading preserves the next simulation result.
- Serialize writes, validate saves before loading, preserve a validated previous save as backup and never silently replace a broken save.
- The Debug screen and command use seed `20261202`, no purchases/upgrades and automatic available lineups.
- Diagnostics include division, final position, income/wages, per-division match counts, top-three AI clubs and all AI club trajectories; mismatch uses 5,000 games with balanced venues.
- Regression diagnostics also cover a 45-cell formation/play-style matrix (4,000 games per cell, 2,000 at each venue), paired stadium samples (20,000 each), and division quality over 20 seasons.
- Generated exports belong in ignored `generated-artifacts/`, not source history or publishing payloads.
- Native JavaScript exports do not establish physical-device, signing, native build or store readiness.
