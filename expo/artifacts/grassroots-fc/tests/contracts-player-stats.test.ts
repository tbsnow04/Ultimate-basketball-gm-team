import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFacility, createGame, ownClub, playRound, rolloverSeason } from '../game/game';
import { createPlayerContract, defaultContractLength, MATCHWEEKS_PER_SEASON, renewalDemand, seasonalWageCost,
  submitRenewalOffer, weeklyWageForOverall } from '../game/contracts';
import { recordPlayerSeasonStats, summarizePlayerStats } from '../game/playerStats';
import { buyPlayer, quickSellPlayer } from '../game/transfers';
import { rebuildTransferMarket } from '../game/transferMarket';
import { promoteAcademyPlayer, signAcademyCandidate } from '../game/academy';
import { ATTRIBUTES, overallRating } from '../game/players';
import { parseSave } from '../game/save';
import type { MatchResult, PlayerMatchStats } from '../game/types';
import { fillClubFromFreeAgents } from '../game/world';
import { MIN_SQUAD_SIZE } from '../game/constants';

function resultFor(game:ReturnType<typeof createGame>,home:PlayerMatchStats[],away:PlayerMatchStats[]):MatchResult {
  const homeId=game.ownClubId,awayId=game.clubs.find(club=>club.id!==homeId)!.id;
  return {
    homeId,awayId,homeGoals:1,awayGoals:0,homeShots:3,awayShots:2,homeSOT:2,awaySOT:1,
    homePossession:54,homeCorners:2,awayCorners:1,homeFouls:4,awayFouls:5,
    homePlayers:home,awayPlayers:away,events:[
      {minute:31,type:'goal',clubId:homeId,playerId:home[0]!.playerId,text:'Goal'},
      {minute:31,type:'yellow',clubId:homeId,playerId:home[1]!.playerId,text:'Yellow card'},
      {minute:68,type:'red',clubId:homeId,playerId:home[1]!.playerId,text:'Red card'},
    ],
  };
}

test('starting club contracts preserve the former division-scaled wage formula',()=>{
  const game=createGame(12001);
  for(const club of game.clubs) {
    const wageTotal=club.squad.reduce((sum,player)=>sum+player.contract.weeklyWage,0);
    const previousFormula=club.squad.reduce((sum,player)=>
      sum+Math.round(Math.max(0,1218+(player.overall-60)*4)*[1,1.4,2][club.division]!),0);
    assert.equal(wageTotal,previousFormula,club.name);
    assert.equal(club.squad.length,18);
    assert.ok(club.squad.every(player=>player.contract.endSeason>=game.season));
  }
});

test('starting contract lengths stay spread across all clubs in 50 new worlds',()=>{
  let olderLengthTotal=0,olderCount=0,youngGoodLengthTotal=0,youngGoodCount=0;
  const totals=[0,0,0,0,0];let maxEndingAtOnce=0;
  for(let seed=1;seed<=50;seed++) {
    const game=createGame(55000+seed);
    for(const club of game.clubs) {
      const lengths=club.squad.map(player=>player.contract.endSeason-game.season+1);
      const counts=[1,2,3,4,5].map(length=>lengths.filter(item=>item===length).length);
      counts.forEach((count,index)=>{totals[index]+=count;});
      maxEndingAtOnce=Math.max(maxEndingAtOnce,...counts);
      assert.ok(counts.every(count=>count>0),`${seed} ${club.name}: ${counts.join('/')}`);
      assert.ok(Math.max(...counts)<=Math.ceil(club.squad.length*.3),`${seed} ${club.name}: ${counts.join('/')}`);
      for(const player of club.squad) {
        const length=player.contract.endSeason-game.season+1;
        if(player.age>=30) {olderLengthTotal+=length;olderCount++;}
        if(player.age<=23&&player.overall>=68) {youngGoodLengthTotal+=length;youngGoodCount++;}
      }
    }
  }
  assert.ok(olderCount>0&&youngGoodCount>0);
  assert.ok(olderLengthTotal/olderCount<youngGoodLengthTotal/youngGoodCount,
    `older ${olderLengthTotal/olderCount}, young-good ${youngGoodLengthTotal/youngGoodCount}`);
  console.info('INITIAL_CONTRACT_SPREAD_50_WORLDS',JSON.stringify({
    assignmentsByRemainingSeasons:totals,maxEndingAtOneClubSeason:maxEndingAtOnce,
    olderAverageYears:olderLengthTotal/olderCount,youngGoodAverageYears:youngGoodLengthTotal/youngGoodCount,
  }));
});

test('rollover fills first-team vacancies from free agents on normal division wages',()=>{
  const game=createGame(55060),before=new Map(game.clubs.map(club=>[club.id,new Set(club.squad.map(player=>player.id))]));
  const logStart=game.aiTransfers?.length??0;
  for(const club of game.clubs)for(const player of club.squad) {
    player.age=25;
    if(club.id!==game.ownClubId) {
      const target=Math.max(35,(game.aiQualityTargets?.[club.division]??60)-10);
      ATTRIBUTES.forEach(attribute=>{player[attribute]=target;});
      player.overall=overallRating(player);
      player.potential=Math.max(player.potential,player.overall);
    }
    player.contract.endSeason=game.season;
  }
  game.round=14;
  for(const league of game.leagues)for(const row of league.table) {
    Object.assign(row,{p:14,w:7,d:0,l:7,pts:21,gf:20,ga:10});
  }
  rolloverSeason(game);
  assert.ok(game.clubs.every(club=>club.squad.length>=MIN_SQUAD_SIZE&&club.squad.length<=22));
  const vacancyIds=new Set((game.aiTransfers??[]).slice(logStart)
    .filter(item=>item.reason==='vacancy').map(item=>item.playerId));
  const finalDivisionAverages=[0,1,2].map(division=>{
    const players=game.clubs.filter(item=>item.division===division).flatMap(item=>item.squad);
    return players.reduce((sum,player)=>sum+player.overall,0)/players.length;
  });
  for(const club of game.clubs) {
    const original=before.get(club.id)!;
    const signings=club.squad.filter(player=>!original.has(player.id));
    for(const player of signings) {
      if(club.id===game.ownClubId||vacancyIds.has(player.id)) {
        assert.equal(player.contract.weeklyWage,weeklyWageForOverall(player.overall,club.division));
        assert.ok(player.age>=21&&player.age<=28,`${club.name} replacement age ${player.age}`);
        assert.ok(Math.abs(player.overall-finalDivisionAverages[club.division]!)<=8,
          `${club.name} replacement OVR ${player.overall}, division average ${finalDivisionAverages[club.division]}`);
      }
      assert.ok(player.contract.endSeason>=game.season);
    }
  }
  assert.ok((game.aiTransfers??[]).slice(logStart).some(item=>item.reason==='vacancy'));
});

test('seasonal wage estimates use the 14 matchweeks in a season',()=>{
  assert.equal(MATCHWEEKS_PER_SEASON,14);
  assert.equal(seasonalWageCost(346),4_844);
  assert.equal(seasonalWageCost(-100),-1_400);
});

test('academy graduates receive three-year deals and purchases receive age-based defaults',()=>{
  const game=createGame(12006);
  game.cash=1_000_000;
  buildFacility(game,'academy');
  const candidate=game.academy.candidates[0]!;
  const youth=signAcademyCandidate(game,candidate.id);
  youth.age=19;
  ownClub(game).squad.pop();
  const promoted=promoteAcademyPlayer(game,youth.id);
  assert.equal(promoted.contract.endSeason,game.season+2);
  assert.equal(promoted.academyGraduate,true);
  assert.equal(promoted.joinedSeason,game.season);

  const buyer=createGame(12007);
  buyer.cash=1_000_000;
  const source=buyer.clubs.find(club=>club.id!==buyer.ownClubId)!;
  const marketPlayer=source.squad.pop()!;
  buyer.freeAgents.push(marketPlayer);rebuildTransferMarket(buyer);
  const expectedLength=defaultContractLength(marketPlayer.age,marketPlayer.overall);
  ownClub(buyer).squad.pop();
  buyPlayer(buyer,marketPlayer.id);
  const signed=ownClub(buyer).squad.find(player=>player.id===marketPlayer.id)!;
  assert.equal(signed.contract.endSeason,buyer.season+expectedLength-1);
  assert.equal(signed.joinedSeason,buyer.season);
  const fixed=createPlayerContract({age:19,overall:72},buyer.season,buyer.division,{length:3});
  assert.equal(fixed.endSeason,buyer.season+2);
});

test('renewal demands, attempts, and talks-closing rules are enforced',()=>{
  const game=createGame(12002),player=ownClub(game).squad[0]!;
  const demand=renewalDemand(player,game.division);
  game.rng=1;
  const accepted=submitRenewalOffer(game,player.id,{...demand,weeklyWage:Math.round(demand.weeklyWage*1.1)});
  assert.equal(accepted.accepted,true);
  assert.equal(player.contract.weeklyWage,Math.round(demand.weeklyWage*1.1));

  const refusedGame=createGame(12008),refusedPlayer=ownClub(refusedGame).squad[0]!;
  const refusedDemand=renewalDemand(refusedPlayer,refusedGame.division);
  const low={...refusedDemand,weeklyWage:Math.floor(refusedDemand.weeklyWage*.5)};
  const refused=submitRenewalOffer(refusedGame,refusedPlayer.id,low);
  assert.deepEqual(refused,{accepted:false,chance:0,talksClosed:true});
  assert.equal(refusedPlayer.contract.attempts,1);
  assert.equal(refusedPlayer.contract.talksClosedUntilSeason,refusedGame.season+1);
  assert.throws(()=>submitRenewalOffer(refusedGame,refusedPlayer.id,refusedDemand),/talks are closed/);

  refusedPlayer.contract.talksClosedUntilSeason=undefined;
  refusedPlayer.contract.attempts=3;
  refusedPlayer.contract.attemptsSeason=refusedGame.season;
  assert.throws(()=>submitRenewalOffer(refusedGame,refusedPlayer.id,refusedDemand),/all three renewal attempts/);
});

test('renewal asks use current-division fair wages with a capped premium',()=>{
  const game=createGame(12010),player=ownClub(game).squad[0]!;
  player.age=22;player.overall=70;player.potential=90;player.contract.role='Key player';
  player.contract.weeklyWage=20_000;
  const base=weeklyWageForOverall(player.overall,game.division);
  const demand=renewalDemand(player,game.division);
  assert.equal(demand.weeklyWage,Math.round(base*1.15/50)*50);
  assert.equal(demand.weeklyWage,renewalDemand(player,game.division).weeklyWage);

  const olderDeclining={...player,age:36,overall:52,potential:50,
    contract:{...player.contract,role:'Squad' as const,weeklyWage:3_000}};
  assert.ok(renewalDemand(olderDeclining,game.division).weeklyWage<olderDeclining.contract.weeklyWage);
  assert.ok(renewalDemand(player,1).weeklyWage>renewalDemand(player,0).weeklyWage);
});

test('expiring contracts leave the managed squad and old saves gain contract defaults',()=>{
  const game=createGame(12003);
  game.cash=10_000_000;
  const leaving=ownClub(game).squad.find(player=>player.age<31)!;
  leaving.contract.endSeason=game.season;leaving.contract.leaveAtExpiry=true;
  for(let round=0;round<14;round++)playRound(game,true);
  game.preContracts=game.preContracts.filter(item=>item.playerId!==leaving.id);
  rolloverSeason(game);
  assert.ok(!ownClub(game).squad.some(player=>player.id===leaving.id));
  assert.ok(game.freeAgents.some(player=>player.id===leaving.id)||
    game.clubs.some(club=>club.id!==game.ownClubId&&club.squad.some(player=>player.id===leaving.id)));
  const saved=parseSave(JSON.stringify(game));
  assert.ok(saved.freeAgents.some(player=>player.id===leaving.id)||
    saved.clubs.some(club=>club.id!==saved.ownClubId&&club.squad.some(player=>player.id===leaving.id)));

  const old=JSON.parse(JSON.stringify(createGame(12004))) as any;
  old.version=4;
  old.aiTransfers=old.aiTransfers.filter((item:any)=>item.reason!=='market');
  delete (old as Partial<typeof old>).freeAgents;
  delete (old as Partial<typeof old>).shortlist;
  const strip=(player:Record<string,unknown>)=>{delete player.contract;delete player.seasonStats;delete player.joinedSeason;};
  for(const club of old.clubs)for(const player of club.squad)strip(player as unknown as Record<string,unknown>);
  for(const item of old.market)strip(item.player as unknown as Record<string,unknown>);
  for(const player of [...old.academy.players,...old.academy.candidates])strip(player as unknown as Record<string,unknown>);
  const migrated=parseSave(JSON.stringify(old));
  assert.equal(migrated.version,5);
  assert.ok(migrated.clubs.every(club=>club.squad.every(player=>
    player.contract.weeklyWage===weeklyWageForOverall(player.overall,club.division)&&player.seasonStats.length===0,
  )));
});

test('AI renews most good players whose contracts expire',()=>{
  const game=createGame(12009);
  const goodPlayers=game.clubs.filter(item=>item.id!=='club-0').map(club=>{
    const player=club.squad[0]!;
    const target=Math.round(game.aiQualityTargets![club.division]!+6);
    player.age=25;player.potential=99;ATTRIBUTES.forEach(attribute=>{player[attribute]=target;});
    player.overall=overallRating(player);
    player.contract.endSeason=game.season;
    return {club,player};
  });
  for(let round=0;round<14;round++)playRound(game,true);
  rolloverSeason(game);
  const retained=goodPlayers.filter(({player})=>game.clubs.some(club=>club.squad.some(item=>item.id===player.id))).length;
  assert.ok(retained>=18,`${retained} of ${goodPlayers.length} good players stayed in the league`);
});

test('season and career totals include substitutes, cards, clean sheets, POTM, and transfers',()=>{
  const game=createGame(12005),club=ownClub(game),forward=club.squad.find(player=>player.position==='FWD')!;
  const defender=club.squad.find(player=>player.position==='DEF')!;
  const keeper=club.squad.find(player=>player.position==='GK')!;
  const substitute=club.squad.find(player=>player.position==='MID')!;
  const opponent=game.clubs.find(item=>item.id!==club.id)!;
  const first=resultFor(game,[
    {playerId:forward.id,goals:1,assists:0,yellow:0,red:false,rating:8},
    {playerId:defender.id,goals:0,assists:0,yellow:1,red:true,rating:6.8},
    {playerId:keeper.id,goals:0,assists:0,yellow:0,red:false,rating:7},
    {playerId:substitute.id,goals:0,assists:1,yellow:0,red:false,rating:9},
  ],[{playerId:opponent.squad[0]!.id,goals:0,assists:0,yellow:0,red:false,rating:6.4}]);
  recordPlayerSeasonStats(game,club,first);
  assert.deepEqual(summarizePlayerStats(substitute.seasonStats),{
    season:0,clubId:'',clubName:'',appearances:1,goals:0,assists:1,averageRating:9,ratingTotal:9,
    yellowCards:0,redCards:0,playerOfMatch:1,cleanSheets:0,
  });
  assert.equal(defender.seasonStats[0]!.yellowCards,1);
  assert.equal(defender.seasonStats[0]!.redCards,1);
  assert.equal(defender.seasonStats[0]!.cleanSheets,1);
  assert.equal(keeper.seasonStats[0]!.cleanSheets,1);

  quickSellPlayer(game,forward.id);
  const newClub=game.clubs.find(item=>item.squad.some(player=>player.id===forward.id))!;
  recordPlayerSeasonStats(game,newClub,{
    ...first,homeId:newClub.id,awayId:club.id,
    homePlayers:[{playerId:forward.id,goals:0,assists:0,yellow:0,red:false,rating:7.2}],
    awayPlayers:[],
    homeGoals:0,awayGoals:0,events:[],
  });
  assert.equal(forward.seasonStats.length,2);
  assert.equal(summarizePlayerStats(forward.seasonStats).appearances,2);
  assert.equal(forward.seasonStats[0]!.clubId,club.id);
  assert.equal(forward.seasonStats[1]!.clubId,newClub.id);
  assert.equal(forward.joinedSeason,game.season);
});
