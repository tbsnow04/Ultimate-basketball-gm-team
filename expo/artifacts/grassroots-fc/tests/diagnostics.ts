import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runDebug, runMismatch } from '../game/debug';
import { DIVISIONS } from '../game/league';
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
if(process.argv.includes('--save')) {
  const dir=resolve('../../generated-artifacts/verification');mkdirSync(dir,{recursive:true});
  writeFileSync(resolve(dir,'ten-seasons-and-mismatch.json'),JSON.stringify({report,mismatch},null,2));
}
