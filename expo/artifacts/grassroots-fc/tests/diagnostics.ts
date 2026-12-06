import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runDebug, runMismatch } from '../game/debug';
import { DIVISIONS } from '../game/league';
import { runTactics, runStadium, runDivisionHealth } from '../game/benchmarks';
const report=runDebug(10,20261202),mismatch=runMismatch(5000,500015);
console.info('THREE_DIVISION_CAREER');
console.info(`seed=${report.seed} seasons=${report.seasons} clubs=24 divisions=3 matches=${report.games} goals=${report.goals}`);
console.info(`goals_per_match=${report.goalsPerMatch.toFixed(6)} home=${report.homeWinPct.toFixed(4)}% draw=${report.drawPct.toFixed(4)}% away=${report.awayWinPct.toFixed(4)}%`);
console.info('Season | Division | Pos | Age | Cash | Income | Wages | Games D2/D1/Premier | Top 3 AI by final position (squad OVR)');
for(const r of report.rows) console.info([
  r.season,DIVISIONS[r.division]!.name,r.position,r.averageAge.toFixed(2),r.cash,r.totalIncome,r.totalWages,
  r.divisionStats.map(d=>d.games).join('/'),r.topAiClubs.map(c=>`${c.name} [${c.clubId}] ${c.overall.toFixed(2)}`).join('; '),
].join(' | '));
console.info('ORIGINAL_SEVEN_AI_PERSISTENCE: club-id name | S1..S10 squad OVR (division)');
for(let i=1;i<=7;i++) {
  const id=`club-${i}`,first=report.rows[0]!.aiClubs.find(c=>c.clubId===id)!;
  console.info(`${id} ${first.name} | ${report.rows.map(r=>{const c=r.aiClubs.find(c=>c.clubId===id)!;return `${c.overall.toFixed(2)} (${DIVISIONS[c.division]!.name})`;}).join(' | ')}`);
}
console.info('MISMATCH_5000');
console.info(JSON.stringify(mismatch,null,2));
const tactics=runTactics(),stadium=runStadium(),health=runDivisionHealth();
console.info(`FORMATION_TEMPO seed=${tactics.seed} opponent=${tactics.opponent} venues=1000_home+1000_away_per_row`);
console.info('Formation | Tempo | Games | Goals for | Goals against | Avg for | Avg against');
for(const r of tactics.rows) console.info(`${r.formation} | ${r.tempo} | ${r.games} | ${r.goalsFor} | ${r.goalsAgainst} | ${r.avgFor.toFixed(4)} | ${r.avgAgainst.toFixed(4)}`);
console.info('STADIUM_20000_EACH');
console.info(JSON.stringify(stadium,null,2));
console.info(`DIVISION_HEALTH_20 seed=${health.seed} signings=${health.signings} retiree_vacancies=${health.vacancies}`);
console.info('Season | D2 AI | D1 AI | Premier AI | D2 all 8 | D1 all 8 | Premier all 8');
for(const r of health.rows)console.info([r.season,...r.divisions.map(d=>d.overall.toFixed(4)),...r.divisions.map(d=>d.allClubOverall.toFixed(4))].join(' | '));
if(process.argv.includes('--save')) {
  const dir=resolve('../../generated-artifacts/verification');mkdirSync(dir,{recursive:true});
  writeFileSync(resolve(dir,'ten-seasons-and-mismatch.json'),JSON.stringify({report,mismatch},null,2));
  writeFileSync(resolve(dir,'engine-checks.json'),JSON.stringify({report,mismatch,tactics,stadium,health},null,2));
}
