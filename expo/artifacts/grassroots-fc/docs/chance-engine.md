# Chance-based engine review

This change is engine-only. No screen, UI component, style, navigation, or context-provider file was changed.

## Causal match model

`sim.ts` processes 90 minutes chronologically. Each minute has six possession sequences, allocated using the active teams' attacking quality. The observed share of those 540 sequences is possession. A sequence may break down without producing a chance.

Chance frequency depends on the active FWD/MID unit versus the opponent's DEF/GK unit, venue, ground bonus, formation and tempo. Missing players reduce unit strength; sending-offs and actual substitutions change active players before subsequent chances.

Each shot is one chance event. Shooter selection is weighted by shooting, speed and composure, plus positional involvement. A separately weighted active teammate can supply the chance. Open play, through balls, crosses and set pieces have different conversion difficulty. Finishing versus the active goalkeeper decides conversion; non-goals become saves, wide shots or blocks. There is no Poisson goal count and no filler-shot pass.

Score, shots, shots on target and goal/assist statistics reconcile exactly with the chance events. Corners arise from deflected blocks. Fouls currently count the card incidents, not a complete non-card foul model.

Every shot event contains its minute, team, shooter, optional assister, and a `chance` object:

```ts
{
  attackerId: number;
  assisterId?: number;
  goalkeeperId?: number;
  type: 'open_play' | 'through_ball' | 'cross' | 'set_piece';
  outcome: 'goal' | 'save' | 'wide' | 'blocked';
}
```

Substitution events also retain the replaced player's ID. Data-only save schema extensions preserve all these fields while allowing older v3 results without them to load. Legacy v2 migration remains supported.

## Decisions and test protocol

- Quality is applied separately to opportunity creation and finishing, rather than applying a larger coefficient to a preselected score.
- 4-3-3 raises chance creation and defensive exposure. 5-3-2 lowers both.
- Attacking raises own opportunities more than opponents' opportunities; Defensive lowers both.
- Tactical trials use exactly the same 60-OVR squad against its equal clone, fixed 4-4-2 Balanced opponent, with 1,000 games at each venue for every one of the nine combinations.
- The mismatch uses 75 versus 60 OVR, with 2,500 games at each venue.
- Stadium trials compare the same equal squads and seeds, with ground bonus 0 versus full occupancy plus tier 7 (bonus 2), 20,000 games per condition. The reported increase is **percentage points**, not relative percent. This is a controlled occupancy scenario; attendance demand and finances are unchanged.
- Equal-rating calibration is measured separately from the mixed-strength world. A stronger quality effect can increase goals in mismatches; the career diagnostic is not treated as an equal-team calibration sample.

## AI recruitment

New games record each division's initial AI squad quality as a fixed recruitment anchor. Older saves without these anchors use the original division-level targets of 62/69/76.

After normal ageing and retirement, vacancies are filled by externally generated players in the required positions. At most three additional outgoing/incoming player pairs address quality deficits or an unsustainable relegated squad. Recruits have new IDs, ages 22–28, attributes, potential and annual development. Surviving players are not upgraded or downgraded to hit a target. A small half-point recruitment reserve covers limited turnover in newly promoted squads.

AI signing records are persisted. This is a simplified external/free-agent market, not AI bidding against the player in the displayed market; AI transfer budgets are not yet modelled. The player's cash and squad remain under the existing rules.

The stability test runs 20 seasons at seeds 20261202, 42 and 9182, with actual promotion/relegation. It enforces +/-2 OVR from season 1 for both AI-only averages and full-eight-club averages. The latter catches a weak, unattended player club dragging down an otherwise stable division.

## Reproduce

```sh
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc test
pnpm --filter @workspace/grassroots-fc debug:seasons --save
```

The diagnostic now prints all six requested result groups. `--save` writes the complete machine-readable report under ignored `generated-artifacts/verification/engine-checks.json`.
