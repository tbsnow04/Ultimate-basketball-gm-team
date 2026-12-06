# The original 19 tests, one line each

1. A 14-round schedule gives each pair one home and one away game, with one fixture per club per round.
2. Table updates mirror wins/draws/losses, goals for/against and points correctly.
3. Ties sort by goal difference, then goals scored, without mutating the source table.
4. Promotion/relegation helpers respect the top and bottom division boundaries.
5. Young players age by one year, develop toward potential and keep overall consistent with attributes.
6. Growth stops at potential, ratings plateau at ages 27–30 and decline after 30.
7. Retirement starts at 35 and becomes more likely with age.
8. Training facilities improve annual youth development.
9. Season rollover preserves club/player identities, advances survivor ages once and resets fixtures/tables.
10. The isolated 10-season run is reproducible, does not mutate a live save and returns valid goals/age/cash metrics.
11. A neutral mid-table club is near operating break-even across 100 seeded initial squads.
12. Save/load preserves state and RNG, reproduces the next round and rejects malformed/duplicate-player saves.
13. Purchases and accepted offers change cash and move real players between squads.
14. Ten seasons with an academy retain playable, position-covered squads within size and retirement limits.
15. A seeded match is deterministic, does not mutate clubs and produces consistent score/shot/event statistics.
16. Twenty thousand equal-strength matches meet the goals and home/draw/away targets.
17. Injured or suspended players never appear as starters, substitutes or event participants.
18. A round plays real squads and decrements pre-existing injuries/bans; expanded from four to twelve fixtures.
19. Dismissed players do not participate later and cannot be replaced by a planned substitute.

## Seven additional checks

20. The world contains three eight-club divisions and 432 uniquely identified players in persistent 18-player squads.
21. Actual clubs exchange divisions at both boundaries simultaneously, with no two-level cascade.
22. Income minus wages equals operating net, cash reconciles, and each division records 56 games per season.
23. All 23 AI club IDs and names persist through ten seasons while their ratings change.
24. A midseason Expo v2 save migrates without resetting its career, cash, original squads, table or RNG.
25. Save validation rejects duplicate divisions, cross-division fixtures and inconsistent financial totals.
26. The 5,000-game mismatch has exactly a 15-point rating gap and equal home/away allocation.

## Eight chance-engine checks

27. A 15-OVR mismatch wins 65–75% and loses at most 15% over 5,000 venue-balanced games.
28. Twenty thousand equal 60-OVR games preserve goals and home/draw/away calibration.
29. Nine 2,000-game samples demonstrate both scoring and conceding trade-offs for every formation and tempo.
30. Paired 20,000-game stadium samples show a 4–6 percentage-point home-win increase.
31. Twenty-season division averages, including promotion/relegation, stay within two points at three seeds, with and without the player's club.
32. Shot events, scorers, assists, SOT and possession reconcile, with participants active at that minute.
33. Recruitment changes membership without changing surviving players' attributes or ratings.
34. Chance, possession and substitution data survive saves; old v3 results without those fields still load.
