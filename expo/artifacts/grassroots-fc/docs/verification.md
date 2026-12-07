# Current verification

These are actual seeded outputs from the current engine, not hand-entered targets.

## Grassroots Expo branch verification

The clean clone of `grassroots-expo` at baseline `7661d6bc77f2445f982aec3c54766675a4a4822c` reproduced the reported issues. Frozen install passed; typecheck failed because the parsed v3 clubs had legacy tempo fields and no required `style`; the full suite had **40 passed and 4 failed**, including three save parsing/migration failures and the debt message being masked by affordability.

After the save-schema migration, debt-check precedence, and regression-test updates, a clean checkout passed frozen install, typecheck, and all **45 tests**. The fix was pushed to `grassroots-expo` at commit `774341f81c77c1299ef4beaefd1ede035f0acd16`, and a new clone of that pushed commit passed the same checks. Exact baseline, pre-push, and post-push command transcripts are in `save-fix-verification.txt`.

## Commands and tests

```sh
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc test
pnpm --filter @workspace/grassroots-fc debug:seasons -- --save
```

TypeScript passed. The latest suite passed **76 tests, 0 failed**. `test-coverage.md` lists every test on one line. The debug command does not mutate the live career; its seeded JSON snapshot is saved under ignored `generated-artifacts/verification/engine-checks.json`.

## Ten-season career output

```text
seed=20261202 seasons=10 clubs=24 divisions=3 matches=1680 goals=4493
goals_per_match=2.674405 home=44.4048% draw=22.6190% away=32.9762%
```

Each season includes all three divisions: 56 games per division, 168 total, across 14 rounds.

| Season | Division | Pos | Age | Cash | Income | Wages | Debt warning | Forced sale | Matches D2/D1/Premier | Top 3 AI clubs by final position (squad OVR) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| 1 | Division Two | 8 | 26.83 | 73965 | 301185 | 307720 | no | none | 56/56/56 | Ironbridge United [club-2] 63.78; Frostgate Athletic [club-1] 62.50; Redwood Town [club-3] 58.22 |
| 2 | Division Two | 8 | 27.83 | 59169 | 292648 | 307944 | no | none | 56/56/56 | Cobalt Rovers [club-4] 63.50; Redwood Town [club-3] 61.17; Thistledown FC [club-7] 63.22 |
| 3 | Division Two | 6 | 28.83 | 48673 | 296148 | 307944 | no | none | 56/56/56 | Brambleford United [club-8] 63.00; Ashford Dynamo [club-5] 63.22; Eastmere Town [club-9] 63.56 |
| 4 | Division Two | 8 | 29.83 | 38511 | 296610 | 307272 | no | none | 56/56/56 | Thistledown FC [club-7] 63.06; Redwood Town [club-3] 64.00; Harbour Vale [club-15] 63.39 |
| 5 | Division Two | 8 | 30.83 | 24046 | 291131 | 306096 | no | none | 56/56/56 | Blackwater Athletic [club-17] 63.44; Cobalt Rovers [club-4] 64.67; Marlowe City [club-6] 62.78 |
| 6 | Division Two | 8 | 31.83 | 12363 | 292009 | 304192 | no | none | 56/56/56 | Ironbridge United [club-2] 62.83; Stonehaven FC [club-12] 64.67; Eastmere Town [club-9] 62.17 |
| 7 | Division Two | 6 | 30.67 | 8863 | 297320 | 302120 | no | none | 56/56/56 | Blackwater Athletic [club-17] 63.72; Eastmere Town [club-9] 61.72; Cobalt Rovers [club-4] 64.17 |
| 8 | Division Two | 8 | 28.56 | 4921 | 297454 | 301896 | no | none | 56/56/56 | Ashford Dynamo [club-5] 62.89; Cobalt Rovers [club-4] 63.28; Brambleford United [club-8] 64.39 |
| 9 | Division Two | 8 | 27.11 | 94457 | 292476 | 301840 | YES | Hugo Salgado → Aldercrest City (£98,400) | 56/56/56 | Brambleford United [club-8] 63.33; Harbour Vale [club-15] 62.00; Marlowe City [club-6] 62.00 |
| 10 | Division Two | 8 | 28.11 | 87069 | 291544 | 299432 | no | none | 56/56/56 | Cobalt Rovers [club-4] 63.89; Ironbridge United [club-2] 62.67; Blackwater Athletic [club-17] 63.33 |

AI identity and squad-rating trajectories (the first seven original clubs):

```text
club-1 Frostgate Athletic | 62.50 D2 | 66.33 D1 | 67.67 D1 | 68.06 D1 | 68.00 D1 | 67.72 D1 | 72.72 Prem | 69.89 D1 | 69.00 D1 | 73.50 Prem
club-2 Ironbridge United | 63.78 D2 | 66.78 D1 | 63.94 D2 | 63.11 D2 | 63.00 D2 | 62.83 D2 | 66.00 D1 | 67.22 D1 | 63.83 D2 | 62.67 D2
club-3 Redwood Town | 58.22 D2 | 61.17 D2 | 66.22 D1 | 64.00 D2 | 67.00 D1 | 72.56 Prem | 69.83 D1 | 69.39 D1 | 68.83 D1 | 73.00 Prem
club-4 Cobalt Rovers | 62.89 D2 | 63.50 D2 | 67.00 D1 | 67.94 D1 | 64.67 D2 | 67.28 D1 | 64.17 D2 | 63.28 D2 | 66.78 D1 | 63.89 D2
club-5 Ashford Dynamo | 63.06 D2 | 63.17 D2 | 63.22 D2 | 66.67 D1 | 67.83 D1 | 64.50 D2 | 63.28 D2 | 62.89 D2 | 66.33 D1 | 67.44 D1
club-6 Marlowe City | 61.78 D2 | 62.44 D2 | 62.72 D2 | 63.17 D2 | 62.78 D2 | 63.06 D2 | 62.11 D2 | 61.94 D2 | 62.00 D2 | 61.83 D2
club-7 Thistledown FC | 62.56 D2 | 63.22 D2 | 63.11 D2 | 63.06 D2 | 66.33 D1 | 67.56 D1 | 68.17 D1 | 72.94 Prem | 69.89 D1 | 69.06 D1
```

The two promotion boundaries cause larger year-to-year changes for promoted or relegated clubs; the club IDs and surviving player ratings persist, and recruitment works toward the destination division over multiple seasons.

## Live playback timing and commentary

Actual seeded 1× timing samples from the latest full test run:

| Score | Seed | Events | Scheduled playback |
| --- | ---: | ---: | ---: |
| 0–0 | 10 | 18 | 41.4 seconds |
| 2–1 | 17 | 20 | 52.0 seconds |
| 4–3 (7 goals) | 9 | 25 | 54.75 seconds |

The ordinary schedule has 20 seconds of quiet clock time, a one-second half-time pause,
two 0.9-second build-up steps and a 1.8-second goal reveal. Saves and dangerous misses
use the same build-up with a 1.2-second reveal. Discipline and injury events start at
1.2 seconds; low-danger misses and substitutions start at 0.5 seconds. Event-heavy
matches reduce minor-event time first; goal build-up remains at the full two steps.

Across 20 seeded matches, the variation check observed 354 chances and 673 unique
lines. The most common line appeared 3 times (0.85% of chances); the regression
checks that no exact line exceeds 10%. All six chance types have three alternatives
at each build-up step, and the text is identical regardless of whether the chance
ends in a goal, save, wide shot or block.

A complete 1× browser match (Grassroots FC 0–1 Redwood Town) reached half-time after
35.935 seconds and the full-time summary after **60.545 seconds**, with the second half
started immediately by the test. This is the actual browser wall time; the deterministic
schedule samples above are separate computed durations.

A Chromium run at 390×844 verified all eight Club tabs. Real wheel input from both the
header and body reached the Club footer; repeated touch swipes from either the header
or body reached the same final content. After a wheel gesture at the bottom, the footer
was visible in every tab (Club, Squad, Tactics, Transfers, League, Finances, Ground,
Debug); the Debug tab fit without scrolling.

The halftime and full-time screens were also exercised with touch and wheel input.
The halftime score/statistics/timeline and substitution controls render in a scroll
area; repeated swipes from both its header and content reached the bottom actions.
The full-time header moved with its score when swiped, and both wheel origins reached
the final player-rating row and Return button. The half-time state survived a browser
reload; a formation change, style change and one substitution then completed to the
full-time summary. The yellow-card border rendered as `rgb(197, 150, 0)`.

Measured scroll output (CSS pixels, 390×844 Chromium viewport):

| Screen | Content / viewport height | Maximum scroll | End reached |
| --- | ---: | ---: | --- |
| Club | 980 / 743 | 237 | wheel from header/body; repeated touch from header/body |
| Squad | 3856 / 743 | 3113 | wheel; final footer visible |
| Tactics | 2092 / 743 | 1349 | wheel; final footer visible |
| Transfers | 1454 / 743 | 711 | wheel; final footer visible |
| League | 1940 / 743 | 1197 | wheel; final footer visible |
| Finances | 913 / 743 | 170 | wheel; final footer visible |
| Ground | 2857 / 743 | 2114 | wheel; final footer visible |
| Debug | 743 / 743 | 0 | no scrolling needed; final footer visible |
| Half-time | 2198 / 731 | 1467 | repeated header/content touch; both bottom actions visible |
| Full-time | 1838 / 731 | 1107 | repeated header/content touch and wheel; final row/button visible |

## Equal teams and mismatch

Actual 20,000-game equal-60 sample from the latest full run:

```text
{"games":20000,"goalsPerMatch":2.67095,"homePct":43.815,"drawPct":26.02,"awayPct":30.165}
```

The second independent equal-team calibration sample from the same full run was
`{"games":20000,"goalsPerMatch":2.67695,"homePct":44.16,"drawPct":25.385,"awayPct":30.455}`.

Actual 5,000-game mismatch sample, 75 versus 60 OVR with 2,500 games at each venue:

```json
{
  "seed": 500015,
  "goalsPerMatch": 2.7632,
  "wins": 3481,
  "draws": 918,
  "losses": 601,
  "winPct": 69.62,
  "drawPct": 18.360000000000003,
  "lossPct": 12.02
}
```

## Formation and style matrix

Each cell contains 4,000 games, split evenly between home and away, against a balanced 60-OVR 4-4-2 Possession opponent. The nine balanced-squad PPGs span 1.311–1.357 (range 0.046).

| Formation | Style | Balanced PPG | Strong DEF PPG | Strong MID PPG | Strong FWD PPG | Fast PPG |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 4-4-2 | Possession | 1.356 | 1.355 | 1.973 | 1.601 | 1.405 |
| 4-4-2 | Counter-attack | 1.315 | 1.238 | 1.523 | 2.046 | 1.555 |
| 4-4-2 | High press | 1.322 | 1.766 | 1.553 | 1.536 | 1.363 |
| 4-3-3 | Possession | 1.353 | 1.235 | 1.569 | 1.813 | 1.645 |
| 4-3-3 | Counter-attack | 1.317 | 1.133 | 1.126 | 2.259 | 1.798 |
| 4-3-3 | High press | 1.311 | 1.647 | 1.145 | 1.796 | 1.593 |
| 5-3-2 | Possession | 1.357 | 1.501 | 1.792 | 1.598 | 1.437 |
| 5-3-2 | Counter-attack | 1.329 | 1.372 | 1.347 | 2.050 | 1.595 |
| 5-3-2 | High press | 1.317 | 1.918 | 1.372 | 1.552 | 1.391 |

## Tactical fit hints

Fit rankings use the match engine's shared positional and style multipliers.
The seeded 24-squad comparison evaluated all nine choices in 1,500 games per
choice against a balanced 4-4-2 Possession opponent at each generated squad's
rounded average OVR, alternating venues.
The predicted best was within 0.05 points per game of the measured best for
**21 of 24 squads** (target: 20); the worst observed gap was **0.106 PPG**.
The `TACTICAL_FIT_VALIDATION` row-level output is in the complete test transcript
under `generated-artifacts/verification/fresh-clone-tests.txt`.

Reproduce with:

```sh
pnpm --filter @workspace/grassroots-fc exec tsx --test --test-name-pattern='seeded fit ranking' tests/engine.test.ts
```

The paired halftime test used 2,000 games per choice. The measured best-fit tactic
earned **1.926 PPG** in the second half (1.0055 goals for, 0.3455 against), compared
with **1.397 PPG** for the poor fit (0.707 goals for, 0.5965 against), a **+0.529 PPG**
difference.

Balanced-team goals and shots per game (for/against), same samples:

| Formation | Style | Goals F/A | Shots F/A |
| --- | --- | --- | --- |
| 4-4-2 | Possession | 1.296 / 1.316 | 8.701 / 8.804 |
| 4-4-2 | Counter-attack | 1.262 / 1.323 | 8.321 / 9.166 |
| 4-4-2 | High press | 1.307 / 1.387 | 8.805 / 9.226 |
| 4-3-3 | Possession | 1.300 / 1.319 | 8.839 / 8.942 |
| 4-3-3 | Counter-attack | 1.265 / 1.323 | 8.450 / 9.294 |
| 4-3-3 | High press | 1.307 / 1.396 | 8.940 / 9.379 |
| 5-3-2 | Possession | 1.296 / 1.313 | 8.572 / 8.663 |
| 5-3-2 | Counter-attack | 1.271 / 1.313 | 8.219 / 9.024 |
| 5-3-2 | High press | 1.306 / 1.381 | 8.668 / 9.089 |

## Stadium and 20-season division health

Full occupancy plus tier 7 versus baseline, 20,000 paired games each, seed 20261204:

```text
baseline:    8,865 wins / 5,064 draws / 6,071 losses = 44.325% home wins
full + tier7: 9,781 wins / 4,971 draws / 5,248 losses = 48.905% home wins
increase: +4.580 percentage points
```

AI-only and all-eight-club average OVR per division, seed 20261202:

| Season | D2 AI | D1 AI | Premier AI | D2 all 8 | D1 all 8 | Premier all 8 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 62.1129 | 68.0337 | 75.4862 | 61.9738 | 68.0337 | 75.4862 |
| 2 | 63.2614 | 68.4788 | 75.5200 | 62.9787 | 68.4788 | 75.5200 |
| 3 | 63.4829 | 68.7150 | 75.1875 | 63.0887 | 68.7150 | 75.1875 |
| 4 | 63.4943 | 68.9150 | 75.0337 | 62.9537 | 68.9150 | 75.0337 |
| 5 | 63.4286 | 68.3738 | 75.3400 | 62.6600 | 68.3738 | 75.3400 |
| 6 | 63.2071 | 68.5000 | 75.0425 | 62.2088 | 68.5000 | 75.0425 |
| 7 | 62.6500 | 68.4025 | 74.9987 | 61.6937 | 68.4025 | 74.9987 |
| 8 | 62.9443 | 68.3413 | 74.8938 | 61.9437 | 68.3413 | 74.8938 |
| 9 | 62.8886 | 68.3812 | 74.8062 | 61.5975 | 68.3812 | 74.8062 |
| 10 | 63.0014 | 68.2912 | 74.8188 | 61.6612 | 68.2912 | 74.8188 |
| 11 | 62.8157 | 68.4850 | 74.5900 | 61.9225 | 68.4850 | 74.5900 |
| 12 | 62.9786 | 68.3875 | 74.4725 | 62.1275 | 68.3875 | 74.4725 |
| 13 | 62.6757 | 68.2763 | 74.5913 | 61.8550 | 68.2763 | 74.5913 |
| 14 | 62.8800 | 68.2025 | 74.5350 | 62.0337 | 68.2025 | 74.5350 |
| 15 | 62.8886 | 68.1325 | 74.6875 | 62.2775 | 68.1325 | 74.6875 |
| 16 | 62.6743 | 68.1050 | 74.8762 | 62.2362 | 68.1050 | 74.8762 |
| 17 | 62.6237 | 68.5871 | 74.6663 | 62.6237 | 67.5550 | 74.6663 |
| 18 | 62.2600 | 68.2987 | 74.7625 | 62.0750 | 68.2987 | 74.7625 |
| 19 | 62.5871 | 68.3262 | 74.7575 | 62.4300 | 68.3262 | 74.7575 |
| 20 | 62.4529 | 68.4325 | 74.7563 | 62.5000 | 68.4325 | 74.7563 |

Every displayed division stayed within two OVR points of its season-one baseline. The automated regression repeats the check at seeds 42 and 9182.

## Finance samples

100 generated squads per row; mid-table finish is position 5. Values are annual net cash (mean, minimum, maximum).

| Division | Mid-table net | Promoted next-division first season |
| --- | --- | --- |
| Division Two | £1,568.88 (−£3,288 to £4,720) | Division One: £18,996.60 (£12,194 to £23,408); all nonnegative |
| Division One | £2,196.60 (−£4,606 to £6,608) | Premier: £27,137.76 (£17,424 to £33,440); all nonnegative |
| Premier Division | £3,137.76 (−£6,576 to £9,440) | — |

The 10-season diagnostic also reproduces a board debt warning and a forced 60%-value sale in season 9.
