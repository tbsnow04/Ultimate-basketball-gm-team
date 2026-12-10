import type { Club, GameState, Player, PlayerContract, PlayerRole } from './types';
import { DIVISIONS } from './league';
import { clamp, gameRandom } from './random';

export const PLAYER_ROLES:PlayerRole[]=['Key player','Starter','Rotation','Squad'];
export const MATCHWEEKS_PER_SEASON=14;

export function seasonalWageCost(weeklyWage:number):number {
  return Math.round(weeklyWage*MATCHWEEKS_PER_SEASON);
}

export function weeklyWageForOverall(overall:number,division:number):number {
  const multiplier=DIVISIONS[clamp(Math.floor(division),0,DIVISIONS.length-1)]!.multiplier;
  return Math.round(Math.max(0,1218+(overall-60)*4)*multiplier);
}

export function defaultContractLength(age:number,overall:number):number {
  if(age>=34)return 1;
  if(age>=31)return 2;
  if(age<=21&&overall>=70)return 5;
  if(age<=23)return 4;
  return overall>=74?4:3;
}

export function roleForOverall(overall:number):PlayerRole {
  return overall>=75?'Key player':overall>=68?'Starter':overall>=60?'Rotation':'Squad';
}

export function createPlayerContract(
  player:Pick<Player,'overall'|'age'>,season:number,division:number,
  options:{weeklyWage?:number;role?:PlayerRole;length?:number}={},
):PlayerContract {
  const length=clamp(Math.floor(options.length??defaultContractLength(player.age,player.overall)),1,5);
  return {
    weeklyWage:Math.max(0,Math.round(options.weeklyWage??weeklyWageForOverall(player.overall,division))),
    endSeason:season+length-1,
    role:options.role??roleForOverall(player.overall),
    attemptsSeason:season,attempts:0,
  };
}

export function assignInitialContracts(club:Club,season:number):void {
  const roleById=new Map([...club.squad].sort((a,b)=>b.overall-a.overall||a.id-b.id).map((player,index)=>[
    player.id,index<2?'Key player':index<6?'Starter':index<12?'Rotation':'Squad',
  ] as const));
  const ordered=[...club.squad].sort((a,b)=>{
    const preferenceA=(33-a.age)*3+(a.overall-60)*.75;
    const preferenceB=(33-b.age)*3+(b.overall-60)*.75;
    return preferenceA-preferenceB||a.id-b.id;
  });
  const base=Math.floor(ordered.length/5),extra=ordered.length%5;
  let index=0;
  for(let length=1;length<=5;length++) {
    const slots=base+(length<=extra?1:0);
    for(let slot=0;slot<slots;slot++) {
      const player=ordered[index++]!;
      const role=roleById.get(player.id)??'Squad';
      player.contract=createPlayerContract(player,season,club.division,{role,length});
    }
  }
}

export function refreshSquadRoles(club:Club):void {
  const ordered=[...club.squad].sort((a,b)=>b.overall-a.overall||a.id-b.id);
  for(const [index,player] of ordered.entries()) {
    player.contract.role=index<2?'Key player':index<6?'Starter':index<12?'Rotation':'Squad';
  }
}

export interface RenewalDemand {weeklyWage:number;length:number;role:PlayerRole}

export function renewalDemand(player:Player):RenewalDemand {
  const contract=player.contract;
  const potentialUpside=Math.min(.18,Math.max(0,player.potential-player.overall)*.006);
  const ageFactor=player.age<=23?.10:player.age>=32?-.10:0;
  const roleFactor=contract.role==='Key player'?.12:contract.role==='Starter'?.07:0;
  const wage=Math.max(100,Math.round(contract.weeklyWage*(1.08+potentialUpside+ageFactor+roleFactor)/50)*50);
  return {weeklyWage:wage,length:defaultContractLength(player.age,player.overall),role:contract.role};
}

const roleWeight:Record<PlayerRole,number>={'Key player':4,Starter:3,Rotation:2,Squad:1};
export function renewalOfferChance(player:Player,offer:RenewalDemand):number {
  const demand=renewalDemand(player);
  const wageScore=clamp(offer.weeklyWage/demand.weeklyWage,0,1.2)/1.2;
  const roleScore=1-Math.min(1,Math.abs(roleWeight[offer.role]-roleWeight[demand.role])*.16);
  const lengthScore=1-Math.min(.4,Math.abs(offer.length-demand.length)*.08);
  return Math.round(clamp(wageScore*.76+roleScore*.17+lengthScore*.07,.05,.98)*100);
}

export function isRenewalOfferTooLow(player:Player,offer:RenewalDemand):boolean {
  return offer.weeklyWage<renewalDemand(player).weeklyWage*.62;
}

export function submitRenewalOffer(
  game:GameState,playerId:number,offer:RenewalDemand,
):{accepted:boolean;chance:number;talksClosed:boolean} {
  const club=game.clubs.find(item=>item.id===game.ownClubId)!;
  const player=club.squad.find(item=>item.id===playerId);
  if(!player)throw new Error('This player is no longer at your club.');
  const contract=player.contract;
  if(contract.talksClosedUntilSeason!==undefined&&contract.talksClosedUntilSeason>game.season) {
    throw new Error('Contract talks are closed until next season.');
  }
  if(contract.attemptsSeason!==game.season) {
    contract.attemptsSeason=game.season;
    contract.attempts=0;
  }
  if(contract.attempts>=3)throw new Error('You have used all three renewal attempts this season.');
  contract.attempts++;
  const talksClosed=isRenewalOfferTooLow(player,offer);
  const chance=talksClosed?0:renewalOfferChance(player,offer);
  const accepted=!talksClosed&&gameRandom(game)()*100<chance;
  if(talksClosed)contract.talksClosedUntilSeason=game.season+1;
  if(accepted) {
    const next=createPlayerContract(player,game.season,club.division,offer);
    player.contract={...next,attemptsSeason:game.season,attempts:contract.attempts};
  }
  return {accepted,chance,talksClosed};
}

export function setPlayerLeavingAtExpiry(game:GameState,playerId:number,leaving:boolean):void {
  const player=game.clubs.find(item=>item.id===game.ownClubId)?.squad.find(item=>item.id===playerId);
  if(!player)throw new Error('This player is no longer at your club.');
  player.contract.leaveAtExpiry=leaving;
}
