import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFacility as buildGameFacility, createGame, ownClub, playRound, rolloverSeason } from '../game/game';
import {
  acceptLoanOffer, academyCapacity, academyCandidateCount, academySigningSlots,
  academyWages, createAcademyState, createLoanOffers, developPlayer, generateAcademyIntake,
  loanDestinationName, loanPlayingTimeFor, NON_LEAGUE_CLUBS,
  promoteAcademyPlayer, recordLoanRound, releaseAcademyPlayer, releaseAllAcademyCandidates,
  potentialRangeWidth, rolloverAcademy, scoutAcademyCandidate, signAcademyCandidate, upgradeAcademy,
} from '../game/academy';
import { buildFacility } from '../game/progression';
import { startingXI } from '../game/lineup';
import { createPlayer } from '../game/players';
import { seededRandom } from '../game/random';
import { matchdayBudget } from '../game/finances';
import { available } from '../game/lineup';
import { parseSave } from '../game/save';
import { updateSeasonObjectiveAfterRound } from '../game/objectives';
import type { MatchResult } from '../game/types';
import { MAX_SQUAD_SIZE } from '../game/constants';
import { playerBadgePrefix } from '../components/game/playerBadges';

function buildAcademy(seed=1) {
  const game=createGame(seed);
  game.cash=100000;
  buildFacility(game,'academy');
  return game;
}
function samplePlayer(seed:number) {
  const player=createPlayer(seededRandom(seed),900000+seed,'MID',true);
  player.age=16;player.potential=Math.min(96,player.overall+30);
  return player;
}
function trainingMean(route:'academy'|'high_loan'|'medium_loan'|'low_loan',level=2,training=0) {
  let total=0;
  for(let seed=1;seed<=100;seed++)total+=developPlayer(samplePlayer(seed),route,level,seededRandom(seed+8000),training);
  return total/100;
}

test('academy levels set spaces, yearly signing places and candidate counts',()=>{
  const expected=[
    [1,8,3,6],[2,10,4,7],[3,12,5,8],[4,14,6,9],
  ];
  for(const [level,spaces,slots,candidates] of expected) {
    assert.equal(academyCapacity(level!),spaces);
    assert.equal(academySigningSlots(level!),slots);
    assert.equal(academyCandidateCount(level!),candidates);
  }
  const potentialGapMean=(level:number)=>{
    let total=0,count=0;
    for(let seed=1;seed<=30;seed++) {
      const game=buildAcademy(seed);game.academy.level=level;
      generateAcademyIntake(game,seededRandom(seed+300));
      for(const player of game.academy.candidates){total+=player.potential-player.overall;count++;}
    }
    return total/count;
  };
  assert.ok(potentialGapMean(4)>potentialGapMean(1)+5);
});

test('building and upgrading the academy has fixed costs and debt blocks upgrades',()=>{
  const game=buildAcademy(2);
  assert.equal(game.academy.level,1);
  game.cash=-1;
  assert.throws(()=>upgradeAcademy(game),/frozen academy spending/);
  game.cash=100000;
  assert.equal(upgradeAcademy(game),2);
  assert.equal(game.cash,70000);
  assert.equal(upgradeAcademy(game),3);
  assert.equal(game.cash,10000);
  assert.throws(()=>upgradeAcademy(game),/Not enough cash/);
});

test('academy construction starts intake immediately and saves do not duplicate it',()=>{
  const game=createGame(12_103);game.cash=100000;
  assert.equal(buildGameFacility(game,'academy'),35000);
  const firstIntake=[...game.academy.candidates];
  assert.equal(firstIntake.length,academyCandidateCount(1));
  assert.equal(game.academy.intakeSeason,game.season);
  assert.equal(game.academy.signedThisIntake,0);

  const loaded=parseSave(JSON.stringify(game));
  assert.deepEqual(loaded.academy.candidates,firstIntake);
  assert.equal(loaded.academy.intakeSeason,game.season);
  assert.equal(loaded.nextId,game.nextId);
  assert.throws(()=>buildGameFacility(loaded,'academy'),/already been built/);
  assert.deepEqual(loaded.academy.candidates,firstIntake);
});

test('older built-academy saves get one first intake and the next intake stays yearly',()=>{
  const oldSave=buildAcademy(12_104);
  assert.equal(oldSave.academy.intakeSeason,null);
  assert.equal(oldSave.academy.candidates.length,0);
  const loaded=parseSave(JSON.stringify(oldSave));
  assert.equal(loaded.academy.intakeSeason,loaded.season);
  assert.equal(loaded.academy.candidates.length,academyCandidateCount(loaded.academy.level));
  const migratedCandidates=[...loaded.academy.candidates];

  assert.deepEqual(parseSave(JSON.stringify(loaded)).academy.candidates,migratedCandidates,
    'Reloading a save with an intake must preserve it rather than generate another.');
  for(let round=0;round<14;round++)playRound(loaded,true);
  rolloverSeason(loaded);
  assert.equal(loaded.season,2);
  assert.equal(loaded.academy.intakeSeason,2);
  assert.equal(loaded.academy.candidates.length,academyCandidateCount(loaded.academy.level));
  assert.ok(loaded.academy.candidates.every(candidate=>
    !migratedCandidates.some(previous=>previous.id===candidate.id),
  ));
  assert.deepEqual(parseSave(JSON.stringify(loaded)).academy.candidates,loaded.academy.candidates,
    'Reloading after rollover must retain the one intake for the new season.');
});

test('annual candidates are age 15–16, rated 35–50, and true potential stays in range',()=>{
  for(const level of [1,2,3,4]) {
    const game=buildAcademy(40+level);
    game.academy=createAcademyState(level);
    const count=generateAcademyIntake(game,seededRandom(100+level));
    assert.equal(count,academyCandidateCount(level));
    assert.ok(game.academy.candidates.every(player=>player.age>=15&&player.age<=16));
    assert.ok(game.academy.candidates.every(player=>player.overall>=35&&player.overall<=50));
    assert.ok(game.academy.candidates.every(player=>player.potential>=player.potentialRange.min&&player.potential<=player.potentialRange.max));
  }
});

test('paid scouting narrows one candidate to ±3 and charges division-scaled cash',()=>{
  const game=buildAcademy(3);game.academy.level=2;game.division=1;
  const before=game.cash;
  generateAcademyIntake(game,seededRandom(88));
  const candidate=game.academy.candidates[0]!;
  assert.equal(scoutAcademyCandidate(game,candidate.id),2100);
  assert.equal(game.cash,before-2100);
  assert.equal(candidate.potentialRange.max-candidate.potentialRange.min,6);
  assert.ok(candidate.potential>=candidate.potentialRange.min&&candidate.potential<=candidate.potentialRange.max);
  assert.deepEqual([potentialRangeWidth(15,false),potentialRangeWidth(17,false),potentialRangeWidth(18,false)],[12,8,3]);
  const withScouting=buildAcademy(31);withScouting.academy.level=2;
  generateAcademyIntake(withScouting,seededRandom(89));
  const oldRanges=new Map(withScouting.academy.candidates.map(item=>[item.id,{...item.potentialRange}]));
  buildFacility(withScouting,'scouting');
  assert.ok(withScouting.academy.candidates.every(item=>{
    const previous=oldRanges.get(item.id)!;
    return item.potentialRange.max-item.potentialRange.min<=14&&
      item.potentialRange.min>=previous.min&&item.potentialRange.max<=previous.max&&
      item.potential>=item.potentialRange.min&&item.potential<=item.potentialRange.max;
  }));
});

test('signing obeys annual slots and Academy space; release removes players',()=>{
  const game=buildAcademy(4);game.academy.level=1;
  generateAcademyIntake(game,seededRandom(70));
  const intake=[...game.academy.candidates];
  for(const candidate of intake.slice(0,3))signAcademyCandidate(game,candidate.id);
  assert.equal(game.academy.players.length,3);
  assert.throws(()=>signAcademyCandidate(game,intake[3]!.id),/all signing places/);
  game.academy.players=Array.from({length:8},(_,index)=>({...game.academy.players[index%3]!,id:970000+index}));
  assert.throws(()=>signAcademyCandidate(game,intake[3]!.id),/academy is full/);
  releaseAcademyPlayer(game,970000);
  assert.equal(game.academy.players.length,7);
});

test('unresolved candidates release before the first match and Release All clears them',()=>{
  const game=buildAcademy(5);game.academy.level=1;
  generateAcademyIntake(game,seededRandom(95));
  assert.equal(releaseAllAcademyCandidates(game),6);
  generateAcademyIntake(game,seededRandom(96));
  playRound(game);
  assert.equal(game.academy.candidates.length,0);
});

test('academy and loan development reflect level, facilities and playing time',()=>{
  const low=trainingMean('low_loan'),academy=trainingMean('academy'),high=trainingMean('high_loan');
  const levelTwo=trainingMean('academy',2,0),levelFour=trainingMean('academy',4,0);
  const withTraining=trainingMean('academy',2,1);
  console.info('ACADEMY_GROWTH_ORDER',JSON.stringify({samples:100,age:16,level:2,lowLoan:low,academy,highLoan:high,levelTwo,levelFour,trainingPitch:withTraining}));
  assert.ok(high>academy&&academy>low,`${high} > ${academy} > ${low}`);
  assert.ok(levelFour>levelTwo&&withTraining>levelTwo,`${levelFour}, ${withTraining} > ${levelTwo}`);
});

test('non-league development is regular time at 3.0 OVR per age-adjusted season',()=>{
  const at16=samplePlayer(701);at16.age=16;
  const at17=samplePlayer(702);at17.age=17;
  const before16=at16.passing,before17=at17.passing;
  developPlayer(at16,'non_league',2,()=>.5);
  developPlayer(at17,'non_league',2,()=>.5);
  assert.equal(at16.passing-before16,3);
  assert.ok(Math.abs((at17.passing-before17)-3*.95)<1e-9);
});

test('loan playing time depends on the player deficit to a club starting XI',()=>{
  const game=createGame(600),club=game.clubs.find(item=>item.id!=='club-0')!;
  const xi=startingXI(club),average=xi.reduce((sum,player)=>sum+player.overall,0)/xi.length;
  assert.equal(loanPlayingTimeFor(average+20,club),'High');
  assert.equal(loanPlayingTimeFor(average-6,club),'High');
  assert.equal(loanPlayingTimeFor(average-7,club),'Medium');
  assert.equal(loanPlayingTimeFor(average-14,club),'Medium');
  assert.equal(loanPlayingTimeFor(average-15,club),'Low');
});

test('loans offer three clubs with graded playing time, remove players from matches and return after one season',()=>{
  const game=buildAcademy(6);game.academy.level=2;
  generateAcademyIntake(game,seededRandom(801));
  const youth=signAcademyCandidate(game,game.academy.candidates[0]!.id);
  youth.age=17;
  const occupied=game.academy.players.length,totalWages=matchdayBudget(game,true).wages;
  createLoanOffers(game,youth.id,'academy');
  const set=game.academy.offers.find(item=>item.playerId===youth.id)!;
  assert.equal(set.offers.length,3);
  assert.equal(new Set(set.offers.map(offer=>offer.clubId)).size,3);
  assert.equal(set.offers.filter(offer=>NON_LEAGUE_CLUBS.some(club=>club.id===offer.clubId)).length,1);
  assert.ok(set.offers.every(offer=>{
    const destination=game.clubs.find(club=>club.id===offer.clubId);
    if(!destination)return NON_LEAGUE_CLUBS.some(club=>club.id===offer.clubId)&&offer.playingTime==='Regular';
    return destination.division<=game.division&&offer.playingTime===loanPlayingTimeFor(youth.overall,destination);
  }));
  const rank={High:4,Regular:3,Medium:2,Low:1} as const;
  const best=[...set.offers].sort((a,b)=>rank[b.playingTime]-rank[a.playingTime])[0]!;
  acceptLoanOffer(game,youth.id,best.clubId);
  assert.equal(available(youth),false);
  assert.equal(game.academy.players.length,occupied);
  assert.equal(academyWages(game),0);
  assert.ok(matchdayBudget(game,true).wages<totalWages);
  for(let round=0;round<14;round++)recordLoanRound(game,()=>0);
  const loan=game.academy.loans[0]!;
  assert.ok(loan.appearances>0);
  assert.ok(loan.ratingTrend.length>0);
  const saved=parseSave(JSON.stringify(game));
  assert.deepEqual(saved.academy,game.academy);
  const before=youth.overall;
  rolloverAcademy(game,seededRandom(55));
  assert.equal(game.academy.loans.length,0);
  assert.equal(youth.onLoan,false);
  assert.equal(youth.age,18);
  assert.ok(youth.overall>=before);
});

test('non-league destinations have names, persist in saves and pay Academy wages',()=>{
  const game=buildAcademy(611);game.academy.level=2;
  generateAcademyIntake(game,seededRandom(612));
  const youth=signAcademyCandidate(game,game.academy.candidates[0]!.id);
  youth.age=17;
  createLoanOffers(game,youth.id,'academy');
  const set=game.academy.offers.find(item=>item.playerId===youth.id)!;
  const offer=set.offers.find(item=>NON_LEAGUE_CLUBS.some(club=>club.id===item.clubId))!;
  assert.ok(offer);
  assert.equal(offer.playingTime,'Regular');
  assert.notEqual(loanDestinationName(game,offer.clubId),'Loan club');
  assert.equal(game.clubs.length,24); // Destinations do not join the simulated league world.
  assert.deepEqual(parseSave(JSON.stringify(game)).academy.offers,game.academy.offers);
  acceptLoanOffer(game,youth.id,offer.clubId);
  assert.equal(academyWages(game),0);
  recordLoanRound(game,()=>.999);
  assert.equal(game.academy.loans[0]!.appearances,1);
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(restored.academy.loans,game.academy.loans);
  assert.equal(restored.academy.loans[0]!.playingTime,'Regular');
  assert.equal(loanDestinationName(restored,restored.academy.loans[0]!.clubId),loanDestinationName(game,offer.clubId));
});

test('first-team loans are unavailable and wages are paid by the loan club',()=>{
  const game=buildAcademy(7),club=ownClub(game),player=club.squad.find(item=>item.age<=21)!;
  const wagesBefore=matchdayBudget(game,true).wages,ageBefore=player.age;
  createLoanOffers(game,player.id,'first_team');
  const firstTeamOffers=game.academy.offers[0]!.offers;
  assert.equal(firstTeamOffers.length,3);
  assert.ok(firstTeamOffers.every(offer=>offer.playingTime!=='Regular'&&game.clubs.some(item=>item.id===offer.clubId)));
  const offer=game.academy.offers[0]!.offers[0]!;
  acceptLoanOffer(game,player.id,offer.clubId);
  assert.equal(available(player),false);
  assert.ok(matchdayBudget(game,true).wages<wagesBefore);
  assert.equal(game.academy.loans[0]!.source,'first_team');
  rolloverAcademy(game,seededRandom(92));
  assert.equal(player.onLoan,false);
  assert.equal(player.age,ageBefore); // the normal season aging pass happens after return.
});

test('age-19 players block the next season until promoted or released',()=>{
  const game=buildAcademy(8);game.academy.level=1;
  generateAcademyIntake(game,seededRandom(200));
  const player=signAcademyCandidate(game,game.academy.candidates[0]!.id);
  assert.equal(player.academyGraduate,false);
  player.age=19;
  assert.throws(()=>playRound(game),/Promote or release age-19/);
  releaseAcademyPlayer(game,player.id);
  assert.doesNotThrow(()=>playRound(game));
});

test('promotion creates an academy graduate that still counts for the appearance objective',()=>{
  const game=buildAcademy(9),club=ownClub(game);
  game.academy.level=1;
  generateAcademyIntake(game,seededRandom(400));
  const player=signAcademyCandidate(game,game.academy.candidates[0]!.id);
  player.age=19;
  while(club.squad.length<MAX_SQUAD_SIZE) {
    club.squad.push(createPlayer(seededRandom(5000+club.squad.length),game.nextId++,'MID',true,club.squad));
  }
  assert.throws(()=>promoteAcademyPlayer(game,player.id),/Make room in the 22-player first team/);
  club.squad.pop();
  const promoted=promoteAcademyPlayer(game,player.id);
  assert.equal(promoted.academyGraduate,true);
  assert.equal(playerBadgePrefix(promoted),'🎓 ');
  assert.equal(club.squad.length,MAX_SQUAD_SIZE);
  game.objectives.side={id:'academy-appearances',kind:'academy_appearances',title:'Academy appearances',target:1,progress:0,completed:false};
  const result:MatchResult={
    homeId:game.ownClubId,awayId:'opponent',homeGoals:0,awayGoals:0,homeShots:0,awayShots:0,homeSOT:0,awaySOT:0,
    homePossession:50,homeCorners:0,awayCorners:0,homeFouls:0,awayFouls:0,events:[],
    homePlayers:[{playerId:promoted.id,playerName:promoted.name,goals:0,assists:0,yellow:0,red:false,rating:6}],
    awayPlayers:[],
  };
  updateSeasonObjectiveAfterRound(game,result);
  assert.equal(game.objectives.side.progress,1);
});

test('older saves preserve first-team academy graduates and initialize the purchased academy at level one',()=>{
  const game=buildAcademy(10),graduate=ownClub(game).squad[0]!;
  graduate.academyGraduate=true;
  const raw=JSON.parse(JSON.stringify(game));
  delete raw.academy;
  const restored=parseSave(JSON.stringify(raw));
  assert.equal(restored.academy.level,1);
  assert.ok(ownClub(restored).squad.some(player=>player.id===graduate.id&&player.academyGraduate));
});
