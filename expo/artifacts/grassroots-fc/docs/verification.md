# Current verification

These are actual seeded outputs from the current engine, not hand-entered targets.

## Grassroots Expo branch verification

The baseline clone of branch grassroots-expo at 7661d6bc77f2445f982aec3c54766675a4a4822c reproduced the reported failures. With Node v24.22.3 and pnpm 10.26.1, frozen install passed, typecheck failed because style-based Club records were not represented in the schema, and the test suite had 40 passed and 4 failed. The failures covered current style saves, legacy save migration, and debt-message precedence.

After the fix, a clean checkout passed frozen install, typecheck, and all 45 tests. The fix was pushed at commit 774341f81c77c1299ef4beaefd1ede035f0acd16, and a new clone of that pushed commit passed the same checks. Exact baseline, fixed-checkout, and post-push command output is in save-fix-verification.txt.

## Commands and tests

```sh
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc test
pnpm --filter @workspace/grassroots-fc debug:seasons -- --save
```

After the save fix, TypeScript passed and the suite passed **45 tests, 0 failed**. TypeScript passed. The latest suite passed **68 tests, 0 failed**. `test-coverage.md` lists each test on one line. The debug command does not mutate the live career; its JSON snapshot is saved under ignored `generated-artifacts/verification/engine-checks.json`.

## Ten-season career output

```text
seed=20261202 seasons=10 clubs=24 divisions=3 matches=1680 goals=4556
goals_per_match=2.711905 home=45.7143% draw=24.1667% away=30.1190%
```

Each division plays 56 matches per season (14 rounds), so all 168 games are represented below.

| Season | Division | Pos | Cash | Income | Wages | Debt warning | Forced sale | Top three AI clubs in my division (full-squad OVR) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| 1 | Division Two | 8 | 72965 | 300185 | 307720 | no | none | Cobalt Rovers [club-4] 62.89; Thistledown FC [club-7] 62.56; Frostgate Athletic [club-1] 62.50 |
| 2 | Division Two | 8 | 63410 | 297721 | 307776 | no | none | Ashford Dynamo [club-5] 63.22; Brambleford United [club-8] 63.89; Northwick Athletic [club-11] 64.89 |
| 3 | Division Two | 8 | 52581 | 296391 | 307720 | no | none | Ironbridge United [club-2] 62.28; Cobalt Rovers [club-4] 64.39; Frostgate Athletic [club-1] 62.11 |
| 4 | Division Two | 5 | 47256 | 300447 | 307272 | no | none | Redwood Town [club-3] 62.28; Frostgate Athletic [club-1] 61.89; Northwick Athletic [club-11] 62.00 |
| 5 | Division Two | 8 | 37209 | 295549 | 306096 | no | none | Stonehaven FC [club-12] 63.39; Thistledown FC [club-7] 62.28; Harbour Vale [club-15] 63.28 |
| 6 | Division Two | 8 | 26015 | 292778 | 304472 | no | none | Oakridge Albion [club-14] 64.06; Brambleford United [club-8] 64.33; Northwick Athletic [club-11] 61.94 |
| 7 | Division Two | 8 | 15479 | 292708 | 303744 | no | none | Eastmere Town [club-9] 63.22; Highmoor Town [club-21] 66.56; Ashford Dynamo [club-5] 66.56 |
| 8 | Division Two | 8 | 4729 | 292270 | 303520 | no | none | Brambleford United [club-8] 64.00; Marlowe City [club-6] 61.94; Ashford Dynamo [club-5] 63.83 |
| 9 | Division Two | 7 | 97497 | 296596 | 303128 | YES | Hugo Salgado → Northwick Athletic (£98,400) | Highmoor Town [club-21] 63.94; Ironbridge United [club-2] 61.94; Harbour Vale [club-15] 61.78 |
| 10 | Division Two | 8 | 86080 | 290651 | 302568 | no | none | Ashford Dynamo [club-5] 63.06; Marlowe City [club-6] 63.39; Northwick Athletic [club-11] 63.00 |

AI identity and squad-rating trajectories (the first seven original clubs):

```text
club-1 Frostgate Athletic | 62.50 D2 | 62.56 D2 | 62.11 D2 | 61.89 D2 | 65.83 D1 | 67.44 D1 | 67.83 D1 | 67.89 D1 | 67.94 D1 | 68.06 D1
club-2 Ironbridge United | 63.78 D2 | 63.17 D2 | 62.28 D2 | 65.89 D1 | 63.50 D2 | 63.06 D2 | 62.39 D2 | 61.83 D2 | 61.94 D2 | 66.00 D1
club-3 Redwood Town | 58.22 D2 | 61.17 D2 | 62.11 D2 | 62.28 D2 | 66.61 D1 | 67.67 D1 | 67.78 D1 | 67.67 D1 | 72.56 Prem | 74.50 Prem
club-4 Cobalt Rovers | 62.89 D2 | 67.00 D1 | 64.39 D2 | 67.22 D1 | 72.28 Prem | 74.72 Prem | 75.39 Prem | 71.00 D1 | 69.50 D1 | 66.00 D2
club-5 Ashford Dynamo | 63.06 D2 | 63.22 D2 | 66.72 D1 | 72.11 Prem | 74.50 Prem | 70.72 D1 | 66.56 D2 | 63.83 D2 | 63.11 D2 | 63.06 D2
club-6 Marlowe City | 61.78 D2 | 62.44 D2 | 62.94 D2 | 63.00 D2 | 63.11 D2 | 63.28 D2 | 62.56 D2 | 61.94 D2 | 65.78 D1 | 63.39 D2
club-7 Thistledown FC | 62.56 D2 | 66.78 D1 | 64.17 D2 | 63.22 D2 | 62.28 D2 | 65.94 D1 | 72.11 Prem | 74.33 Prem | 75.28 Prem | 70.78 D1
```

The two promotion boundaries cause larger year-to-year changes for promoted or relegated clubs; the club IDs and surviving player ratings persist, and recruitment works toward the destination division over multiple seasons.

## Live playback timing and commentary

Actual seeded 1× timing samples from the test run:

| Score | Seed | Events | Scheduled playback |
| --- | ---: | ---: | ---: |
| 0–0 | 4 | 23 | 45.3 seconds |
| 2–1 | 14 | 22 | 50.2 seconds |
| 3–2 (5 goals) | 9 | 27 | 53.2 seconds |

The ordinary schedule has 20 seconds of quiet clock time, a one-second half-time pause,
two 0.9-second build-up steps and a 1.8-second goal reveal. Saves and dangerous misses
use the same build-up with a 1.2-second reveal. Discipline and injury events start at
1.2 seconds; low-danger misses and substitutions start at 0.5 seconds. Event-heavy
matches reduce minor-event time first; goal build-up remains at the full two steps.

Across 20 seeded matches, the variation check observed 331 chances and 639 unique
lines. The most common line appeared 3 times (0.91% of chances); the regression
checks that no exact line exceeds 10%. All six chance types have three alternatives
at each build-up step, and the text is identical regardless of whether the chance
ends in a goal, save, wide shot or block.

A 390×844 browser run at 1× took **53.64 seconds** (Grassroots FC 1–2 Thistledown
FC), with 1,165 live-state samples and no score/revealed-goal or clock-step violations.
A separate 390×844 run reached full time at 2× and scrolled to the final rating row;
the summary scroll area measured 551 pixels high by 1,914 pixels of content, and the
last rating was visible at viewport coordinates y=680–711.

## Equal teams and mismatch

Actual 20,000-game equal-60 sample:

```text
{"games":20000,"goalsPerMatch":2.6806,"homePct":44.14,"drawPct":25.81,"awayPct":30.05}
```

Actual 5,000-game mismatch sample, 75 versus 60 OVR with 2,500 games at each venue:

```json
{
  "seed": 500015,
  "goalsPerMatch": 2.7582,
  "wins": 3462,
  "draws": 921,
  "losses": 617,
  "winPct": 69.24,
  "drawPct": 18.42,
  "lossPct": 12.34
}
```

## Formation and style matrix

Each cell contains 4,000 games, split evenly between home and away, against a balanced 60-OVR 4-4-2 Possession opponent. The nine balanced-squad PPGs span 1.303–1.348 (range 0.0445); each focused roster's best recommended tactic exceeds its next-best by at least 0.10.

| Formation | Style | Balanced PPG | Strong DEF PPG | Strong MID PPG | Strong FWD PPG | Fast PPG |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 4-4-2 | Possession | 1.339 | 1.345 | 1.970 | 1.607 | 1.398 |
| 4-4-2 | Counter-attack | 1.306 | 1.222 | 1.500 | 2.038 | 1.552 |
| 4-4-2 | High press | 1.309 | 1.750 | 1.545 | 1.556 | 1.353 |
| 4-3-3 | Possession | 1.335 | 1.223 | 1.579 | 1.810 | 1.636 |
| 4-3-3 | Counter-attack | 1.308 | 1.117 | 1.122 | 2.269 | 1.812 |
| 4-3-3 | High press | 1.303 | 1.649 | 1.146 | 1.780 | 1.593 |
| 5-3-2 | Possession | 1.348 | 1.497 | 1.787 | 1.593 | 1.431 |
| 5-3-2 | Counter-attack | 1.317 | 1.359 | 1.326 | 2.041 | 1.583 |
| 5-3-2 | High press | 1.313 | 1.925 | 1.361 | 1.557 | 1.388 |

Balanced-team goals and shots per game (for/against), same samples:

| Formation | Style | Goals F/A | Shots F/A |
| --- | --- | --- | --- |
| 4-4-2 | Possession | 1.289 / 1.332 | 8.700 / 8.795 |
| 4-4-2 | Counter-attack | 1.258 / 1.330 | 8.327 / 9.161 |
| 4-4-2 | High press | 1.305 / 1.393 | 8.808 / 9.197 |
| 4-3-3 | Possession | 1.288 / 1.336 | 8.836 / 8.931 |
| 4-3-3 | Counter-attack | 1.263 / 1.331 | 8.448 / 9.275 |
| 4-3-3 | High press | 1.306 / 1.405 | 8.920 / 9.354 |
| 5-3-2 | Possession | 1.293 / 1.322 | 8.575 / 8.652 |
| 5-3-2 | Counter-attack | 1.263 / 1.324 | 8.213 / 9.019 |
| 5-3-2 | High press | 1.306 / 1.396 | 8.663 / 9.077 |

## Tactical fit hints

Fit rankings use the match engine's shared positional and style multipliers.
The seeded 24-squad comparison evaluated all nine choices in 1,500 games per
choice against a balanced 4-4-2 Possession opponent at each generated squad's
rounded average OVR, alternating venues.
The predicted best was within 0.05 points per game of the measured best for
**22 of 24 squads** (target: 20); the worst observed gap was **0.078 PPG**. Complete row-level output:
`tactical-fit-validation.json`.

Reproduce with:

```sh
pnpm --filter @workspace/grassroots-fc exec tsx --test --test-name-pattern='seeded fit ranking' tests/engine.test.ts
```

Balanced-team goals and shots per game (for/against), same samples:

| Formation | Style | Goals F/A | Shots F/A |
| --- | --- | --- | --- |
| 4-4-2 | Possession | 1.289 / 1.332 | 8.700 / 8.795 |
| 4-4-2 | Counter-attack | 1.258 / 1.330 | 8.327 / 9.161 |
| 4-4-2 | High press | 1.305 / 1.393 | 8.808 / 9.197 |
| 4-3-3 | Possession | 1.288 / 1.336 | 8.836 / 8.931 |
| 4-3-3 | Counter-attack | 1.263 / 1.331 | 8.448 / 9.275 |
| 4-3-3 | High press | 1.306 / 1.405 | 8.920 / 9.354 |
| 5-3-2 | Possession | 1.293 / 1.322 | 8.575 / 8.652 |
| 5-3-2 | Counter-attack | 1.263 / 1.324 | 8.213 / 9.019 |
| 5-3-2 | High press | 1.306 / 1.396 | 8.663 / 9.077 |

## Stadium and 20-season division health

Full occupancy plus tier 7 versus baseline, 20,000 paired games each, seed 20261204:

```text
baseline:    8,903 wins / 5,075 draws / 6,022 losses = 44.515% home wins
full + tier7: 9,788 wins / 4,982 draws / 5,230 losses = 48.940% home wins
increase: +4.425 percentage points
```

AI-only and all-eight-club average OVR per division, seed 20261202:

| Season | D2 AI | D1 AI | Premier AI | D2 all 8 | D1 all 8 | Premier all 8 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 62.1129 | 68.0337 | 75.4862 | 61.9525 | 68.0337 | 75.4862 |
| 2 | 63.0486 | 69.0487 | 75.1662 | 62.7650 | 69.0487 | 75.1662 |
| 3 | 63.0557 | 69.0200 | 75.1100 | 62.7150 | 69.0200 | 75.1100 |
| 4 | 63.1914 | 68.7500 | 74.9025 | 62.6887 | 68.7500 | 74.9025 |
| 5 | 63.1586 | 68.4025 | 74.9312 | 62.4588 | 68.4025 | 74.9312 |
| 6 | 63.2071 | 68.3312 | 75.0275 | 62.4100 | 68.3312 | 75.0275 |
| 7 | 63.6286 | 68.3812 | 74.7563 | 62.7513 | 68.3812 | 74.7563 |
| 8 | 62.9571 | 68.2375 | 74.8038 | 62.1150 | 68.2375 | 74.8038 |
| 9 | 62.8800 | 68.2925 | 74.9250 | 61.9788 | 68.2925 | 74.9250 |
| 10 | 63.3829 | 68.3612 | 74.5975 | 62.5225 | 68.3612 | 74.5975 |
| 11 | 62.9743 | 68.2212 | 74.6112 | 62.3450 | 68.2212 | 74.6112 |
| 12 | 62.7614 | 68.2500 | 74.5912 | 62.2562 | 68.2500 | 74.5912 |
| 13 | 63.0557 | 68.1750 | 74.5350 | 62.6875 | 68.1750 | 74.5350 |
| 14 | 62.8800 | 68.2037 | 74.5975 | 62.5275 | 68.2037 | 74.5975 |
| 15 | 62.4514 | 68.3888 | 74.8063 | 62.3050 | 68.3888 | 74.8063 |
| 16 | 62.9357 | 68.1475 | 74.7288 | 62.8188 | 68.1475 | 74.7288 |
| 17 | 62.7088 | 68.7057 | 74.6937 | 62.7088 | 68.1100 | 74.6937 |
| 18 | 62.5400 | 68.2413 | 74.7850 | 62.8062 | 68.2413 | 74.7850 |
| 19 | 62.5775 | 68.6114 | 74.8125 | 62.5775 | 68.2225 | 74.8125 |
| 20 | 62.6375 | 68.4529 | 74.6813 | 62.6375 | 68.1387 | 74.6813 |

Every displayed division stayed within two OVR points of its season-one baseline. The automated regression repeats the check at seeds 42 and 9182.

## Finance samples

100 generated squads per row; mid-table finish is position 5. Values are annual net cash (mean, minimum, maximum).

| Division | Mid-table net | Promoted next-division first season |
| --- | --- | --- |
| Division Two | £1,568.88 (−£3,288 to £4,720) | Division One: £18,996.60 (£12,194 to £23,408); all nonnegative |
| Division One | £2,196.60 (−£4,606 to £6,608) | Premier: £27,137.76 (£17,424 to £33,440); all nonnegative |
| Premier Division | £3,137.76 (−£6,576 to £9,440) | — |

The 10-season diagnostic also reproduces a board debt warning and a forced 60%-value sale in season 9.
