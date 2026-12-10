# Automated test coverage

This is a historical inventory of 114 test cases. The latest 154-test run and its results are recorded in `verification.md`.

1. A 15-OVR quality gap produces 65–75% strong-team wins and at most 15% losses in 5,000 games.
2. Twenty thousand equal-60 OVR games retain 2.7 goals and 45/25/30 home/draw/away results.
3. Equal-attribute squads keep every formation/style within 0.05 points per game.
4. A formation/style that fits a squad specialty earns at least 0.10 more points per game.
5. Seeded tactical-fit estimates stay within 0.05 PPG for at least 20 of 24 squads.
6. Tactical fit recalculates when player attributes or overall ratings change.
7. Manual lineup changes update the formation label and best-fit estimate.
8. Injured and suspended starters are excluded from tactical-fit calculations.
9. Tactics cannot overcome a ten-OVR squad-quality deficit.
10. Full occupancy plus tier 7 adds 4–6 home-win percentage points in paired 20,000-game samples.
11. Only the high-press team receives additional late injury exposure.
12. High press increases shot counts for both teams compared with possession.
13. All divisions avoid quality deflation over 20 seasons with promotion and relegation.
14. A ten-season mixed-strength career stays between 2.6 and 2.8 goals per match.
15. Position-five finance stays within £10,000 before objectives; the report then includes main and side rewards.
16. Negative cash blocks player purchases and development spending.
17. A debt rollover sells the most valuable player at 60% value and warns the board.
18. Projected season balance includes remaining fixtures and the mid-table prize.
19. Quick sale accepts an eligible player at 60% value and transfers them to an AI club.
20. Every shot is a replayable chance and score, shots, shots-on-target and possession reconcile.
21. AI recruitment changes roster membership without rerating surviving players.
22. Current-style saves validate and reload without legacy tempo fields.
23. New chance data survives save/load and old v3 results without it still load.
24. A 14-round schedule gives each club one match per round and every pair both venues.
25. League tables mirror wins, draws, losses, goals and standard points.
26. Table sorting uses goal difference and goals scored without mutating the source.
27. Promotion and relegation stay within division boundaries.
28. Young players age once, develop toward potential and keep attributes consistent with OVR.
29. Growth respects potential; players peak at 27–30 and decline afterward.
30. Retirement begins at 35 and becomes more likely with age.
31. Training improves annual youth development.
32. Season rollover preserves clubs and surviving players, ages once and resets fixtures and table.
33. The ten-season diagnostic uses all fixtures, preserves the live save and remains reproducible.
34. An unchanged mid-table club stays near operating break-even.
35. Save round-trip preserves RNG and the next round; invalid saves are rejected.
36. Purchases and sales affect cash and persistent squads.
37. Academy graduates and replacement intake keep long careers playable.
38. Match simulation is deterministic, produces valid statistics and does not mutate clubs.
39. Twenty thousand evenly matched games meet scoring and home/draw/away calibration.
40. Injured and suspended players never appear, including as substitutes.
41. One round plays all twelve fixtures and processes player availability.
42. Playback reveals the stored result and player statistics without changing them.
43. Playback keeps quiet clock time near 20 seconds, total 1× time at 35–55 seconds, and separate half-time/full-time skips.
44. Busy playback shortens minor events before goal build-up.
45. Low-danger misses stay brief while dangerous misses get a full build-up.
46. Chance build-up has two outcome-independent narrative steps using player names and positions.
47. Every chance type has three distinct options for each build-up step.
48. No exact build-up line exceeds 10% of chances across twenty seeded matches.
49. Seeded 1× examples for 0–0, 2–1 and 5+ goals stay within the target duration.
50. Post-match injury reports remain in the saved match result.
51. Latest match summary data, player names and ratings survive saving and reopening unchanged.
52. Dismissals prevent later participation and cannot be undone by substitution.
53. The tactics screen shows one measured best-fit suggestion and no second recommendation.
54. Live playback keeps a scrollable log of revealed events.
55. The world has three eight-club divisions and unique persistent 18-player squads.
56. Promotion and relegation swap actual clubs simultaneously without cascading.
57. Income, wages, cash, objective rewards and each division's match totals reconcile.
58. All 23 AI club identities persist through a ten-season career.
59. Midseason v2 save migration preserves the career and catches added divisions up.
60. Save validation rejects duplicate divisions and inconsistent fixtures or finances.
61. The 5,000-game mismatch sample uses a 15-point gap and balanced venues.
62. Scores count only goals that have entered the reveal phase.
63. The playback clock advances one minute at a time and holds at events.
64. The last selected playback speed is used for the next match.
65. The match timeline includes each goal, card, substitution and injury exactly once in minute order.
66. The live scoreboard derives its score from revealed events rather than the final result.
67. The live clock uses one-minute steps and displays half-time and full-time markers.
68. The full-time summary keeps the score and timeline inside its bounded scroll area.
69. In 2,000 paired games, the best-fit halftime tactic improves second-half points by at least 0.05 per game.
70. AI clubs keep measured best-fit tactics after creation, season recruitment, quick sale and an accepted transfer.
71. A saved halftime state reloads, restores original tactics and lineup after the match, and replaces unavailable players.
72. First-half dismissals and injuries prevent later participation; substitutions stay within three and AI changes are injury-only.
73. Yellow and red card events use different semantic colors.
74. The Club header, tabs, content and footer scroll together as one screen.
75. The halftime screen includes the score, stats, timeline, fit labels and substitution limit.
76. A pending match opens directly at its saved halftime decision after reload.
77. Every goal, assist, card, substitution and injury gets exactly one marker on the right player across twenty matches.
78. Squad-rating rank assigns the right main goal, including Division Two's “Finish 6th or higher” target.
79. Side goals exclude academy appearances before construction and stadium occupancy when the ground is too large for current demand.
80. Live progress advances for cash, occupancy, academy appearances, young signings and clean sheets.
81. Main and side completion award the expected cash and fan interest; three places above target doubles the main bonus.
82. Objective assignment and progress survive reload, and an older v3 save receives a valid assignment.
83. Unchanged-club main goals succeed in 27 of 60 seasons across three twenty-season seeds.
84. Position-five finance checks include objective rewards; promoted clubs remain cash-positive in every sample.
85. Club screen and match ratings expose live objective progress and event-derived player markers.
86. Academy levels provide the configured spaces, signing places and annual candidate counts.
87. Academy construction and upgrades charge the specified costs and are blocked by debt.
88. Candidate age, current OVR and potential ranges stay within their defined limits, with higher levels improving potential.
89. Paid scouting narrows one candidate's range to ±3 at division-scaled cost; age and the Scouting facility also narrow estimates.
90. Academy signing obeys yearly limits and available space; releases remove players.
91. Candidates not decided by the first match are released, and Release All clears the intake.
92. Academy development improves with level and training; High loans outperform Academy training, which outperforms Low loans.
93. Non-league loans give guaranteed regular time and 3.0 OVR age-16 growth, with the same age factors.
94. Loan playing time is graded against the selected league club's actual starting-XI average and the prospect's OVR.
95. Academy loans offer two league destinations and one named non-league option, track appearances, and return after one season.
96. Non-league loan names and terms survive save/load, and the destination covers Academy wages.
97. First-team loans offer only league clubs, remove players from matches and payroll, and return after one season.
98. Age-19 academy players block the next season until promoted or released.
99. Promoted academy players retain the appearance-objective marker.
100. Older saves preserve first-team graduates and initialize a previously purchased academy at Level 1.
101. Ten-season Academy cohorts scout, accept the best of four playing-time grades, and resolve players at 19.
102. The Academy screen exposes candidate decisions, development, promotion, league loans and non-league destinations.
103. The Club screen warns about intake deadlines and the age-19 rule.
104. Five thousand generated prospects have randomized, accurate potential ranges and safe narrowing.
105. Scouting and save/load keep a candidate's range stable and inside its previous estimate.
106. The stadium uses a separate, repriced 17-step track.
107. Facilities can be purchased in any order without changing stadium progress.
108. Debt, insufficient cash and duplicate purchases block facility or stadium construction.
109. Version-3 saves retain stadium progress and every previously built facility.
110. Three seeded budget scenarios reach Grand Entrance and Women's Stadium within the target windows.
111. The Ground screen separates the stadium path from independent facility purchases.
112. Five thousand candidates across all Academy levels produce about 5% Wonderkids; gem potential stays at or below 90 and remains inside its shown range.
113. Only a paid scout reveals a Wonderkid; an undiscovered gem remains unmarked, discovery persists through save/load, and invalid discovery flags are rejected.
114. Player badges and explanations are ordered correctly; Academy and Wonderkid status survives promotion and transfer.
