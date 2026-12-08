# Feature check against the exact original

Source: `github.com/tbsnow04/Ultimate-basketball-gm-team`, branch `claude/continue-from-chat-6qaj7g`, commit `34a9ccb30b93ca650476d04fd8399d806b0f644e`, `www/index.html` (10,267,452 bytes). The exact file was retrieved through GitHub, not inferred from the earlier extracted reference.

Statuses describe the current rebuild, including the three-division changes.

| System | Status | Comparison |
| --- | --- | --- |
| Match commentary | simplified | Named goals/assists, saves, misses, blocks, cards and substitutions are kept as chronological text. The original varied commentary templates, timed live clock/playback and skip presentation are not ported. |
| Injuries | kept | Match-based injury chances, remaining-match durations, exclusion from selection and medical-facility protection are present. Suspensions are also processed; unavailable players cannot re-enter through fallback selection. |
| Formations | simplified | All three original shapes remain and now affect chance volume and defensive exposure; the old Defensive/Balanced/Attacking labels were replaced by Possession, Counter-attack and High press. |
| Lineup builder | simplified | Manual slot assignment, swapping, clearing and automatic selection remain. The original drawn pitch and specialist-role preference in auto-assignment are replaced by plain positional lists. |
| Transfers: buy/sell/offers | kept | Buy, transfer-list, withdraw, delayed offers and acceptance remain, with affordability and positional-cover checks. Quick sale also pays 60% of value immediately and moves any eligible player to an AI club. |
| Finances | kept | Tickets, sponsorship, wages, transfer/building transactions and ledger remain; prizes scale by division, promotion adds a bonus, debt blocks spending and the screen projects season-end cash. |
| Three divisions with promotion/relegation | kept | Expanded beyond the original: 24 real clubs, three simultaneously simulated divisions, complete schedules and simultaneous top-two/bottom-two exchanges. The original only simulated the active division and re-randomised the same seven rivals. |
| 24-step stadium/campus track | simplified | The same 17 stadium milestones remain in order with repriced costs; the seven original facilities are separate one-time purchases available in any order. One grey box replaces stadium art as requested. |
| Academy + graduation | kept | Academy unlock, annual intake of up to three players aged 16–19 and squad-size limit remain. Youth attributes and overall now agree; hidden potential and annual development work. |
| Save/load | simplified | Device-local save/continue remains with AsyncStorage, schema checks and recovery copy. Existing Expo v2 saves migrate to the 24-club world; Expo v3 saves preserve stadium progress and facilities when moved to the separate tracks. Importing old Capacitor/localStorage prototype saves is not implemented. |

## Exact original evidence

- Division definitions: original lines 773–778.
- All 24 progression checkpoints: original lines 921–946.
- Academy and graduation: original functions `genAcademyPlayer`, `runAcademyGraduation`.
- Injuries: original function `tickInjuries`.
- Save/load: original functions `saveGame`, `continueGame`.
- Commentary and match events: original function `simulateMatch`, starting at line 2499.
- AI games: original `applyMatchResult`, using a separate simplified score formula for the other six AI clubs.
- Division changes: original `handleSeasonEnd`, starting at line 3068; it changes `divisionIndex`, rebuilds the same seven opponents and resets a single table.

No requested system is wholly missing. The omitted subfeatures are explicitly called out above rather than described as fully preserved.
