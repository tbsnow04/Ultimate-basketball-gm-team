# Match, tactics and finances verification

The simulator remains separate from the React Native screens. The tactics and finances screens now expose the changed choices and budget projection.

## Match model

The engine processes 90 minutes chronologically, with six possession sequences per minute. Attack quality uses the active forward/midfield group; defence quality uses defenders and the goalkeeper. Possession is the count of simulated sequences, not a random percentage.

Each sequence may break down or produce one chance. Chance volume responds to the attack-versus-defence matchup, venue, stadium bonus, formation, style and the active lineup. Chances choose a shooter using shooting, speed, composure and position; an active teammate may assist. Chance type and shooter-versus-goalkeeper quality determine goals, saves, wide shots and blocks. Scores, shots, shots on target and possession are event-derived. Matchup scaling redistributes chances toward the stronger attacking unit without letting a skill mismatch inflate the league-wide chance total.

Each chance is persisted with its minute, attacker, optional assister, goalkeeper, type and outcome. Supported types are `open_play`, `through_ball`, `cross`, `set_piece`, `counter_attack` and `pressing_turnover`. Substitution events keep the replaced player's ID. Save migration accepts earlier Expo v3 results with no chance data and v2 careers with the old tempo labels.

## Tactical effects

- **4-3-3** benefits a forward-heavy squad and exposes more space to opposing attacks.
- **5-3-2** benefits a defender-heavy squad and suppresses opposing chances.
- **4-4-2** suits a midfield-heavy or balanced roster.
- **Possession** uses passing and composure to keep the ball, limit the opponent's chances and create fewer, higher-quality chances.
- **Counter-attack** uses speed and shooting, accepts less possession and creates higher-value breaks.
- **High press** uses stamina and tackling; both teams get more transition chances and the pressing team carries extra late injury risk.

AI clubs receive the formation and style recommended for their roster. The recommendation is also shown on the tactics screen; a player can override both choices.

## Calibration runs

- Equal 60-OVR teams: 20,000 matches, checking approximately 2.7 goals and the 45/25/30 home/draw/away split.
- Quality mismatch: 75 versus 60 OVR, 5,000 matches, 2,500 at each venue.
- Tactics: five squad archetypes × three formations × three styles, 4,000 matches per cell (2,000 at each venue). Each cell reuses paired per-game seeds. The nine balanced-roster PPGs are checked within 0.05; a roster-matched tactic must lead its next-best choice by at least 0.10 PPG.
- Stadium: paired 20,000-match samples compare no bonus to full occupancy plus tier 7 (bonus 2). The target is a 4–6 percentage-point home-win increase.
- Career scoring: 1,680 matches over ten seasons and all three divisions; target 2.6–2.8 goals per match.
- Division health: all three divisions run 20 seasons with promotion/relegation; AI-only and full-division averages stay within two OVR points of season one.
- Finances: 100 generated squads per division check mid-table annual net within ±£10,000; promoted squads check a mid-table first season including the promotion bonus.

## Debt and sales

Below-zero cash sets a board warning and blocks purchases and development. If the club remains below zero at season end, the most valuable player is sold to an AI club for 60% value; the event and amount are stored in the season summary. Quick sale uses the same price and transfer path immediately, while keeping the user's squad playable.

Position prizes scale by division, and promotion adds a bonus. The finances screen projects season-end cash using current matchday income and costs, a mid-table prize and no assumed transfer or development activity.

## Reproduce

```sh
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc test
pnpm --filter @workspace/grassroots-fc debug:seasons -- --save
```

The debug command prints the ten-season table, mismatch trial, full 45-cell PPG table, stadium result, 20-season division averages and 100-seed finance check. `--save` also writes JSON to ignored `generated-artifacts/verification/engine-checks.json`.
