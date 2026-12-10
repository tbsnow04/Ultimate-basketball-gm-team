import { z } from 'zod';
import type { GameState, Player, LegacyPlayer } from './types';
import { migrateLegacyGame } from './game';
import { assignSeasonObjectives } from './objectives';
import {
  academyCapacity, academySigningSlots, createAcademyState, generateAcademyIntake, NON_LEAGUE_CLUBS,
} from './academy';
import { hasFacility, migrateLegacyDevelopment } from './progression';
import { MAX_MATCH_SUBSTITUTIONS } from './constants';
import { createPlayerContract } from './contracts';
import { playerValue } from './players';
import { rebuildTransferMarket } from './transferMarket';

export const SAVE_KEY='grassroots-fc-expo-v2';
export const BACKUP_KEY=`${SAVE_KEY}-backup`;
const nonnegative=z.number().int().nonnegative();
const playerV4=z.object({
  id:z.number().int().positive(),name:z.string(),position:z.enum(['GK','DEF','MID','FWD']),subPosition:z.string(),
  age:z.number().int().min(15).max(99),overall:z.number().min(1).max(99),potential:z.number().min(1).max(99),
  joinedSeason:z.number().int().positive().optional(),
  passing:z.number().min(1).max(99),shooting:z.number().min(1).max(99),tackling:z.number().min(1).max(99),
  speed:z.number().min(1).max(99),stamina:z.number().min(1).max(99),composure:z.number().min(1).max(99),
  injury:nonnegative,ban:nonnegative,history:z.array(z.number().min(0).max(10)),
  academyGraduate:z.boolean().optional(),
  wonderkidGem:z.boolean().optional(),wonderkidDiscovered:z.boolean().optional(),
  onLoan:z.boolean().optional(),
  potentialRange:z.object({min:z.number().int().min(1).max(99),max:z.number().int().min(1).max(99)}).optional(),
});
const role=z.enum(['Key player','Starter','Rotation','Squad']);
const contract=z.object({
  weeklyWage:nonnegative,endSeason:z.number().int().positive(),role,
  attemptsSeason:z.number().int().positive(),attempts:nonnegative,
  talksClosedUntilSeason:z.number().int().positive().optional(),leaveAtExpiry:z.boolean().optional(),
});
const seasonStats=z.object({
  season:z.number().int().positive(),clubId:z.string(),clubName:z.string(),appearances:nonnegative,
  goals:nonnegative,assists:nonnegative,averageRating:z.number().min(0).max(10),ratingTotal:z.number().min(0),
  yellowCards:nonnegative,redCards:nonnegative,playerOfMatch:nonnegative,cleanSheets:nonnegative,
});
const player=playerV4.extend({contract,seasonStats:seasonStats.array()});
const academyCandidateV4=playerV4.extend({
  potentialRange:z.object({min:z.number().int().min(1).max(99),max:z.number().int().min(1).max(99)}),
  scouted:z.boolean(),
});
const academyCandidate=player.extend({
  potentialRange:z.object({min:z.number().int().min(1).max(99),max:z.number().int().min(1).max(99)}),
  scouted:z.boolean(),
});
const academyPlayer=academyCandidate.extend({keptThroughSeason:nonnegative.optional()});
const loanSource=z.enum(['academy','first_team']);
const loanPlayingTime=z.enum(['High','Regular','Medium','Low']);
const academyV4=z.object({
  level:z.number().int().min(0).max(4),players:academyCandidateV4.extend({keptThroughSeason:nonnegative.optional()}).array(),
  candidates:academyCandidateV4.array(),
  intakeSeason:z.number().int().positive().nullable(),signedThisIntake:nonnegative,
  offers:z.object({playerId:nonnegative,source:loanSource,offers:z.object({
    clubId:z.string(),playingTime:loanPlayingTime,
  }).array().length(3)}).array(),
  loans:z.object({
    playerId:nonnegative,source:loanSource,clubId:z.string(),playingTime:loanPlayingTime,
    season:z.number().int().positive(),appearances:nonnegative,ratingTrend:z.array(z.number().min(0).max(10)).max(6),
  }).array(),
});
const academy=academyV4.extend({
  players:academyPlayer.array(),candidates:academyCandidate.array(),
});
const fixture=z.object({homeId:z.string(),awayId:z.string()});
const stats=z.object({playerId:nonnegative,goals:nonnegative,assists:nonnegative,yellow:nonnegative,red:z.boolean(),rating:z.number(),
  playerOfMatch:z.boolean().optional(),
  playerName:z.string().optional(),academyGraduate:z.boolean().optional(),wonderkidGem:z.boolean().optional(),
  wonderkidDiscovered:z.boolean().optional()});
const result=fixture.extend({
  homeGoals:nonnegative,awayGoals:nonnegative,homeShots:nonnegative,awayShots:nonnegative,
  homeSOT:nonnegative,awaySOT:nonnegative,homePossession:z.number(),homeCorners:nonnegative,awayCorners:nonnegative,
  homeFouls:nonnegative,awayFouls:nonnegative,
  events:z.array(z.object({minute:nonnegative,type:z.enum(['goal','yellow','red','sub','save','wide','blocked','injury']),
    clubId:z.string(),playerId:nonnegative,text:z.string(),assistId:nonnegative.optional(),replacedPlayerId:nonnegative.optional(),
    playerName:z.string().optional(),assistName:z.string().optional(),replacedPlayerName:z.string().optional(),
    chance:z.object({attackerId:nonnegative,assisterId:nonnegative.optional(),goalkeeperId:nonnegative.optional(),
      danger:z.number().min(0).max(1).optional(),
      type:z.enum(['open_play','through_ball','cross','set_piece','counter_attack','pressing_turnover']),
      outcome:z.enum(['goal','save','wide','blocked'])}).optional()})),
  possessions:z.object({home:nonnegative,away:nonnegative}).optional(),
  homeLateInjuryRisk:z.number().min(0).max(1).optional(),awayLateInjuryRisk:z.number().min(0).max(1).optional(),
  homePlayers:z.array(stats),awayPlayers:z.array(stats),
});
const matchEngine=fixture.extend({
  homeBonus:z.number().min(0).max(2),nextMinute:z.literal(46),
  activePlayerIds:z.object({home:z.array(nonnegative),away:z.array(nonnegative)}),
  usedPlayerIds:z.object({home:z.array(nonnegative),away:z.array(nonnegative)}),
  playerStats:z.object({home:z.array(stats),away:z.array(stats)}),
  homeGoals:nonnegative,awayGoals:nonnegative,homeShots:nonnegative,awayShots:nonnegative,
  homeSOT:nonnegative,awaySOT:nonnegative,homePossession:z.number(),
  homeCorners:nonnegative,awayCorners:nonnegative,homeFouls:nonnegative,awayFouls:nonnegative,
  possessions:z.object({home:nonnegative,away:nonnegative}),
  substitutionsUsed:z.object({home:nonnegative,away:nonnegative}),
  events:result.shape.events,
});
const pendingRound=z.object({
  stage:z.enum(['firstHalfPlayback','halftime']),before:result.array(),match:matchEngine,
  originalChoices:z.object({
    clubId:z.string(),formation:z.enum(['4-4-2','4-3-3','5-3-2']),
    style:z.enum(['Possession','Counter-attack','High press']),lineup:z.array(z.number().nullable()).max(11),
  }).optional(),
});
const objective=z.object({
  id:z.string(),kind:z.enum(['position','academy_appearances','positive_cash','stadium_occupancy','young_signings','clean_sheets']),
  title:z.string(),target:z.number().int().positive(),progress:nonnegative,completed:z.boolean(),
});
const objectives=z.object({season:z.number().int().positive(),main:objective,side:objective});
const objectiveReview=z.object({
  main:objective,side:objective,mainCashReward:nonnegative,mainFanChange:z.number().int(),
  sideCashReward:nonnegative,sideFanChange:z.number().int(),
});
const matchTotals=z.object({goals:nonnegative,games:nonnegative,homeWins:nonnegative,draws:nonnegative,awayWins:nonnegative});
const totals=matchTotals.extend({operatingNet:z.number()});
const oldClub=z.object({
  id:z.string(),name:z.string(),squad:z.array(playerV4).min(1).max(30),
  formation:z.enum(['4-4-2','4-3-3','5-3-2']),tempo:z.enum(['Defensive','Balanced','Attacking']),
  lineup:z.array(z.number().nullable()),fanInterest:z.number().min(0).max(100),
});
const currentClubV4=oldClub.omit({tempo:true}).extend({
  style:z.enum(['Possession','Counter-attack','High press']),division:z.number().int().min(0).max(2),
});
const currentClub=currentClubV4.extend({squad:player.array().min(1).max(30)});
const summaryBase=totals.extend({
  season:nonnegative,division:nonnegative,position:z.number(),cash:z.number(),averageAge:z.number(),
  retired:nonnegative,outcome:z.string(),clubOverall:z.number().min(1).max(99).optional(),
  objectiveReview:objectiveReview.optional(),
});
const legacySchema=z.object({
  version:z.literal(2),rng:nonnegative,nextId:z.number().int().positive(),ownClubId:z.string(),
  clubs:z.array(oldClub).length(8),
  season:z.number().int().positive(),round:z.number().int().min(0).max(13),
  division:z.number().int().min(0).max(2),cash:z.number(),progressIndex:z.number().int().min(0).max(23),
  table:z.array(z.object({clubId:z.string(),p:nonnegative,w:nonnegative,d:nonnegative,l:nonnegative,gf:nonnegative,ga:nonnegative,pts:nonnegative})).length(8),
  schedule:z.array(z.array(fixture).length(4)).length(14),
  market:z.array(z.object({player:playerV4,price:nonnegative})),
  listings:z.array(z.object({playerId:nonnegative,maxOffers:nonnegative,offers:z.array(z.object({id:nonnegative,clubId:z.string(),amount:nonnegative}))})),
  ledger:z.array(z.object({season:nonnegative,round:nonnegative,description:z.string(),amount:z.number()})),
  lastMatch:result.nullable(),lastRound:z.array(result),
  summaries:z.array(summaryBase),
  totals,
});
const aiSnapshot=z.object({clubId:z.string(),name:z.string(),division:z.number().int().min(0).max(2),overall:z.number()});
const worldTotals=totals.extend({totalIncome:nonnegative,totalWages:nonnegative});
const worldV3Schema=legacySchema.omit({table:true,schedule:true}).extend({
  version:z.literal(3),
  debtWarning:z.boolean().optional(),
  pendingRound:pendingRound.optional(),
  objectives:objectives.optional(),
  academy:academyV4.optional(),
  aiQualityTargets:z.array(z.number().min(1).max(99)).length(3).optional(),
  aiTransfers:z.array(z.object({season:nonnegative,clubId:z.string(),playerId:nonnegative,replacedId:nonnegative.optional(),
    reason:z.enum(['vacancy','signing'])})).optional(),
  clubs:currentClubV4.array().length(24),
  leagues:z.object({
    division:z.number().int().min(0).max(2),table:legacySchema.shape.table,
    schedule:legacySchema.shape.schedule,totals:matchTotals,
  }).array().length(3),
  totals:worldTotals,
  summaries:z.array(summaryBase.extend({
    totalIncome:nonnegative,totalWages:nonnegative,topAiClubs:aiSnapshot.array().max(3),
    aiClubs:aiSnapshot.array(),
    divisionStats:z.object({division:z.number().int().min(0).max(2),games:nonnegative,goals:nonnegative}).array(),
    prizeMoney:nonnegative.default(0),promotionBonus:nonnegative.default(0),debtWarning:z.boolean().default(false),
    forcedSale:z.string().nullable().default(null),forcedSaleAmount:nonnegative.default(0),
    objectiveReview:objectiveReview.optional(),
  })),
});
const worldV4Schema=worldV3Schema.extend({
  version:z.literal(4),
  progressIndex:z.number().int().min(0).max(16),
  facilities:z.enum(['trainingPitch','medical','academy','scouting','megastore','clubOffices','indoorTraining']).array().max(7),
});
const worldSchema=worldV4Schema.extend({
  version:z.literal(5),
  clubs:currentClub.array().length(24),
  market:z.object({player,price:nonnegative,clubId:z.string().optional()}).array(),
  listings:z.object({playerId:nonnegative,maxOffers:nonnegative,askingPrice:nonnegative,offers:z.array(
    z.object({id:nonnegative,clubId:z.string(),amount:nonnegative}),
  )}).array(),
  academy:academy.optional(),
  freeAgents:player.array(),
  shortlist:nonnegative.array(),
  aiTransfers:z.array(z.object({season:nonnegative,clubId:z.string(),playerId:nonnegative,replacedId:nonnegative.optional(),
    reason:z.enum(['vacancy','signing','market'])})).optional(),
  transferBids:z.object({
    id:nonnegative,playerId:nonnegative,clubId:z.string(),amount:nonnegative,season:nonnegative,
    window:z.enum(['summer','january']),submittedRound:nonnegative,attempt:z.number().int().positive(),
    status:z.enum(['waiting','countered','contract talks','rejected','completed','collapsed','expired']),
    counterAmount:nonnegative.optional(),agreedAmount:nonnegative.optional(),
    termsAttempts:nonnegative.optional(),termsClosed:z.boolean().optional(),
  }).array().default([]),
  incomingBids:z.object({
    id:nonnegative,playerId:nonnegative,clubId:z.string(),amount:nonnegative,season:nonnegative,
    window:z.enum(['summer','january']),submittedRound:nonnegative,
    status:z.enum(['waiting','countered','accepted','rejected','expired']),counterAmount:nonnegative.optional(),
  }).array().default([]),
  preContracts:z.object({
    playerId:nonnegative,fromClubId:z.string(),toClubId:z.string(),season:nonnegative,
    weeklyWage:nonnegative,length:z.number().int().min(1).max(5),role,
    source:z.enum(['player','ai']),
  }).array().default([]),
});
function upgradePlayer(playerData:LegacyPlayer,season:number,division:number):Player {
  return {
    ...playerData,
    contract:playerData.contract??createPlayerContract(playerData,season,division),
    seasonStats:playerData.seasonStats??[],
  };
}
function upgradeV4Save(data:any):any {
  const season=data.season as number;
  data.clubs=data.clubs.map((club:any)=>({
    ...club,squad:club.squad.map((player:LegacyPlayer)=>upgradePlayer(player,season,club.division)),
  }));
  data.market=data.market.map((item:any)=>({
    ...item,player:upgradePlayer(item.player,season,data.division),
  }));
  data.listings=data.listings.map((listing:any)=>{
    const listed=data.clubs.find((club:any)=>club.id===data.ownClubId)?.squad.find(
      (player:Player)=>player.id===listing.playerId,
    );
    return {...listing,askingPrice:listing.askingPrice??(listed?playerValue(listed):0)};
  });
  data.academy??=createAcademyState();
  data.academy.players=data.academy.players.map((player:LegacyPlayer)=>upgradePlayer(player,season,data.division));
  data.academy.candidates=data.academy.candidates.map((player:LegacyPlayer)=>upgradePlayer(player,season,data.division));
  data.freeAgents=(data.freeAgents??[]).map((player:LegacyPlayer)=>upgradePlayer(player,season,data.division));
  data.shortlist??=[];
  data.version=5;
  return data;
}
export function parseSave(raw:string):GameState {
  let data=JSON.parse(raw);
  if(data.version===5) {
    data.transferBids??=[];data.incomingBids??=[];data.preContracts??=[];
    const canonical=new Set<number>([
      ...(data.clubs??[]).flatMap((club:any)=>club.squad.map((player:any)=>player.id)),
      ...(data.freeAgents??[]).map((player:any)=>player.id),
    ]);
    const oldMarketPlayers=(data.market??[]).filter((item:any)=>
      !item.clubId&&!canonical.has(item.player?.id)).map((item:any)=>item.player);
    data.freeAgents=[...(data.freeAgents??[]),...oldMarketPlayers];
    data.market=(data.market??[]).filter((item:any)=>item.clubId||canonical.has(item.player?.id));
  }
  if(data.version===2) {
    const legacy=legacySchema.safeParse(data);
    if(!legacy.success) throw new Error('Legacy save is damaged. It has not been overwritten.');
    const ids=new Set(legacy.data.clubs.map(c=>c.id));
    const players=legacy.data.clubs.flatMap(c=>c.squad.map(p=>p.id));
    if(ids.size!==8||!ids.has(legacy.data.ownClubId)||new Set(players).size!==players.length||
      legacy.data.table.some(t=>!ids.has(t.clubId)||t.p!==legacy.data.round)||
      legacy.data.schedule.flat().some(f=>!ids.has(f.homeId)||!ids.has(f.awayId)||f.homeId===f.awayId)) {
      throw new Error('Legacy save contains invalid clubs or fixtures. It has not been overwritten.');
    }
    return parseSave(JSON.stringify(migrateLegacyGame(legacy.data)));
  }
  // Earlier Expo v3 saves used tempo labels and did not persist debt or prizes.
  // Map those values without modifying player state or requiring a new save key.
  if(data.version===3&&Array.isArray(data.clubs)) {
    const styleFromTempo={Defensive:'High press',Balanced:'Possession',Attacking:'Counter-attack'} as const;
    data.clubs=data.clubs.map((club:any)=>{
      const {tempo,...rest}=club;
      const next={...rest,style:club.style??styleFromTempo[tempo as keyof typeof styleFromTempo]??'Possession'};
      if(next.division===undefined)next.division=data.division;
      return next;
    });
    data.debtWarning??=false;data.aiTransfers??=[];
    if(!data.aiQualityTargets)data.aiQualityTargets=[0,1,2].map((d:number)=>{
      const squad=data.clubs.filter((c:any)=>c.division===d&&c.id!==data.ownClubId).flatMap((c:any)=>c.squad);
      return squad.reduce((sum:number,p:any)=>sum+p.overall,0)/Math.max(1,squad.length);
    });
    data.summaries=data.summaries.map((s:any)=>({...s,prizeMoney:s.prizeMoney??0,promotionBonus:s.promotionBonus??0,
      debtWarning:s.debtWarning??false,forcedSale:s.forcedSale??null,forcedSaleAmount:s.forcedSaleAmount??0}));
    const legacy=worldV3Schema.safeParse(data);
    if(!legacy.success)throw new Error('This save is damaged or belongs to an unsupported version. It has not been overwritten.');
    const development=migrateLegacyDevelopment(legacy.data.progressIndex);
    data={...legacy.data,...development,version:4,
      academy:legacy.data.academy??createAcademyState(development.facilities.includes('academy')?1:0)};
  }
  if(data.version===4) {
    const versionFour=worldV4Schema.safeParse(data);
    if(!versionFour.success)throw new Error('This save is damaged or belongs to an unsupported version. It has not been overwritten.');
    data=upgradeV4Save(versionFour.data);
  }
  const parsed=worldSchema.safeParse(data);
  if(!parsed.success) {
    const fields=parsed.error.issues.slice(0,6).map(issue=>issue.path.join('.')||'root').join(', ');
    throw new Error(`This save is damaged or belongs to an unsupported version. It has not been overwritten. Invalid fields: ${fields}.`);
  }
  const game=parsed.data;
  if(!game.academy)game.academy=createAcademyState(hasFacility(game as GameState,'academy')?1:0);
  if(!game.objectives)game.objectives=assignSeasonObjectives(game as GameState);
  if(game.objectives.season!==game.season)throw new Error('Save contains objectives for a different season. It has not been overwritten.');
  rebuildTransferMarket(game as GameState);
  const clubIds=new Set(game.clubs.map(c=>c.id));
  const nonLeagueIds=new Set<string>(NON_LEAGUE_CLUBS.map(club=>club.id));
  const loanDestinationIds=new Set([...clubIds,...nonLeagueIds]);
  const playerIds=game.clubs.flatMap(c=>c.squad.map(p=>p.id));
  const academyIds=[...game.academy.candidates,...game.academy.players].map(player=>player.id);
  const allIds=[...playerIds,...academyIds,...game.freeAgents.map(player=>player.id)];
  const allPlayers=[...game.clubs.flatMap(c=>c.squad),...game.academy.candidates,...game.academy.players,...game.freeAgents];
  const rangesValid=allPlayers.every(player=>!player.potentialRange||
    player.potential>=player.potentialRange.min&&player.potential<=player.potentialRange.max&&
    player.potentialRange.min<=player.potentialRange.max);
  const wonderkidFlagsValid=allPlayers.every(player=>
    (player.wonderkidGem!==true||player.potential<=90)&&
    (player.wonderkidDiscovered!==true||player.wonderkidGem===true));
  const facilitiesValid=game.facilities.length===new Set(game.facilities).size&&
    game.facilities.every(id=>['trainingPitch','medical','academy','scouting','megastore','clubOffices','indoorTraining'].includes(id));
  const shortlistValid=new Set(game.shortlist).size===game.shortlist.length&&
    game.shortlist.every(id=>game.market.some(item=>item.player.id===id));
  const squadSizesValid=game.clubs.every(club=>club.squad.length>=16&&club.squad.length<=22);
  const transferDealIds=[...game.transferBids.map(item=>item.id),...game.incomingBids.map(item=>item.id)];
  const transferDealsValid=new Set(transferDealIds).size===transferDealIds.length&&
    transferDealIds.every(id=>id<game.nextId)&&
    game.transferBids.every(bid=>clubIds.has(bid.clubId)&&bid.clubId!==game.ownClubId&&
      allIds.includes(bid.playerId))&&
    game.incomingBids.every(bid=>clubIds.has(bid.clubId)&&bid.clubId!==game.ownClubId&&
      (allIds.includes(bid.playerId)||bid.status==='accepted'))&&
    new Set(game.preContracts.map(item=>item.playerId)).size===game.preContracts.length&&
    game.preContracts.every(item=>{
      const source=game.clubs.find(club=>club.id===item.fromClubId),target=game.clubs.find(club=>club.id===item.toClubId);
      return Boolean(source&&target&&source.id!==target.id&&source.squad.some(player=>player.id===item.playerId));
    });
  const managedPlayers=[...game.academy.players,...game.clubs.find(club=>club.id===game.ownClubId)!.squad];
  const loanedIds=new Set(game.academy.loans.map(loan=>loan.playerId));
  const academyReferencesValid=game.academy.players.length<=academyCapacity(game.academy.level)&&
    game.academy.signedThisIntake<=academySigningSlots(game.academy.level)&&
    (!game.academy.candidates.length||game.academy.intakeSeason===game.season)&&
    managedPlayers.every(player=>Boolean(player.onLoan)===loanedIds.has(player.id))&&
    game.academy.candidates.every(player=>player.potential>=player.potentialRange.min&&player.potential<=player.potentialRange.max)&&
    game.academy.players.every(player=>player.potential>=player.potentialRange.min&&player.potential<=player.potentialRange.max)&&
    new Set(game.academy.loans.map(loan=>loan.playerId)).size===game.academy.loans.length&&
    game.academy.loans.every(loan=>{
      const player=loan.source==='academy'
        ?game.academy!.players.find(item=>item.id===loan.playerId)
        :game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(item=>item.id===loan.playerId);
      return Boolean(player?.onLoan)&&loanDestinationIds.has(loan.clubId)&&
        (nonLeagueIds.has(loan.clubId)
          ?loan.source==='academy'&&loan.playingTime==='Regular'
          :loan.playingTime!=='Regular');
    })&&game.academy.offers.every(set=>{
      const player=set.source==='academy'
        ?game.academy!.players.find(item=>item.id===set.playerId)
        :game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(item=>item.id===set.playerId);
      return Boolean(player)&&new Set(set.offers.map(offer=>offer.clubId)).size===3&&set.offers.every(offer=>
        loanDestinationIds.has(offer.clubId)&&(
          nonLeagueIds.has(offer.clubId)
            ?set.source==='academy'&&offer.playingTime==='Regular'
            :offer.playingTime!=='Regular'));
    });
  let pendingIsValid=true;
  if(game.pendingRound) {
    const pending=game.pendingRound,ownIndex=game.leagues.flatMap(league=>league.schedule[game.round]!).findIndex(
      fixture=>fixture.homeId===pending.match.homeId&&fixture.awayId===pending.match.awayId,
    );
    const home=game.clubs.find(club=>club.id===pending.match.homeId),away=game.clubs.find(club=>club.id===pending.match.awayId);
    const sidePlayers=[home,away],sideKeys=['home','away'] as const;
    const original=game.pendingRound.originalChoices;
    const originalClub=game.clubs.find(club=>club.id===original?.clubId);
    const originalValid=!original||(original.clubId===game.ownClubId&&Boolean(originalClub)&&
      original.lineup.every(id=>id===null||originalClub!.squad.some(player=>player.id===id)));
    pendingIsValid=ownIndex===pending.before.length&&(pending.match.homeId===game.ownClubId||pending.match.awayId===game.ownClubId)&&pending.before.every((saved,index)=>{
      const fixture=game.leagues.flatMap(league=>league.schedule[game.round]!)[index]!;
      return saved.homeId===fixture.homeId&&saved.awayId===fixture.awayId;
    })&&Boolean(home&&away)&&originalValid&&
      sidePlayers.every((club,index)=>{
        const side=sideKeys[index]!,roster=new Set(club!.squad.map(player=>player.id));
        const active=pending.match.activePlayerIds[side],used=pending.match.usedPlayerIds[side];
        const statsForSide=pending.match.playerStats[side];
        return new Set(active).size===active.length&&new Set(used).size===used.length&&active.length<=11&&
          active.every(id=>roster.has(id)&&used.includes(id))&&used.every(id=>roster.has(id))&&
          statsForSide.every(item=>roster.has(item.playerId))&&
          pending.match.substitutionsUsed[side]<=MAX_MATCH_SUBSTITUTIONS;
      })&&pending.match.possessions.home+pending.match.possessions.away===270&&
      pending.match.events.every(event=>event.minute>=1&&event.minute<=45&&
        (event.clubId===pending.match.homeId||event.clubId===pending.match.awayId));
  }
  const leaguesValid=new Set(game.leagues.map(l=>l.division)).size===3&&game.leagues.every(l=>{
    const members=game.clubs.filter(c=>c.division===l.division).map(c=>c.id),ids=new Set(members);
    const fixtures=l.schedule.flat();
    return ids.size===8&&new Set(l.table.map(t=>t.clubId)).size===8&&
      l.table.every(t=>ids.has(t.clubId)&&t.p===game.round&&t.p===t.w+t.d+t.l&&t.pts===3*t.w+t.d)&&
      l.schedule.every(round=>new Set(round.flatMap(f=>[f.homeId,f.awayId])).size===8)&&
      fixtures.every(f=>ids.has(f.homeId)&&ids.has(f.awayId)&&f.homeId!==f.awayId)&&
      members.every(id=>fixtures.filter(f=>f.homeId===id).length===7&&fixtures.filter(f=>f.awayId===id).length===7&&
        members.filter(other=>other!==id).every(other=>fixtures.filter(f=>f.homeId===id&&f.awayId===other).length===1))&&
      l.totals.games===game.round*4;
  });
  if(clubIds.size!==24||!clubIds.has(game.ownClubId)||new Set(allIds).size!==allIds.length||
     allIds.some(id=>id>=game.nextId)||!squadSizesValid||!transferDealsValid||
     !leaguesValid||!facilitiesValid||!rangesValid||!wonderkidFlagsValid||
    game.clubs.find(c=>c.id===game.ownClubId)?.division!==game.division||
    game.totals.games!==game.leagues.reduce((s,l)=>s+l.totals.games,0)||
     game.totals.totalIncome-game.totals.totalWages!==game.totals.operatingNet||
     !pendingIsValid||!academyReferencesValid||!shortlistValid) {
    throw new Error('Save contains invalid club or player records. It has not been overwritten.');
  }
  if(game.pendingRound&&!game.pendingRound.originalChoices) {
    const own=game.clubs.find(club=>club.id===game.ownClubId)!;
    game.pendingRound.originalChoices={clubId:own.id,formation:own.formation,style:own.style,lineup:[...own.lineup]};
  }
  if(game.academy.level>0&&game.academy.intakeSeason===null&&!game.academy.candidates.length) {
    generateAcademyIntake(game as GameState);
  }
  return game as GameState;
}
