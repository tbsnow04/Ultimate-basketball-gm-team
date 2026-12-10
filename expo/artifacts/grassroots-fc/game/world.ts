import type { Club, GameState, Random } from './types';
import { ATTRIBUTES, createPlayer, overallRating, POSITIONS, SQUAD_COUNTS } from './players';
import { clamp, integer } from './random';
import { autoLineup } from './lineup';
import { createSchedule, createTable, emptyMatchTotals } from './league';
import { applyBestFitTactics } from './tactics';
import { assignInitialContracts, createPlayerContract } from './contracts';
export const CLUB_NAMES=[
  'Grassroots FC','Frostgate Athletic','Ironbridge United','Redwood Town','Cobalt Rovers','Ashford Dynamo','Marlowe City','Thistledown FC',
  'Brambleford United','Eastmere Town','Kingswell Rovers','Northwick Athletic','Stonehaven FC','Westbrook City','Oakridge Albion','Harbour Vale',
  'Aldercrest City','Blackwater Athletic','Crownfield United','Dunwick Rovers','Elmstead FC','Highmoor Town','Ridgeway Albion','Silverlake City',
];
export function generateClub(game:Pick<GameState,'nextId'>,rng:Random,index:number,division:number):Club {
  const club:Club={id:`club-${index}`,name:CLUB_NAMES[index]!,division,squad:[],formation:'4-4-2',style:'Possession',lineup:[],fanInterest:50};
  for(const position of POSITIONS) for(let n=0;n<SQUAD_COUNTS[position];n++) {
    const p=createPlayer(rng,game.nextId++,position,false,club.squad);
    ATTRIBUTES.forEach(key=>{p[key]=clamp(p[key]+division*7,1,99);});
    p.overall=overallRating(p);p.potential=clamp(p.potential+division*7,p.overall,99);
    p.contract=createPlayerContract(p,1,division);
    club.squad.push(p);
  }
  assignInitialContracts(club,1);
  applyBestFitTactics(club);return club;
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
export const DEFAULT_AI_TARGETS=[62,69,76];
/** No existing player is rerated. Recruits have new IDs, ages and potential;
 * surviving players continue their own annual development/decline.
 */
export function recruitAiClub(game:GameState,club:Club,rng:Random,division:number):void {
  // Blend the immutable division anchor with the current roster so promotion
  // and relegation change squad quality over several seasons, not in one window.
  const divisionTarget=(game.aiQualityTargets??DEFAULT_AI_TARGETS)[division]!;
  const squadMean=club.squad.reduce((sum,p)=>sum+p.overall,0)/Math.max(1,club.squad.length);
  const target=squadMean+(divisionTarget-squadMean)*.65;
  const log=game.aiTransfers??(game.aiTransfers=[]);
  const sign=(position:typeof POSITIONS[number],rating:number,replacedId?:number)=>{
    const p=createPlayer(rng,game.nextId++,position,false,club.squad);
    p.age=integer(rng,22,28);
    const delta=rating-p.overall;
    ATTRIBUTES.forEach(key=>{p[key]=clamp(p[key]+delta,1,99);});
    p.overall=overallRating(p);p.potential=clamp(p.overall+integer(rng,5,13),p.overall,99);
    p.joinedSeason=game.season+1;
    p.contract=createPlayerContract(p,game.season,division);
    club.squad.push(p);
    log.push({season:game.season,clubId:club.id,playerId:p.id,replacedId,reason:replacedId===undefined?'vacancy':'signing'});
  };
  for(const pos of POSITIONS) {
    while(club.squad.filter(p=>p.position===pos).length<SQUAD_COUNTS[pos]) {
      sign(pos,target+integer(rng,-3,3));
    }
  }
  // At most three discretionary signings; never a wholesale annual reset.
  // The incoming division determines recruitment ambition after promotion.
  for(let n=0;n<3;n++) {
    const deficit=target*club.squad.length-club.squad.reduce((s,p)=>s+p.overall,0);
    if(Math.abs(deficit)<=club.squad.length*.35)break;
    // Relegation can also force high-rated earners out. Replace them through
    // the external market instead of silently downgrading surviving players.
    const out=[...club.squad].sort((a,b)=>(deficit>0?a.overall-b.overall:b.overall-a.overall)||b.age-a.age)[0]!;
    const rating=clamp(out.overall+deficit/(3-n),Math.max(40,target-12),96);
    club.squad=club.squad.filter(p=>p.id!==out.id);
    sign(out.position,rating,out.id);
  }
  applyBestFitTactics(club);
}
