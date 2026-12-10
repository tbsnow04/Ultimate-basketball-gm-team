import type { Fixture, GameState, MatchResult, MatchTotals, TableRow } from './types';
export const emptyMatchTotals=():MatchTotals=>({goals:0,games:0,homeWins:0,draws:0,awayWins:0});
export const divisionState=(game:GameState,division=game.division) => {
  const league=game.leagues.find(l=>l.division===division);
  if(!league) throw new Error('Division not found.');
  return league;
};
export function countMatch(totals:MatchTotals,result:MatchResult):void {
  totals.goals+=result.homeGoals+result.awayGoals;totals.games++;
  if(result.homeGoals>result.awayGoals) totals.homeWins++;
  else if(result.homeGoals<result.awayGoals) totals.awayWins++;
  else totals.draws++;
}
export const DIVISIONS = [
  {name:'Division Two', multiplier:1, incomeMultiplier:1},
  {name:'Division One', multiplier:1.4, incomeMultiplier:1.12},
  {name:'Premier Division', multiplier:2, incomeMultiplier:1.8},
];
export const POSITION_PRIZES=[15000,12000,9500,7000,1500,1300,900,500] as const;
export function prizeMoney(division:number,position:number):number {
  const base=POSITION_PRIZES[Math.max(0,Math.min(7,position-1))]!;
  return Math.round(base*(DIVISIONS[division]?.multiplier??1));
}
export function promotionBonus(newDivision:number):number {
  if(newDivision<=0||newDivision>=DIVISIONS.length)return 0;
  return Math.round(12000*DIVISIONS[newDivision]!.multiplier);
}
export function createTable(clubIds: string[]): TableRow[] {
  return clubIds.map(clubId=>({clubId,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}));
}
/** Circle method: everyone plays everyone twice, once in each venue. */
export function createSchedule(ids: string[]): Fixture[][] {
  if (ids.length<2 || ids.length%2) throw new Error('A league needs an even number of clubs.');
  const rotation=[...ids], first:Fixture[][]=[];
  for (let round=0; round<ids.length-1; round++) {
    const fixtures:Fixture[]=[];
    for (let i=0;i<ids.length/2;i++) {
      const a=rotation[i]!, b=rotation[ids.length-1-i]!;
      fixtures.push((round+i)%2 ? {homeId:b,awayId:a} : {homeId:a,awayId:b});
    }
    first.push(fixtures);
    rotation.splice(1,0,rotation.pop()!);
  }
  return [...first,...first.map(round=>round.map(f=>({homeId:f.awayId,awayId:f.homeId})))];
}
export function applyTableResult(table: TableRow[], result: Pick<MatchResult,'homeId'|'awayId'|'homeGoals'|'awayGoals'>): void {
  const home=table.find(t=>t.clubId===result.homeId), away=table.find(t=>t.clubId===result.awayId);
  if (!home || !away || home===away) throw new Error('Invalid clubs in match result.');
  const {homeGoals:h,awayGoals:a}=result;
  if (![h,a].every(n=>Number.isInteger(n)&&n>=0)) throw new Error('Goals must be non-negative integers.');
  home.p++; away.p++; home.gf+=h; home.ga+=a; away.gf+=a; away.ga+=h;
  if(h>a) {home.w++; home.pts+=3; away.l++;}
  else if(h<a) {away.w++; away.pts+=3; home.l++;}
  else {home.d++; away.d++; home.pts++; away.pts++;}
}
export function sortedTable(table: TableRow[]): TableRow[] {
  return [...table].sort((a,b)=>b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf || a.clubId.localeCompare(b.clubId));
}
export function nextDivision(division: number, position: number): number {
  if(position<=2) return Math.min(2,division+1);
  if(position>=7) return Math.max(0,division-1);
  return division;
}
