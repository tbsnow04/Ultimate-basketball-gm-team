import type {
  AcademyCandidate, AcademyPlayer, Club, GameState, LoanPlayingTime, LoanSource,
  Player, Random, YouthAcademy,
} from './types';
import { clamp, choose, gameRandom, integer } from './random';
import {
  applyWonderkidPotentialBonus, createPlayer, narrowPotentialRange, overallRating, potentialRangeFor,
  potentialRangeWidth, POSITIONS,
} from './players';
import { DIVISIONS } from './league';
import { hasFacility } from './progression';
import { MAX_SQUAD_SIZE } from './constants';
import { startingXI } from './lineup';
import { transferWindow } from './transferMarket';
import { createPlayerContract } from './contracts';

export const ACADEMY_LEVELS = [
  null,
  {spaces:8,slots:3,candidates:6},
  {spaces:10,slots:4,candidates:7},
  {spaces:12,slots:5,candidates:8},
  {spaces:14,slots:6,candidates:9},
] as const;
export const ACADEMY_UPGRADE_COST:Record<number,number>={2:30000,3:60000,4:100000};
export const ACADEMY_SCOUT_BASE_COST=1500;
export const NON_LEAGUE_CLUBS=[
  {id:'non-league-briar-moors',name:'Briar Moors'},
  {id:'non-league-eastvale-athletic',name:'Eastvale Athletic'},
  {id:'non-league-fenwick-town',name:'Fenwick Town'},
  {id:'non-league-westmere-rovers',name:'Westmere Rovers'},
] as const;
export { potentialRangeWidth } from './players';

export const createAcademyState=(level=0):YouthAcademy=>({
  level:clamp(Math.floor(level),0,4),players:[],candidates:[],intakeSeason:null,
  signedThisIntake:0,offers:[],loans:[],
});
export function academyCapacity(level:number):number {
  return ACADEMY_LEVELS[clamp(Math.floor(level),0,4)]?.spaces??0;
}
export function academySigningSlots(level:number):number {
  return ACADEMY_LEVELS[clamp(Math.floor(level),0,4)]?.slots??0;
}
export function academyCandidateCount(level:number):number {
  return ACADEMY_LEVELS[clamp(Math.floor(level),0,4)]?.candidates??0;
}
function createCandidate(game:GameState,rng:Random,existingPlayers:readonly Player[]):AcademyCandidate {
  const position=choose(rng,POSITIONS);
  const player=createPlayer(rng,game.nextId++,position,true,existingPlayers);
  const target=integer(rng,35,50);
  let best={difference:Number.POSITIVE_INFINITY,attributes:{
    passing:player.passing,shooting:player.shooting,tackling:player.tackling,
    speed:player.speed,stamina:player.stamina,composure:player.composure,
  }};
  for(let offset=-60;offset<=60;offset++) {
    const attributes={
      passing:clamp(player.passing+offset,1,99),shooting:clamp(player.shooting+offset,1,99),
      tackling:clamp(player.tackling+offset,1,99),speed:clamp(player.speed+offset,1,99),
      stamina:clamp(player.stamina+offset,1,99),composure:clamp(player.composure+offset,1,99),
    };
    const rating=overallRating({...attributes,position});
    if(Math.abs(rating-target)<best.difference)best={difference:Math.abs(rating-target),attributes};
  }
  Object.assign(player,best.attributes);
  player.overall=overallRating(player);
  player.age=integer(rng,15,16);
  const level=game.academy.level;
  const basePotential=clamp(player.overall+integer(rng,17+(level-1)*3,28+(level-1)*3),player.overall,96);
  const wonderkidGem=rng()<.05;
  player.potential=applyWonderkidPotentialBonus(basePotential,wonderkidGem);
  player.history=[];player.injury=0;player.ban=0;player.academyGraduate=false;
  const scouting=hasFacility(game,'scouting');
  return {
    ...player,
    wonderkidGem,wonderkidDiscovered:false,
    potentialRange:potentialRangeFor(player.potential,potentialRangeWidth(player.age,scouting),rng),
    scouted:false,
  };
}
export function generateAcademyIntake(game:GameState,rng:Random=gameRandom(game)):number {
  const count=academyCandidateCount(game.academy.level);
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const occupiedNames:Player[]=[
    ...own.squad,...game.academy.players,...game.academy.candidates,...game.market.map(item=>item.player),
  ];
  const candidates:AcademyCandidate[]=[];
  for(let index=0;index<count;index++) {
    const candidate=createCandidate(game,rng,occupiedNames);
    candidates.push(candidate);
    occupiedNames.push(candidate);
  }
  game.academy.candidates=candidates;
  game.academy.intakeSeason=count?game.season:null;
  game.academy.signedThisIntake=0;
  game.academy.offers=game.academy.offers.filter(set=>game.academy.loans.some(loan=>loan.playerId===set.playerId));
  return count;
}
export function academyUpgradeCost(nextLevel:number):number {
  return ACADEMY_UPGRADE_COST[nextLevel]??0;
}
export function academyScoutCost(game:GameState):number {
  return Math.round(ACADEMY_SCOUT_BASE_COST*DIVISIONS[game.division]!.multiplier);
}
export function upgradeAcademy(game:GameState):number {
  if(game.cash<0)throw new Error('The board has frozen academy spending while the club is in debt.');
  const next=game.academy.level+1,cost=academyUpgradeCost(next);
  if(next<2||next>4||!hasFacility(game,'academy'))throw new Error('Build the Youth Academy before upgrading it.');
  if(game.cash<cost)throw new Error('Not enough cash for this academy upgrade.');
  game.cash-=cost;game.academy.level=next;
  game.ledger.push({season:game.season,round:game.round+1,description:`Upgraded Youth Academy to Level ${next}`,amount:-cost});
  return next;
}
function findCandidate(game:GameState,id:number):AcademyCandidate {
  const player=game.academy.candidates.find(candidate=>candidate.id===id);
  if(!player)throw new Error('This academy candidate is no longer available.');
  return player;
}
export function scoutAcademyCandidate(game:GameState,id:number):number {
  const candidate=findCandidate(game,id);
  if(candidate.scouted)throw new Error('This candidate has already been scouted.');
  if(game.cash<0)throw new Error('The board has frozen scouting spending while the club is in debt.');
  const cost=academyScoutCost(game);
  if(game.cash<cost)throw new Error('Not enough cash to scout this candidate.');
  game.cash-=cost;candidate.scouted=true;
  if(candidate.wonderkidGem)candidate.wonderkidDiscovered=true;
  candidate.potentialRange=narrowPotentialRange(candidate.potential,candidate.potentialRange,
    potentialRangeWidth(candidate.age,hasFacility(game,'scouting'),true),gameRandom(game));
  game.ledger.push({season:game.season,round:game.round+1,description:`Scouted academy candidate: ${candidate.name}`,amount:-cost});
  return cost;
}
export function scoutTransferPlayer(game:GameState,id:number):number {
  const player=game.market.find(item=>item.player.id===id)?.player;
  if(!player)throw new Error('This player is no longer available to scout.');
  if(player.potentialRange)throw new Error('This player has already been scouted.');
  if(game.cash<0)throw new Error('The board has frozen scouting spending while the club is in debt.');
  const cost=academyScoutCost(game);
  if(game.cash<cost)throw new Error('Not enough cash to scout this player.');
  const broad=potentialRangeFor(player.potential,potentialRangeWidth(player.age,hasFacility(game,'scouting')),gameRandom(game));
  player.potentialRange=narrowPotentialRange(player.potential,broad,
    potentialRangeWidth(player.age,hasFacility(game,'scouting'),true),gameRandom(game));
  game.cash-=cost;
  game.ledger.push({season:game.season,round:game.round+1,description:`Scouted transfer target: ${player.name}`,amount:-cost});
  return cost;
}
export function signAcademyCandidate(game:GameState,id:number):AcademyPlayer {
  const candidate=findCandidate(game,id);
  if(game.academy.players.length>=academyCapacity(game.academy.level))throw new Error('The academy is full. Promote, loan or release a player first.');
  if(game.academy.signedThisIntake>=academySigningSlots(game.academy.level))throw new Error('You have used all signing places for this intake.');
  const player:AcademyPlayer={...candidate,academyGraduate:false};
  game.academy.players.push(player);
  game.academy.candidates=game.academy.candidates.filter(item=>item.id!==id);
  game.academy.signedThisIntake++;
  game.ledger.push({season:game.season,round:game.round+1,description:`Academy signing: ${player.name}`,amount:0});
  return player;
}
export function rejectAcademyCandidate(game:GameState,id:number):void {
  findCandidate(game,id);
  game.academy.candidates=game.academy.candidates.filter(player=>player.id!==id);
}
export function releaseAllAcademyCandidates(game:GameState):number {
  const released=game.academy.candidates.length;
  game.academy.candidates=[];
  return released;
}
export function releaseUndecidedAcademyCandidates(game:GameState):number {
  return releaseAllAcademyCandidates(game);
}
export function markAcademyPlayerKept(game:GameState,id:number):void {
  const player=game.academy.players.find(item=>item.id===id);
  if(!player)throw new Error('This player is no longer at the academy.');
  player.keptThroughSeason=game.season;
}
export function releaseAcademyPlayer(game:GameState,id:number):void {
  if(!game.academy.players.some(player=>player.id===id))throw new Error('This player is no longer at the academy.');
  game.academy.players=game.academy.players.filter(player=>player.id!==id);
  game.academy.offers=game.academy.offers.filter(set=>set.playerId!==id);
  game.academy.loans=game.academy.loans.filter(loan=>loan.playerId!==id);
}
export function promoteAcademyPlayer(game:GameState,id:number):Player {
  const index=game.academy.players.findIndex(player=>player.id===id);
  if(index<0)throw new Error('This player is no longer at the academy.');
  const player=game.academy.players[index]!;
  if(player.onLoan)throw new Error('A player must return from loan before promotion.');
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  if(own.squad.length>=MAX_SQUAD_SIZE)throw new Error(`Make room in the ${MAX_SQUAD_SIZE}-player first team before promoting.`);
  const {
    potentialRange:_potentialRange,scouted:_scouted,keptThroughSeason:_keptThroughSeason,
    ...playerData
  }=player;
  const promoted:Player={...playerData,academyGraduate:true,onLoan:false,
    joinedSeason:game.season,contract:createPlayerContract(player,game.season,own.division,{length:3})};
  own.squad.push(promoted);
  game.academy.players.splice(index,1);
  game.academy.offers=game.academy.offers.filter(set=>set.playerId!==id);
  own.lineup=own.lineup.length===11?own.lineup:[];
  return promoted;
}
export function academyAgeLimitPlayers(game:GameState):AcademyPlayer[] {
  return game.academy.players.filter(player=>player.age>=19&&!player.onLoan);
}
export function assertAcademyAgeLimitResolved(game:GameState):void {
  const overdue=academyAgeLimitPlayers(game);
  if(overdue.length)throw new Error(`Promote or release age-19 academy player${overdue.length===1?'':'s'} before the season starts.`);
}

function loanPlayer(game:GameState,id:number,source:LoanSource):Player {
  if(source==='academy') {
    const player=game.academy.players.find(item=>item.id===id);
    if(!player||player.onLoan||player.age<17)throw new Error('Only an available academy player aged 17 or older can be loaned.');
    return player;
  }
  const player=game.clubs.find(club=>club.id===game.ownClubId)!.squad.find(item=>item.id===id);
  if(!player||player.onLoan||player.age>21)throw new Error('Only an available first-team player aged 21 or younger can be loaned.');
  return player;
}
export function createLoanOffers(game:GameState,id:number,source:LoanSource):string[] {
  if(!transferWindow(game))throw new Error('Loans are available only during an open transfer window.');
  loanPlayer(game,id,source);
  if(game.academy.loans.some(loan=>loan.playerId===id))throw new Error('This player is already out on loan.');
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  // Loans go to the same or a lower competitive division; a higher-tier move is not a playing-time guarantee.
  const eligible=game.clubs.filter(club=>club.id!==own.id&&club.division<=own.division);
  const leagueOfferCount=source==='academy'?2:3;
  if(eligible.length<leagueOfferCount)throw new Error('There are not enough eligible loan clubs.');
  const player=findLoanedPlayer(game,id)!;
  const rng=gameRandom(game),pool=[...eligible],offers=[];
  for(let index=0;index<leagueOfferCount;index++) {
    const club=choose(rng,pool);pool.splice(pool.indexOf(club),1);
    offers.push({clubId:club.id,playingTime:loanPlayingTimeFor(player.overall,club)});
  }
  if(source==='academy') {
    const destination=choose(rng,NON_LEAGUE_CLUBS);
    const index=integer(rng,0,offers.length);
    offers.splice(index,0,{clubId:destination.id,playingTime:'Regular'});
  }
  game.academy.offers=game.academy.offers.filter(set=>set.playerId!==id);
  game.academy.offers.push({playerId:id,source,offers});
  return offers.map(offer=>offer.clubId);
}
export function acceptLoanOffer(game:GameState,id:number,clubId:string):void {
  if(!transferWindow(game))throw new Error('Loans are available only during an open transfer window.');
  const set=game.academy.offers.find(item=>item.playerId===id);
  const offer=set?.offers.find(item=>item.clubId===clubId);
  if(!set||!offer)throw new Error('This loan offer is no longer available.');
  const player=loanPlayer(game,id,set.source);
  player.onLoan=true;
  if(set.source==='first_team')game.listings=game.listings.filter(listing=>listing.playerId!==id);
  game.academy.loans.push({
    playerId:id,source:set.source,clubId,playingTime:offer.playingTime,
    season:game.season,appearances:0,ratingTrend:[],
  });
  game.academy.offers=game.academy.offers.filter(item=>item.playerId!==id);
}
export function cancelLoanOffers(game:GameState,id:number):void {
  game.academy.offers=game.academy.offers.filter(set=>set.playerId!==id);
}
/** A player above a club's level is ready for High time; below it, minutes fall by squad gap. */
export function loanPlayingTimeFor(playerOverall:number,club:Club):LoanPlayingTime {
  const xi=startingXI(club);
  if(!xi.length)throw new Error(`Cannot grade a loan offer for ${club.name}: no starting XI is available.`);
  const startingAverage=xi.reduce((sum,player)=>sum+player.overall,0)/xi.length;
  const deficit=startingAverage-playerOverall;
  if(deficit<=6)return 'High';
  if(deficit<=14)return 'Medium';
  return 'Low';
}
export function loanDestinationName(game:Pick<GameState,'clubs'>,id:string):string {
  return game.clubs.find(club=>club.id===id)?.name
    ??NON_LEAGUE_CLUBS.find(club=>club.id===id)?.name
    ??'Loan club';
}
export function recordLoanRound(game:GameState,rng:Random=gameRandom(game)):void {
  const chance:Record<LoanPlayingTime,number>={High:.82,Regular:1,Medium:.54,Low:.27};
  for(const loan of game.academy.loans) {
    if(rng()>=chance[loan.playingTime])continue;
    const player=loan.source==='academy'
      ?game.academy.players.find(item=>item.id===loan.playerId)
      :game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(item=>item.id===loan.playerId);
    if(!player)continue;
    loan.appearances++;
    const rating=clamp(6.2+(player.overall-55)/30+(rng()-.5)*1.4,4,9.5);
    loan.ratingTrend=[...loan.ratingTrend,Math.round(rating*10)/10].slice(-6);
  }
}
function loanRoute(playingTime:LoanPlayingTime):DevelopmentRoute {
  if(playingTime==='High')return 'high_loan';
  if(playingTime==='Regular')return 'non_league';
  return playingTime==='Medium'?'medium_loan':'low_loan';
}
export type DevelopmentRoute='academy'|'high_loan'|'non_league'|'medium_loan'|'low_loan';
export function developPlayer(player:Player,route:DevelopmentRoute,level:number,rng:Random,trainingFacilities=0):number {
  const ageFactor=player.age<=15?1.05:player.age===16?1:player.age===17?.95:player.age===18?.85:player.age===19?.65:player.age===20?.45:player.age===21?.2:0;
  if(ageFactor===0)return 0;
  const base=route==='academy'?2+.2*(level-1):route==='high_loan'?5.2:route==='non_league'?3:route==='medium_loan'?3.2:1.1;
  const facilities=route==='academy'?1+trainingFacilities*.2:1;
  const cap=route==='academy'?4.8:route==='high_loan'?5.2:route==='non_league'?3:route==='medium_loan'?3.2:1.1;
  const gain=Math.min(Math.max(0,player.potential-player.overall),cap,base*facilities*(.9+rng()*.2)*ageFactor);
  if(gain<=0)return 0;
  const before=player.overall;
  for(const key of ['passing','shooting','tackling','speed','stamina','composure'] as const)player[key]=clamp(player[key]+gain,1,99);
  player.overall=Math.min(player.potential,overallRating(player));
  return player.overall-before;
}
export function rolloverAcademy(game:GameState,rng:Random=gameRandom(game)):void {
  const training=Number(hasFacility(game,'trainingPitch'))+Number(hasFacility(game,'indoorTraining'));
  const developedOnAcademyLoan=new Set<number>();
  for(const loan of [...game.academy.loans]) {
    const player=loan.source==='academy'
      ?game.academy.players.find(item=>item.id===loan.playerId)
      :game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(item=>item.id===loan.playerId);
    if(player) {
      developPlayer(player,loanRoute(loan.playingTime),game.academy.level,rng,training);
      player.onLoan=false;
      if(loan.source==='academy') {
        player.age++;
        const academyPlayer=player as AcademyPlayer;
        academyPlayer.potentialRange=narrowPotentialRange(player.potential,academyPlayer.potentialRange,
          potentialRangeWidth(player.age,hasFacility(game,'scouting'),academyPlayer.scouted),rng);
        developedOnAcademyLoan.add(player.id);
      }
    }
  }
  for(const player of game.academy.players) {
    if(!player.onLoan&&!developedOnAcademyLoan.has(player.id)) {
      developPlayer(player,'academy',game.academy.level,rng,training);
      player.age++;
      player.potentialRange=narrowPotentialRange(player.potential,player.potentialRange,
        potentialRangeWidth(player.age,hasFacility(game,'scouting'),player.scouted),rng);
    }
    delete player.keptThroughSeason;
  }
  game.academy.loans=[];
  game.academy.offers=[];
}
export function academyWages(game:GameState):number {
  const multiplier=DIVISIONS[game.division]!.multiplier;
  return Math.round(game.academy.players.filter(player=>!player.onLoan)
    .reduce((sum,player)=>sum+10+player.overall*.1,0)*multiplier);
}
export function findLoanedPlayer(game:GameState,id:number):Player|undefined {
  return game.academy.players.find(player=>player.id===id)??game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(player=>player.id===id);
}
export function loanPlayingTimeLabel(value:LoanPlayingTime):string {return `${value} playing time`;}
export function currentAcademyPlayer(game:GameState,id:number):AcademyPlayer|undefined {
  return game.academy.players.find(player=>player.id===id);
}
export function currentOwnPlayer(game:GameState,id:number):Player|undefined {
  return game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(player=>player.id===id);
}
