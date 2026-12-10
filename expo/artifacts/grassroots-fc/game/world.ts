import type { Club, GameState, Player, Random } from './types';
import { ATTRIBUTES, createPlayer, overallRating, POSITIONS, SQUAD_COUNTS } from './players';
import { clamp, gameRandom, integer } from './random';
import { autoLineup } from './lineup';
import { createSchedule, createTable, emptyMatchTotals } from './league';
import { applyBestFitTactics } from './tactics';
import {
  assignInitialContracts, createPlayerContract, defaultContractLength,
  roleForOverall, weeklyWageForOverall,
} from './contracts';
import { MAX_SQUAD_SIZE } from './constants';
import { surnameKeyForName } from './playerNames';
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
export function fillClubFromFreeAgents(
  game:GameState,club:Club,division:number,season:number,targetOverall?:number,
):number {
  const divisionPlayers=game.clubs.filter(item=>item.division===division).flatMap(item=>item.squad);
  const divisionAverage=targetOverall??(divisionPlayers.length
    ?divisionPlayers.reduce((sum,player)=>sum+player.overall,0)/divisionPlayers.length
    :(game.aiQualityTargets??DEFAULT_AI_TARGETS)[division]!);
  const targetRosterSize=Object.values(SQUAD_COUNTS).reduce((sum,count)=>sum+count,0);
  let signed=0;
  while(true) {
    const missingPosition=POSITIONS.find(position=>
      club.squad.filter(player=>player.position===position).length<SQUAD_COUNTS[position],
    );
    if(club.squad.length>=targetRosterSize)break;
    if(club.squad.length>=MAX_SQUAD_SIZE)throw new Error(`${club.name} cannot fit the required replacement players.`);
    const suitableFreeAgent=game.freeAgents.some(player=>
      (!missingPosition||player.position===missingPosition)&&player.age>=21&&player.age<=28
        &&Math.abs(player.overall-divisionAverage)<=5,
    );
    if(!suitableFreeAgent) {
      const rng=gameRandom(game),position=missingPosition??'MID';
      const currentPlayers=[...club.squad,...(club.id===game.ownClubId
        ?[...game.academy.players,...game.academy.candidates]:[])];
      const generated=createPlayer(rng,game.nextId++,position,false,currentPlayers);
      generated.age=integer(rng,23,26);
      const adjustment=divisionAverage-generated.overall;
      ATTRIBUTES.forEach(attribute=>{generated[attribute]=clamp(generated[attribute]+adjustment,1,99);});
      generated.overall=overallRating(generated);
      generated.potential=clamp(generated.overall+integer(rng,5,13),generated.overall,96);
      game.freeAgents.push(generated);
    }
    const namePool=game.freeAgents.filter(player=>!club.squad.some(current=>current.id===player.id));
    if(!namePool.length)throw new Error(`No free agents remain to rebuild ${club.name}'s squad.`);
    const existingNames=[...club.squad,...(club.id===game.ownClubId
      ?[...game.academy.players,...game.academy.candidates]:[])];
    const uniqueNames=namePool.filter(candidate=>!existingNames.some(current=>
      surnameKeyForName(current.name)===surnameKeyForName(candidate.name),
    ));
    const nameEligible=uniqueNames.length?uniqueNames:namePool;
    const ageEligible=nameEligible.filter(player=>player.age>=21&&player.age<=28);
    const available=ageEligible.length?ageEligible:nameEligible;
    const positional=missingPosition?available.filter(player=>player.position===missingPosition):[];
    const candidates=positional.length?positional:available;
    const fitScore=(player:Player)=>Math.abs(player.overall-divisionAverage)*1.6+Math.abs(player.age-25)*2.4;
    candidates.sort((a,b)=>fitScore(a)-fitScore(b)||a.id-b.id);
    const player=candidates[0]!;
    game.freeAgents=game.freeAgents.filter(candidate=>candidate.id!==player.id);
    player.onLoan=false;player.injury=0;player.ban=0;player.joinedSeason=season;
    player.contract=createPlayerContract(player,season,division,{
      weeklyWage:weeklyWageForOverall(player.overall,division),
      role:roleForOverall(player.overall),length:defaultContractLength(player.age,player.overall),
    });
    club.squad.push(player);
    if(club.id!==game.ownClubId) {
      (game.aiTransfers??(game.aiTransfers=[])).push({
        season:game.season,clubId:club.id,playerId:player.id,reason:'vacancy',
      });
    }
    signed++;
  }
  club.lineup=autoLineup(club);
  return signed;
}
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
    p.contract=createPlayerContract(p,game.season+1,division);
    club.squad.push(p);
    log.push({season:game.season,clubId:club.id,playerId:p.id,replacedId,reason:replacedId===undefined?'vacancy':'signing'});
  };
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
