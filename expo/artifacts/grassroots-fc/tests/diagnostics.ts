import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runAutoManagerDebug, runDebug, runMismatch } from '../game/debug';
import { DIVISIONS } from '../game/league';
import {
  runTacticsMatrix, runStadium, runDivisionHealth, runFinanceCheck, runObjectiveCalibration,
  runAcademyDevelopment, runPotentialRangeValidation, runWellRunClubTimeline,
} from '../game/benchmarks';
const report=runDebug(10,20261202),autoManager=runAutoManagerDebug(10,20261202),mismatch=runMismatch(5000,500015);
const potentialRange=runPotentialRangeValidation(5000,20261240);
const stadiumTimeline=runWellRunClubTimeline([20261241,20261242,20261243],20);
console.info('UNMANAGED_NO_ACTION_10_SEASONS');
console.info(`seed=${report.seed} seasons=${report.seasons} clubs=24 divisions=3 matches=${report.games} goals=${report.goals}`);
console.info(`goals_per_match=${report.goalsPerMatch.toFixed(6)} home=${report.homeWinPct.toFixed(4)}% draw=${report.drawPct.toFixed(4)}% away=${report.awayWinPct.toFixed(4)}%`);
console.info('Season | Division | Pos | Age | Cash | Income | Wages | Debt warning | Forced sale | Games D2/D1/Premier | Top 3 AI by final position (squad OVR)');
for(const r of report.rows) console.info([
  r.season,DIVISIONS[r.division]!.name,r.position,r.averageAge.toFixed(2),r.cash,r.totalIncome,r.totalWages,
  r.debtWarning?'YES':'no',r.forcedSale??'none',
  r.divisionStats.map(d=>d.games).join('/'),r.topAiClubs.map(c=>`${c.name} [${c.clubId}] ${c.overall.toFixed(2)}`).join('; '),
].join(' | '));
console.info(`AUTO_MANAGER_10_SEASONS seed=${autoManager.seed} renewals=${autoManager.renewals}`);
console.info('Season | Division | Pos | Renewals | Age | Cash | Income | Wages | Operating net');
for(const [index,r] of autoManager.rows.entries())console.info([
  r.season,DIVISIONS[r.division]!.name,r.position,autoManager.renewalsBySeason[index],r.averageAge.toFixed(2),r.cash,
  r.totalIncome,r.totalWages,r.operatingNet,
].join(' | '));
console.info('ORIGINAL_SEVEN_AI_PERSISTENCE: club-id name | S1..S10 squad OVR (division)');
for(let i=1;i<=7;i++) {
  const id=`club-${i}`,first=report.rows[0]!.aiClubs.find(c=>c.clubId===id)!;
  console.info(`${id} ${first.name} | ${report.rows.map(r=>{const c=r.aiClubs.find(c=>c.clubId===id)!;return `${c.overall.toFixed(2)} (${DIVISIONS[c.division]!.name})`;}).join(' | ')}`);
}
console.info('MISMATCH_5000');
console.info(JSON.stringify(mismatch,null,2));
console.info('POTENTIAL_RANGE_VALIDATION_5000_REAL_CANDIDATES');
console.info(JSON.stringify(potentialRange,null,2));
console.info(`STADIUM_COSTS_17_STEPS total=${stadiumTimeline.stadiumCosts.reduce((sum,item)=>sum+item.cost,0)}`);
console.info('Step | Stadium milestone | Cost');
for(const row of stadiumTimeline.stadiumCosts)console.info(`${row.index+1} | ${row.label} | £${row.cost.toLocaleString('en-GB')}`);
console.info('WELL_RUN_CLUB_STADIUM_TIMELINE_3_SEEDS_20_SEASONS');
console.info(stadiumTimeline.strategy);
console.info('Seed | Season | Division | Assumed position | Stadium step | Upgrade(s) | Cash after purchases | Cash after season');
for(const seed of stadiumTimeline.rows) {
  console.info(`SEED ${seed.seed} | facilities=${seed.facilities.join(', ')}`);
  for(const row of seed.seasons)console.info([
    seed.seed,row.season,row.division,row.position,row.stadiumStep,
    row.upgrades.join(', ')||'none',`£${row.cashAfterInvestment.toLocaleString('en-GB')}`,
    `£${row.cashAfterSeason.toLocaleString('en-GB')}`,
  ].join(' | '));
  console.info(`MILESTONES | ${seed.seed} | Grand Entrance season ${seed.grandEntranceSeason} | Women's Stadium season ${seed.womensStadiumSeason}`);
}
const tactics=runTacticsMatrix(4000),stadium=runStadium(),health=runDivisionHealth(),finance=runFinanceCheck();
console.info(`TACTIC_MATRIX seed=${tactics.seed} games=${tactics.gamesPerCombination} per combination (2,000 home + 2,000 away)`);
console.info(`Opponent: ${tactics.opponent}`);
console.info('Formation | Style | Balanced PPG | Strong DEF PPG | Strong MID PPG | Strong FWD PPG | Fast PPG');
for(const formation of ['4-4-2','4-3-3','5-3-2'] as const)for(const style of ['Possession','Counter-attack','High press'] as const) {
  console.info([formation,style,...(['balanced','strong DEF','strong MID','strong FWD','fast'] as const).map(squad=>
    tactics.rows.find(r=>r.squad===squad&&r.formation===formation&&r.style===style)!.pointsPerGame.toFixed(3))].join(' | '));
}
console.info('Balanced-squad goals per match (F/A), from the same 4,000-game trials');
console.info('Formation | Style | Goals for | Goals against | Shots for | Shots against');
for(const formation of ['4-4-2','4-3-3','5-3-2'] as const)for(const style of ['Possession','Counter-attack','High press'] as const) {
  const row=tactics.rows.find(r=>r.squad==='balanced'&&r.formation===formation&&r.style===style)!;
  console.info(`${formation} | ${style} | ${row.avgFor.toFixed(3)} | ${row.avgAgainst.toFixed(3)} | ${row.avgShotsFor.toFixed(3)} | ${row.avgShotsAgainst.toFixed(3)}`);
}
console.info('STADIUM_20000_EACH');
console.info(JSON.stringify(stadium,null,2));
console.info(`DIVISION_HEALTH_20 seed=${health.seed} signings=${health.signings} retiree_vacancies=${health.vacancies}`);
console.info('Season | D2 AI | D1 AI | Premier AI | D2 all 8 | D1 all 8 | Premier all 8');
for(const r of health.rows)console.info([r.season,...r.divisions.map(d=>d.overall.toFixed(4)),...r.divisions.map(d=>d.allClubOverall.toFixed(4))].join(' | '));
console.info('FINANCE_CHECK_100_SEEDS');
console.info('Mid-table position 5 annual net and newly promoted position 5 first-season net including bonus.');
console.info(JSON.stringify(finance,null,2));
const objectiveCalibration=runObjectiveCalibration([20261221,20261222,20261223],20);
console.info('OBJECTIVE_CALIBRATION_3_SEEDS_20_SEASONS');
console.info(JSON.stringify(objectiveCalibration,null,2));
const academyTypical=runAcademyDevelopment([20261230,20261231,20261232],10,'A');
const academyCommitted=runAcademyDevelopment([20261230,20261231,20261232],10,'B');
console.info('ACADEMY_DEVELOPMENT_SCENARIO_A_3_SEEDS_10_INTAKES');
console.info(JSON.stringify(academyTypical,null,2));
console.info('ACADEMY_DEVELOPMENT_SCENARIO_B_3_SEEDS_10_INTAKES');
console.info(JSON.stringify(academyCommitted,null,2));
if(process.argv.includes('--save')) {
  const dir=resolve('../../generated-artifacts/verification');mkdirSync(dir,{recursive:true});
  writeFileSync(resolve(dir,'ten-seasons-and-mismatch.json'),JSON.stringify({report,autoManager,mismatch},null,2));
  writeFileSync(resolve(dir,'engine-checks.json'),JSON.stringify({
    report,autoManager,mismatch,potentialRange,stadiumTimeline,tactics,stadium,health,finance,objectiveCalibration,
    academyTypical,academyCommitted,
  },null,2));
}
