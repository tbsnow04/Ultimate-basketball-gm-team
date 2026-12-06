# Current verification

**Superseded engine baseline:** the output below records the prior, pre-chance-engine implementation for comparison. For current commands and model details see `chance-engine.md`; current raw results are in `engine-output.txt` and `engine-test-output.txt`.

This supersedes the earlier one-division, 560-match report.

## Commands

```sh
pnpm --filter @workspace/grassroots-fc typecheck
pnpm --filter @workspace/grassroots-fc test
pnpm --filter @workspace/grassroots-fc debug:seasons --save
```

TypeScript passed. **26 tests passed; 0 failed.** The original 19 checks are enumerated in `test-coverage.md`; seven new checks cover the three-division world, movement, financial reconciliation, persistence, save migration and mismatch setup.

## Actual diagnostic stdout

```text
THREE_DIVISION_CAREER
seed=20261202 seasons=10 clubs=24 divisions=3 matches=1680 goals=4605
goals_per_match=2.741071 home=43.9286% draw=23.6905% away=32.3810%
Season | Division | Pos | Age | Cash | Income | Wages | Games D2/D1/Premier | Top 3 AI by final position (squad OVR)
1 | Division Two | 4 | 25.83 | 78680 | 306960 | 308280 | 56/56/56 | Frostgate Athletic [club-1] 62.50; Cobalt Rovers [club-4] 62.89; Ashford Dynamo [club-5] 63.06
2 | Division Two | 1 | 26.83 | 79863 | 309743 | 308560 | 56/56/56 | Brambleford United [club-8] 66.39; Ashford Dynamo [club-5] 63.44; Thistledown FC [club-7] 63.28
3 | Division One | 6 | 26.83 | 74082 | 427771 | 433552 | 56/56/56 | Blackwater Athletic [club-17] 73.56; Dunwick Rovers [club-19] 78.44; Eastmere Town [club-9] 69.11
4 | Division One | 7 | 27.83 | 63378 | 424416 | 435120 | 56/56/56 | Crownfield United [club-18] 72.89; Ashford Dynamo [club-5] 62.78; Thistledown FC [club-7] 63.78
5 | Division Two | 8 | 28.83 | 51973 | 297995 | 309400 | 56/56/56 | Stonehaven FC [club-12] 68.72; Cobalt Rovers [club-4] 64.33; Ironbridge United [club-2] 59.00
6 | Division Two | 2 | 29.83 | 53340 | 308807 | 307440 | 56/56/56 | Northwick Athletic [club-11] 64.50; Brambleford United [club-8] 62.00; Kingswell Rovers [club-10] 63.22
7 | Division One | 7 | 28.67 | 50880 | 425604 | 428064 | 56/56/56 | Harbour Vale [club-15] 65.78; Cobalt Rovers [club-4] 63.17; Eastmere Town [club-9] 65.67
8 | Division Two | 7 | 29.67 | 45307 | 298507 | 304080 | 56/56/56 | Brambleford United [club-8] 61.22; Kingswell Rovers [club-10] 62.28; Crownfield United [club-18] 64.11
9 | Division Two | 8 | 29.72 | 45227 | 300920 | 301000 | 56/56/56 | Crownfield United [club-18] 63.72; Thistledown FC [club-7] 59.17; Marlowe City [club-6] 59.28
10 | Division Two | 5 | 27.56 | 48020 | 304913 | 302120 | 56/56/56 | Ironbridge United [club-2] 59.00; Aldercrest City [club-16] 62.28; Northwick Athletic [club-11] 63.72
```

Each division has eight clubs, four fixtures per round and 14 rounds. That is 56 games per division, 168 per season and 1,680 over ten seasons. Every match uses the same simulator. The player club plays 14 games per season, not all 168.

Income and wages are the player's operating totals; no transfers or developments occur in this diagnostic. Top AI clubs are selected by their final table position, excluding the player's club. Overall is their full-squad average before annual ageing and retirement. Names/IDs are stored with each season; a different club in the top three reflects movement or results, not re-randomisation.

The generated JSON retains all 23 AI club snapshots for every season, not just the top three. The command also prints the original seven clubs' full ten-season trajectories.

## Actual mismatch stdout

```json
{
  "seed": 500015,
  "games": 5000,
  "strongOverall": 75,
  "weakOverall": 60,
  "difference": 15,
  "goalsPerMatch": 2.7688,
  "wins": 2677,
  "draws": 1130,
  "losses": 1193,
  "winPct": 53.54,
  "drawPct": 22.6,
  "lossPct": 23.86,
  "strongHomeGames": 2500,
  "strongAwayGames": 2500
}
```

Wins/losses are from the stronger team's perspective. Venues alternate. The match simulator was not re-tuned for this mismatch test.

## Other measured checks

```text
MID_TABLE_ANNUAL_OPERATING_NET -3539.2
EQUAL_TEAM_CALIBRATION {"games":20000,"goalsPerMatch":2.7002,"homePct":44.885000000000005,"drawPct":24.959999999999997,"awayPct":30.154999999999998}
```

## Save compatibility and platform limits

- New saves contain 24 clubs and three tables/schedules.
- Expo v2 saves keep their original eight clubs in the saved division; missing divisions are added and caught up to the current round. Original cash, player records and career RNG are preserved.
- Older seasons retain their recorded data. Historical AI rankings that were never recorded are not invented.
- The same storage key is retained so an update does not strand an existing Expo save.
- Old Capacitor prototype saves are not imported.
- Web preview and iOS/Android JavaScript exports are checked; physical-device play, native binary builds and store submission are not claimed.
