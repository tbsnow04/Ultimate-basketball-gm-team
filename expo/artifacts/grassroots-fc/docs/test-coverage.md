# Automated test coverage

The suite contains 45 tests. One line per test:

1. A 14-round schedule plays one match per club per round and gives every pair both venues.
2. League tables correctly count wins, draws, losses, goals and points.
3. Table sorting uses goal difference and goals scored without mutating the input.
4. Promotion and relegation stay within the three-division boundaries.
5. Players age once, develop toward potential and keep overall ratings consistent with attributes.
6. Growth stops at potential; ratings plateau at 27–30 and decline afterward.
7. Retirement starts at 35 and becomes more likely with age.
8. Training improves annual youth development.
9. Season rollover preserves clubs and surviving players, ages once and resets the schedule and table.
10. The isolated ten-season run uses every fixture, is reproducible and does not mutate a live game.
11. An unchanged mid-table club stays near operating break-even.
12. Save/load preserves state and RNG, reproduces the next round and rejects malformed saves.
13. Purchases and sales move actual players between persistent squads and reconcile cash.
14. Academy graduation and replacement intake keep long careers playable.
15. Match simulation is deterministic, produces valid statistics and does not mutate clubs.
16. Twenty thousand equal 60-OVR games meet goal and home/draw/away calibration.
17. Injured and suspended players never appear as starters, substitutes or event participants.
18. A round simulates all 12 fixtures and processes player availability.
19. Sent-off players cannot participate later or return through planned substitutions.
20. The world has three eight-club divisions and unique persistent 18-player squads.
21. Promotion and relegation exchange the actual clubs simultaneously without cascading.
22. Income, wages, cash and each division's match totals reconcile.
23. All 23 AI club identities persist through a ten-season career while ratings evolve.
24. Midseason v2 saves preserve the career and catch new divisions up to the saved round.
25. Save validation rejects duplicate divisions, invalid fixtures and inconsistent finances.
26. The mismatch diagnostic uses a 15-point quality gap and balanced venues.
27. A 15-OVR stronger team wins 65–75% and loses at most 15% over 5,000 games.
28. A 20,000-game equal-team sample preserves scoring and venue calibration.
29. All nine balanced-roster formation/style PPGs stay within 0.05 over 4,000 games each.
30. Each skewed roster earns at least 0.10 more PPG with its recommended formation and style.
31. A tactical advantage cannot overcome a ten-OVR squad-quality deficit.
32. Full occupancy plus tier 7 raises home wins by 4–6 percentage points in paired samples.
33. High press adds late injury exposure only for the pressing team.
34. High press increases shot counts for both teams against a possession-only match.
35. AI-only and full-division quality stay within two OVR points over 20 seasons at three seeds.
36. The ten-season mixed-strength career stays between 2.6 and 2.8 goals per match.
37. Mid-table finances stay within ±£10,000 in all divisions and promotion prevents first-season losses.
38. Negative cash blocks player purchases and all development spending.
39. A debt season sells the most valuable player to an AI club at 60% value and records the warning.
40. The season-end cash projection includes remaining fixtures and the mid-table prize.
41. Quick sale immediately pays 60% value and transfers the player to an AI club.
42. Every chance event reconciles with the score, shots, shots on target, assists and possession.
43. AI recruitment changes roster membership without rerating surviving players.
44. New chance data and legacy v3 results survive save/load, and each tempo label migrates to its equivalent style.
45. Current style saves validate and reload without legacy tempo fields.
