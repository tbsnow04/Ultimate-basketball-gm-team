import type { GameState } from './types';
import { DIVISIONS, divisionState, sortedTable, prizeMoney, promotionBonus } from './league';
import { accessCapacity, desiredAttendance, hasFacility, stadiumCapacity } from './progression';
import { academyWages } from './academy';
export const STARTING_CASH=80000;
export function matchdayBudget(game:GameState,home:boolean) {
  const club=game.clubs.find(c=>c.id===game.ownClubId)!;
  const mult=DIVISIONS[game.division]!.multiplier, offices=hasFacility(game,'clubOffices');
  const demand=desiredAttendance(club.fanInterest);
  const attendance=Math.min(demand,stadiumCapacity(game),accessCapacity(game));
  const tickets=Math.round((home?attendance:demand*.15)*16*mult*(offices?1.09:1));
  const sponsorship=Math.round((1400+club.fanInterest*15)*mult*(offices?1.15:1));
  const store=hasFacility(game,'megastore')?Math.round(2400*mult):0;
  // Keep average season cost near the previous baseline, but narrow the wage
  // spread between generated squads so mid-table results can be forecastable.
  const wages=Math.round(club.squad.filter(player=>!player.onLoan)
    .reduce((s,p)=>s+Math.max(0,1218+(p.overall-60)*4),0)*mult)+academyWages(game);
  return {attendance:home?attendance:Math.round(demand*.15),tickets,sponsorship,store,wages,net:tickets+sponsorship+store-wages};
}
export function applyFinances(game:GameState,home:boolean):void {
  const budget=matchdayBudget(game,home);
  game.cash+=budget.net; game.totals.operatingNet+=budget.net;
  game.totals.totalIncome+=budget.tickets+budget.sponsorship+budget.store;
  game.totals.totalWages+=budget.wages;
  for(const [description,amount] of [
    [home?'Home ticket receipts':'Away allocation',budget.tickets],
    ['Sponsorship & commercial',budget.sponsorship],['Club Store',budget.store],['Matchday wages',-budget.wages],
  ] as [string,number][]) {
    if(amount) game.ledger.push({season:game.season,round:game.round+1,description,amount});
  }
}
/** Current cash + remaining matchdays + a position-based prize estimate. */
export function projectedSeasonEndBalance(game:GameState):number {
  const club=game.clubs.find(c=>c.id===game.ownClubId)!,league=divisionState(game);
  let remaining=0;
  for(const round of league.schedule.slice(game.round)) for(const f of round) {
    if(f.homeId===club.id)remaining+=matchdayBudget(game,true).net;
    else if(f.awayId===club.id)remaining+=matchdayBudget(game,false).net;
  }
  const rank=game.round===0?5:Math.max(1,sortedTable(league.table).findIndex(r=>r.clubId===club.id)+1);
  return game.cash+remaining+prizeMoney(game.division,rank)+
    (rank<=2?promotionBonus(game.division+1):0);
}
