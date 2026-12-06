import type { Club, GameState, Random } from './types';
import { ATTRIBUTES, createPlayer, overallRating, POSITIONS, SQUAD_COUNTS } from './players';
import { clamp } from './random';
import { autoLineup } from './lineup';
import { createSchedule, createTable, emptyMatchTotals } from './league';
export const CLUB_NAMES=[
  'Grassroots FC','Frostgate Athletic','Ironbridge United','Redwood Town','Cobalt Rovers','Ashford Dynamo','Marlowe City','Thistledown FC',
  'Brambleford United','Eastmere Town','Kingswell Rovers','Northwick Athletic','Stonehaven FC','Westbrook City','Oakridge Albion','Harbour Vale',
  'Aldercrest City','Blackwater Athletic','Crownfield United','Dunwick Rovers','Elmstead FC','Highmoor Town','Ridgeway Albion','Silverlake City',
];
export function generateClub(game:Pick<GameState,'nextId'>,rng:Random,index:number,division:number):Club {
  const club:Club={id:`club-${index}`,name:CLUB_NAMES[index]!,division,squad:[],formation:'4-4-2',tempo:'Balanced',lineup:[],fanInterest:50};
  for(const position of POSITIONS) for(let n=0;n<SQUAD_COUNTS[position];n++) {
    const p=createPlayer(rng,game.nextId++,position);
    ATTRIBUTES.forEach(key=>{p[key]=clamp(p[key]+division*7,1,99);});
    p.overall=overallRating(p);p.potential=clamp(p.potential+division*7,p.overall,99);
    club.squad.push(p);
  }
  club.lineup=autoLineup(club);return club;
}
export function freshLeagues(clubs:Club[]) {
  return [0,1,2].map(division=>{
    const ids=clubs.filter(c=>c.division===division).map(c=>c.id);
    if(ids.length!==8) throw new Error('Each division must contain exactly eight clubs.');
    return {division,table:createTable(ids),schedule:createSchedule(ids),totals:emptyMatchTotals()};
  });
}
export function clubSnapshot(club:Club) {
  return {clubId:club.id,name:club.name,division:club.division,overall:Math.round(club.squad.reduce((sum,p)=>sum+p.overall,0)/club.squad.length*100)/100};
}
