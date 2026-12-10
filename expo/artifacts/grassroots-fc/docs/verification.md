# Current verification

These are actual outputs from the current local implementation, not hand-entered targets.

## Current task verification

The current implementation passed app typecheck and the full local suite (**157 tests, 0 failed**). The Playwright suite passed **9/9** at mobile-sized viewports, including the contract clause on profile and renewal screens.

Starting contract assignment was checked across 50 new worlds: remaining-season buckets were **4,800 / 4,800 / 4,800 / 3,600 / 3,600** across the five lengths, with a maximum of **5/18 players (27.8%)** expiring together. Players aged 30+ averaged **1.31 years** remaining; high-rated players aged 23 or younger averaged **4.43 years**.

### Ten-season no-action career

Seed `20261202`, starting cash £80,000. Average squad age stayed **25.56–27.50**; final cash was **£87,140** (change **+£7,140**).

| Season | Division | Pos | Avg age | Cash | Income | Wages | Net |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Division Two | 8 | 25.56 | 78,559 | 299,779 | 307,720 | -7,941 |
| 2 | Division Two | 4 | 25.83 | 90,326 | 298,663 | 308,896 | -10,233 |
| 3 | Division Two | 6 | 25.94 | 85,806 | 304,924 | 310,744 | -5,820 |
| 4 | Division Two | 4 | 26.06 | 88,978 | 301,868 | 311,696 | -9,828 |
| 5 | Division Two | 5 | 25.72 | 86,144 | 302,258 | 312,592 | -10,334 |
| 6 | Division Two | 2 | 26.50 | 112,456 | 308,920 | 313,208 | -4,288 |
| 7 | Division One | 7 | 27.06 | 110,917 | 428,661 | 439,460 | -10,799 |
| 8 | Division Two | 5 | 27.22 | 89,129 | 302,464 | 325,752 | -23,288 |
| 9 | Division Two | 8 | 27.28 | 69,413 | 299,600 | 319,816 | -20,216 |
| 10 | Division Two | 2 | 27.50 | 87,140 | 300,055 | 312,928 | -12,873 |

### Ten-season auto-manager career

The auto-manager renewed **28** expiring players at their requested terms when their OVR was at least the current division average. Final cash was **£130,858** (change **+£50,858**); the lowest season-end balance was **£64,595**.

| Season | Division | Pos | Renewals | Avg age | Cash | Income | Wages | Net |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Division Two | 8 | 0 | 25.56 | 78,559 | 299,779 | 307,720 | -7,941 |
| 2 | Division Two | 4 | 0 | 25.83 | 90,326 | 298,663 | 308,896 | -10,233 |
| 3 | Division Two | 6 | 2 | 26.17 | 85,806 | 304,924 | 310,744 | -5,820 |
| 4 | Division Two | 5 | 2 | 26.17 | 75,989 | 301,723 | 313,040 | -11,317 |
| 5 | Division Two | 6 | 10 | 26.33 | 64,595 | 301,242 | 313,936 | -12,694 |
| 6 | Division Two | 1 | 4 | 26.89 | 103,029 | 308,566 | 319,732 | -11,166 |
| 7 | Division One | 6 | 1 | 26.72 | 139,407 | 439,300 | 447,342 | -8,042 |
| 8 | Division One | 8 | 1 | 27.11 | 123,282 | 428,921 | 445,746 | -16,825 |
| 9 | Division Two | 7 | 3 | 27.67 | 100,824 | 300,266 | 323,624 | -23,358 |
| 10 | Division Two | 1 | 5 | 27.78 | 130,858 | 306,810 | 320,376 | -13,566 |

Division income multipliers match wage multipliers at **1.0 / 1.4 / 2.0**. All **100/100** mid-table samples per division stayed within ±£10,000 before objectives: Division Two mean −£114 (range −£4,954 to £3,026), Division One mean −£158 (−£6,958 to £4,256), and Premier mean −£226 (−£9,922 to £6,066). All 100 first-season promotion samples remained positive: Division Two → Division One mean £12,442 (range £5,642–£16,856), Division One → Premier mean £17,774 (£8,078–£24,066).

Existing contract wages step up with the destination division multiplier on promotion. The promotion bonus was reduced from £12,000 to £9,000 per division multiplier so the no-action and auto-manager decade targets hold without changing income scaling; promotion samples remain positive.

The three-seed, 20-season division-strength regression passed for both AI-only and full-division averages. Maximum AI/full-division deviations were **1.631/1.907** (seed `20261202`), **1.756/1.915** (seed `42`), and **1.875/1.486** (seed `9182`). Seed `20261202` recorded **1,002 AI signings** and **775 retiree vacancies**.

## Wonderkid gem validation

The seeded 5,000-candidate check covers 1,250 candidates at each Academy level. It found **226 gems (4.52%)**, with 57 at Level 1, 69 at Level 2, 53 at Level 3 and 47 at Level 4. Gem true potential stayed between 64 and 90; all 5,000 true-potential values remained inside their shown ranges. The paid-scout regression confirms only a paid scout sets discovered status, reveals the exact note and star, and save/load preserves both discovered and undiscovered gems.

Academy graduates receive the cap only on promotion for new cohorts; old `academyGraduate` flags are preserved. A discovered gem retains its star through promotion, match ratings, and transfer to another club. Player detail rows explain each badge.

## Commands and tests

```sh
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc run test
pnpm --filter @workspace/grassroots-fc run debug:seasons -- --save
pnpm --filter @workspace/grassroots-fc exec expo export --platform ios --platform android --output-dir ../../generated-artifacts/native-check
```

Typecheck and all 157 tests passed. The debug command does not mutate the live career; its seeded JSON snapshot is saved under ignored `generated-artifacts/verification/engine-checks.json`.

## Previous ten-season baseline (superseded above)

```text
seed=20261202 seasons=10 clubs=24 divisions=3 matches=1680 goals=4528
goals_per_match=2.695238 home=43.9286% draw=23.2738% away=32.7976%
```

Each season includes all three divisions: 56 games per division, 168 total, across 14 rounds.

| Season | Division | Pos | Age | Cash | Income | Wages | Debt warning | Forced sale | Matches D2/D1/Premier | Top 3 AI clubs by final position (squad OVR) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| 1 | Division Two | 8 | 26.83 | 79965 | 301185 | 307720 | no | none | 56/56/56 | Ironbridge United [club-2] 63.78; Frostgate Athletic [club-1] 62.50; Redwood Town [club-3] 58.22 |
| 2 | Division Two | 8 | 27.83 | 69307 | 290786 | 307944 | no | none | 56/56/56 | Cobalt Rovers [club-4] 63.50; Redwood Town [club-3] 61.17; Thistledown FC [club-7] 63.22 |
| 3 | Division Two | 6 | 28.83 | 71377 | 293714 | 307944 | no | none | 56/56/56 | Brambleford United [club-8] 63.00; Ashford Dynamo [club-5] 63.22; Eastmere Town [club-9] 63.56 |
| 4 | Division Two | 8 | 29.83 | 63555 | 298950 | 307272 | no | none | 56/56/56 | Thistledown FC [club-7] 63.06; Redwood Town [club-3] 64.00; Harbour Vale [club-15] 63.39 |
| 5 | Division Two | 8 | 30.83 | 52715 | 288756 | 306096 | no | none | 56/56/56 | Blackwater Athletic [club-17] 63.44; Cobalt Rovers [club-4] 64.67; Marlowe City [club-6] 62.78 |
| 6 | Division Two | 8 | 31.83 | 38433 | 289410 | 304192 | no | none | 56/56/56 | Ironbridge United [club-2] 62.83; Stonehaven FC [club-12] 64.67; Eastmere Town [club-9] 62.17 |
| 7 | Division Two | 6 | 30.67 | 46025 | 293412 | 302120 | no | none | 56/56/56 | Blackwater Athletic [club-17] 63.72; Eastmere Town [club-9] 61.72; Cobalt Rovers [club-4] 64.17 |
| 8 | Division Two | 8 | 28.56 | 49964 | 299335 | 301896 | no | none | 56/56/56 | Ashford Dynamo [club-5] 62.89; Cobalt Rovers [club-4] 63.28; Brambleford United [club-8] 64.39 |
| 9 | Division Two | 8 | 27.61 | 39823 | 291199 | 301840 | no | none | 56/56/56 | Brambleford United [club-8] 63.33; Harbour Vale [club-15] 62.00; Marlowe City [club-6] 62.00 |
| 10 | Division Two | 6 | 27.44 | 55448 | 294213 | 300888 | no | none | 56/56/56 | Ironbridge United [club-2] 62.67; Cobalt Rovers [club-4] 63.89; Crownfield United [club-18] 64.17 |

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

Measured scroll output (CSS pixels, 390×844 Chromium viewport) from the previous baseline, captured before the new Club objective panel. The current 402×1600 preview shows the objective panel and the Club footer rendering.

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
| 9 | 62.8886 | 68.3812 | 74.8062 | 61.7775 | 68.3812 | 74.8062 |
| 10 | 62.8257 | 68.2912 | 74.8188 | 61.8612 | 68.2912 | 74.8188 |
| 11 | 62.8243 | 68.2338 | 74.7913 | 62.1587 | 68.2338 | 74.7913 |
| 12 | 63.0314 | 68.1662 | 74.5562 | 62.4025 | 68.1662 | 74.5562 |
| 13 | 63.1257 | 67.7475 | 74.7437 | 62.4500 | 67.7475 | 74.7437 |
| 14 | 63.1257 | 67.8037 | 74.6088 | 62.5550 | 67.8037 | 74.6088 |
| 15 | 62.8186 | 68.5075 | 74.1100 | 62.3063 | 68.5075 | 74.1100 |
| 16 | 62.5400 | 68.2987 | 74.5550 | 62.2500 | 68.2987 | 74.5550 |
| 17 | 62.7229 | 68.1175 | 74.5425 | 62.5075 | 68.1175 | 74.5425 |
| 18 | 62.7057 | 68.2275 | 74.7638 | 62.5475 | 68.2275 | 74.7638 |
| 19 | 63.2700 | 68.2775 | 74.4925 | 63.0487 | 68.2775 | 74.4925 |
| 20 | 63.0243 | 68.1950 | 74.6462 | 62.8825 | 68.1950 | 74.6462 |

Every displayed division stayed within two OVR points of its season-one baseline. The automated regression repeats the check at seeds 42 and 9182.

## Board objective calibration

Across three fixed seeds and twenty seasons per seed, an unchanged club met its main goal in **27 of 60 seasons (45%)**, inside the 45–65% target band. Side goals were passively tracked; no purchases, tactical changes or objective-specific actions were used.

```json
{
  "seeds": [20261221, 20261222, 20261223],
  "seasons": 20,
  "completed": 27,
  "totalSeasons": 60,
  "overallCompletionRate": 0.45,
  "rows": [
    {"seed": 20261221, "completed": 8, "completionRate": 0.4},
    {"seed": 20261222, "completed": 11, "completionRate": 0.55},
    {"seed": 20261223, "completed": 8, "completionRate": 0.4}
  ]
}
```

## Finance samples

100 generated squads per row; each sample includes eight signed Level-2 academy players and their payroll. Mid-table finish is position 5. Values include objective rewards; base net excludes them. Promoted samples use the new division's rates.

| Division | Mid-table net (mean; min–max, with rewards) | Base net (mean; min–max) | Promoted first season (mean; all nonnegative) |
| --- | --- | --- | --- |
| Division Two | £13,386.78; £1,046–£24,026 | -£113.22; -£4,954–£3,026 | Division One: £47,641.66; base mean £16,641.66 |
| Division One | £30,841.66; £24,070–£35,228 | -£158.34; -£6,930–£4,228 | Premier: £66,773.14; base mean £23,773.14 |
| Premier Division | £42,773.14; £33,092–£49,038 | -£226.86; -£9,908–£6,038 | — |

Mean main/side rewards are £7,500/£6,000 in Division Two, £22,000/£9,000 in Division One, and £31,000/£12,000 in the Premier Division. All three base mid-table samples stay within ±£10,000 of break-even; every promoted sample remains nonnegative after the rewards.

This current 10-season seed produced no debt warning or forced sale; objective rewards are reported separately from operating income.

## Youth Academy

The Youth Academy is a standalone £35,000 facility, available independently of stadium progress. Academy level upgrades still cost £30,000, £60,000 and £100,000 for Levels 2–4. Level configuration is:

| Level | Spaces | Signings per intake | Candidates per intake |
| ---: | ---: | ---: | ---: |
| 1 | 8 | 3 | 6 |
| 2 | 10 | 4 | 7 |
| 3 | 12 | 5 | 8 |
| 4 | 14 | 6 | 9 |

Candidate OVR is 35–50 at age 15–16. Potential stays hidden inside a range with a randomized midpoint; Scouting, paid scouting and age narrow the stored range without widening it or excluding true potential. Across 5,000 generated Level-4 candidates, the observed mean of true potential minus range midpoint was **0.021** with standard deviation **7.256**; all 5,000 contained true potential, and all 5,000 scouting and aging ranges stayed inside their previous range and contained true potential. A 100-sample growth check for the same age-16 profile at Level 2 measured mean OVR gains of **1.08** for Low-time loans, **2.17** for Academy training and **5.16** for High-time loans. A Level-4 Academy averaged **2.60**, and adding one training facility at Level 2 averaged **2.64**.

Actual range validation output:

```json
{
  "seed": 20261240,
  "samples": 5000,
  "selection": "real generated Level-4 candidates, ages 15–16",
  "truePotentialContained": 5000,
  "meanTrueMinusMidpoint": 0.021,
  "standardDeviation": 7.256,
  "scoutingNarrowingContained": 5000,
  "ageNarrowingContained": 5000
}
```

League loan offers use the selected club's actual starting XI average. A player qualifies for High time when they are no more than 6 OVR below that average (stronger players also qualify); Medium applies at a 7–14 OVR deficit, and Low applies above 14. Academy players aged 17+ receive two eligible same-or-lower-division league destinations and one of four named non-league destinations. These fictional destinations do not join league tables or fixtures; they provide guaranteed Regular playing time and pay the player's wages. Non-league development is now **+3.0 OVR at age 16** and **+2.85 at age 17** before the same age factors used by other routes. This is a reduction from the initial +3.5 route after the committed scenario exceeded its target; all other growth rates remain unchanged. First-team players still receive three league offers only.

The three-seed cohort diagnostic runs ten intake seasons, then follows the signed cohort until players are promoted or released at age 19 and promoted players reach age 21. At 19 it promotes a player when current OVR is at least six below the original division average or the potential-range midpoint is at least 70; otherwise it releases him. It scouts the top two visible potential estimates per intake and signs up to the Academy's slots and available capacity. It assumes facilities and upgrades are already built, charges paid scouting, and excludes fixtures and wages. It accepts the best playing-time grade in the order High, Regular, Medium, Low. Promoted players are tracked outside the first-team roster limit.

**Scenario A** uses Academy Level 2, Scouting and Training Pitch:

| Seed | Signed | Reached division average | Reached 70+ by 21 | Offers (H/R/M/L) | Accepted (H/R/M/L) | Promoted / released |
| ---: | ---: | ---: | ---: | --- | --- | --- |
| 20261230 | 30 | 0 | 0 | 0 / 60 / 41 / 79 | 0 / 60 / 0 / 0 | 0 / 30 |
| 20261231 | 29 | 1 | 1 | 1 / 58 / 50 / 65 | 1 / 57 / 0 / 0 | 1 / 28 |
| 20261232 | 28 | 1 | 0 | 2 / 56 / 76 / 34 | 1 / 55 / 0 / 0 | 1 / 27 |
| **Total** | **87** | **2** | **1** | **3 / 174 / 167 / 178** | **2 / 172 / 0 / 0** | **2 / 85** |

**Scenario B** adds Academy Level 4 and Indoor Training:

| Seed | Signed | Reached division average | Reached 70+ by 21 | Offers (H/R/M/L) | Accepted (H/R/M/L) | Promoted / released |
| ---: | ---: | ---: | ---: | --- | --- | --- |
| 20261230 | 41 | 8 | 8 | 10 / 82 / 87 / 67 | 9 / 73 / 0 / 0 | 8 / 33 |
| 20261231 | 42 | 8 | 8 | 15 / 84 / 87 / 66 | 11 / 73 / 0 / 0 | 8 / 34 |
| 20261232 | 43 | 3 | 3 | 3 / 86 / 90 / 79 | 3 / 83 / 0 / 0 | 3 / 40 |
| **Total** | **126** | **19** | **19** | **28 / 252 / 265 / 211** | **23 / 229 / 0 / 0** | **19 / 107** |

Across three seeds, Scenario A produced 1 player at 70+ (0.33 per seed), below the 2–4 target. Scenario B produced 19 (6.33 per seed), with results of 8, 8 and 3; two seeds remain above the 4–6 target. Reducing non-league development from 3.5 to 3.0 lowered the B total from the initial 22 to 19, but the targets are not fully met. Each seed spent £30,000 on 20 paid scouts.

## Stadium track and independent facilities

The 17 stadium milestones stay in their original order. The seven original facilities now have separate one-time purchases at their unchanged prices: Training Pitch £20,000; Medical & Sports Science £30,000; Youth Academy £35,000; Scouting & Video Analysis £26,000; Club Store £25,000; Club Offices £28,000; Indoor Training Facility £60,000. All are available in any order, and both facility and stadium construction are blocked while cash is negative.

Actual repriced stadium cost table (total **£11,250,000**):

| Step | Milestone | Cost |
| ---: | --- | ---: |
| 1 | Original Ground | £0 |
| 2 | Grass Banking | £100,000 |
| 3 | Terracing | £150,000 |
| 4 | Covered Stand | £200,000 |
| 5 | Full Roof | £250,000 |
| 6 | Modern Bowl | £300,000 |
| 7 | Big Screen | £350,000 |
| 8 | Premium Pitch | £400,000 |
| 9 | Team Dugouts | £450,000 |
| 10 | Second Tier | £500,000 |
| 11 | Grand Entrance | £550,000 |
| 12 | Perimeter Upgrade | £850,000 |
| 13 | Pitch Advertising | £1,000,000 |
| 14 | Executive Boxes | £1,200,000 |
| 15 | Club Monument | £1,400,000 |
| 16 | Third Tier | £1,650,000 |
| 17 | Women's Stadium | £1,900,000 |

The 20-season budget scenario buys Club Store and Club Offices when affordable, then invests available positive cash in consecutive stadium steps. It assumes 2nd place in lower divisions and 4th in the Premier Division to model a well-run club that earns promotion when possible. **These finish positions are scenario inputs, not match-result predictions:** all fixtures and matchday cashflows are simulated, then the final table is set to the stated position before rewards and promotion. The table shows the reached stadium step after purchases each season.

| Seed | Season | Division | Assumed position | Reached step | Upgrade(s) | Cash after purchases | Cash after season |
| ---: | ---: | --- | ---: | --- | --- | ---: | ---: |
| 20261241 | 1 | Division Two | 2 | Original Ground | — | £27,000 | £155,789 |
| 20261241 | 2 | Division One | 2 | Grass Banking | Grass Banking | £55,789 | £637,048 |
| 20261241 | 3 | Premier Division | 4 | Full Roof | Terracing, Covered Stand, Full Roof | £37,048 | £846,619 |
| 20261241 | 4 | Premier Division | 4 | Big Screen | Modern Bowl, Big Screen | £196,619 | £1,041,459 |
| 20261241 | 5 | Premier Division | 4 | Team Dugouts | Premium Pitch, Team Dugouts | £191,459 | £1,049,743 |
| 20261241 | 6 | Premier Division | 4 | Second Tier | Second Tier | £549,743 | £1,380,850 |
| 20261241 | 7 | Premier Division | 4 | Grand Entrance | Grand Entrance | £830,850 | £1,619,782 |
| 20261241 | 8 | Premier Division | 4 | Perimeter Upgrade | Perimeter Upgrade | £769,782 | £1,561,214 |
| 20261241 | 9 | Premier Division | 4 | Pitch Advertising | Pitch Advertising | £561,214 | £1,396,007 |
| 20261241 | 10 | Premier Division | 4 | Executive Boxes | Executive Boxes | £196,007 | £1,011,428 |
| 20261241 | 11 | Premier Division | 4 | Executive Boxes | — | £1,011,428 | £1,789,120 |
| 20261241 | 12 | Premier Division | 4 | Club Monument | Club Monument | £389,120 | £1,146,260 |
| 20261241 | 13 | Premier Division | 4 | Club Monument | — | £1,146,260 | £1,908,066 |
| 20261241 | 14 | Premier Division | 4 | Third Tier | Third Tier | £258,066 | £1,079,479 |
| 20261241 | 15 | Premier Division | 4 | Third Tier | — | £1,079,479 | £1,868,776 |
| 20261241 | 16 | Premier Division | 4 | Third Tier | — | £1,868,776 | £2,619,880 |
| 20261241 | 17 | Premier Division | 4 | Women's Stadium | Women's Stadium | £719,880 | £1,529,383 |
| 20261241 | 18 | Premier Division | 4 | Women's Stadium | — | £1,529,383 | £2,325,878 |
| 20261241 | 19 | Premier Division | 4 | Women's Stadium | — | £2,325,878 | £3,166,386 |
| 20261241 | 20 | Premier Division | 4 | Women's Stadium | — | £3,166,386 | £4,078,533 |
| 20261242 | 1 | Division Two | 2 | Original Ground | — | £27,000 | £148,432 |
| 20261242 | 2 | Division One | 2 | Grass Banking | Grass Banking | £48,432 | £642,629 |
| 20261242 | 3 | Premier Division | 4 | Full Roof | Terracing, Covered Stand, Full Roof | £42,629 | £981,432 |
| 20261242 | 4 | Premier Division | 4 | Big Screen | Modern Bowl, Big Screen | £331,432 | £1,345,126 |
| 20261242 | 5 | Premier Division | 4 | Team Dugouts | Premium Pitch, Team Dugouts | £495,126 | £1,402,648 |
| 20261242 | 6 | Premier Division | 4 | Grand Entrance | Second Tier, Grand Entrance | £352,648 | £1,197,038 |
| 20261242 | 7 | Premier Division | 4 | Perimeter Upgrade | Perimeter Upgrade | £347,038 | £1,205,809 |
| 20261242 | 8 | Premier Division | 4 | Pitch Advertising | Pitch Advertising | £205,809 | £1,037,795 |
| 20261242 | 9 | Premier Division | 4 | Pitch Advertising | — | £1,037,795 | £1,858,179 |
| 20261242 | 10 | Premier Division | 4 | Executive Boxes | Executive Boxes | £658,179 | £1,472,285 |
| 20261242 | 11 | Premier Division | 4 | Club Monument | Club Monument | £72,285 | £899,368 |
| 20261242 | 12 | Premier Division | 4 | Club Monument | — | £899,368 | £1,774,045 |
| 20261242 | 13 | Premier Division | 4 | Third Tier | Third Tier | £124,045 | £994,818 |
| 20261242 | 14 | Premier Division | 4 | Third Tier | — | £994,818 | £1,855,833 |
| 20261242 | 15 | Premier Division | 4 | Third Tier | — | £1,855,833 | £2,655,584 |
| 20261242 | 16 | Premier Division | 4 | Women's Stadium | Women's Stadium | £755,584 | £1,553,836 |
| 20261242 | 17 | Premier Division | 4 | Women's Stadium | — | £1,553,836 | £2,384,844 |
| 20261242 | 18 | Premier Division | 4 | Women's Stadium | — | £2,384,844 | £3,224,431 |
| 20261242 | 19 | Premier Division | 4 | Women's Stadium | — | £3,224,431 | £4,005,485 |
| 20261242 | 20 | Premier Division | 4 | Women's Stadium | — | £4,005,485 | £4,740,282 |
| 20261243 | 1 | Division Two | 2 | Original Ground | — | £27,000 | £158,020 |
| 20261243 | 2 | Division One | 2 | Grass Banking | Grass Banking | £58,020 | £645,131 |
| 20261243 | 3 | Premier Division | 4 | Full Roof | Terracing, Covered Stand, Full Roof | £45,131 | £900,010 |
| 20261243 | 4 | Premier Division | 4 | Big Screen | Modern Bowl, Big Screen | £250,010 | £1,236,440 |
| 20261243 | 5 | Premier Division | 4 | Team Dugouts | Premium Pitch, Team Dugouts | £386,440 | £1,274,079 |
| 20261243 | 6 | Premier Division | 4 | Grand Entrance | Second Tier, Grand Entrance | £224,079 | £1,024,331 |
| 20261243 | 7 | Premier Division | 4 | Perimeter Upgrade | Perimeter Upgrade | £174,331 | £998,975 |
| 20261243 | 8 | Premier Division | 4 | Perimeter Upgrade | — | £998,975 | £1,757,608 |
| 20261243 | 9 | Premier Division | 4 | Pitch Advertising | Pitch Advertising | £757,608 | £1,475,318 |
| 20261243 | 10 | Premier Division | 4 | Executive Boxes | Executive Boxes | £275,318 | £940,724 |
| 20261243 | 11 | Premier Division | 4 | Executive Boxes | — | £940,724 | £1,592,689 |
| 20261243 | 12 | Premier Division | 4 | Club Monument | Club Monument | £192,689 | £924,254 |
| 20261243 | 13 | Premier Division | 4 | Club Monument | — | £924,254 | £1,655,730 |
| 20261243 | 14 | Premier Division | 4 | Third Tier | Third Tier | £5,730 | £736,927 |
| 20261243 | 15 | Premier Division | 4 | Third Tier | — | £736,927 | £1,454,357 |
| 20261243 | 16 | Premier Division | 4 | Third Tier | — | £1,454,357 | £2,164,629 |
| 20261243 | 17 | Premier Division | 4 | Women's Stadium | Women's Stadium | £264,629 | £1,142,817 |
| 20261243 | 18 | Premier Division | 4 | Women's Stadium | — | £1,142,817 | £2,138,592 |
| 20261243 | 19 | Premier Division | 4 | Women's Stadium | — | £2,138,592 | £3,148,821 |
| 20261243 | 20 | Premier Division | 4 | Women's Stadium | — | £3,148,821 | £4,161,631 |

Grand Entrance was reached in seasons **7, 6 and 6**; Women's Stadium was reached in seasons **17, 16 and 17** across the three seeds.
