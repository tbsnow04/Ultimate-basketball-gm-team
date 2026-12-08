import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ownClub } from '../game/game';
import { assignSeasonObjectives, recordYoungSigning, settleSeasonObjectives, sideObjectiveKinds, typicalSeasonIncome, updateSeasonObjectiveAfterRound } from '../game/objectives';
import { FACILITIES, PROGRESSION } from '../game/progression';
import { parseSave } from '../game/save';
import type { MatchResult, SeasonObjective } from '../game/types';

function setExpectedRank(game:ReturnType<typeof createGame>,rank:number,division=0):void {
  const own=ownClub(game),oldDivision=own.division;
  if(oldDivision!==division) {
    const replacement=game.clubs.find(club=>club.division===division&&club.id!==own.id)!;
    own.division=division;replacement.division=oldDivision;game.division=division;
  }
  const peers=game.clubs.filter(club=>club.division===division&&club.id!==own.id);
  for(const player of [...own.squad,...peers.flatMap(club=>club.squad)])player.overall=50;
  own.squad.forEach(player=>player.overall=80);
  peers.slice(0,rank-1).forEach(club=>club.squad.forEach(player=>player.overall=99));
}

function matchFor(game:ReturnType<typeof createGame>,homeId=game.ownClubId,awayId='opponent'):MatchResult {
  return {
    homeId,awayId,homeGoals:0,awayGoals:0,homeShots:0,awayShots:0,homeSOT:0,awaySOT:0,
    homePossession:50,homeCorners:0,awayCorners:0,homeFouls:0,awayFouls:0,
    events:[],homePlayers:[],awayPlayers:[],
  };
}

function objective(kind:SeasonObjective['kind'],title='Test objective',target=1):SeasonObjective {
  return {id:`test-${kind}`,kind,title,target,progress:0,completed:false};
}

test('main objective reflects squad-rating rank and Division Two uses the requested bottom-band wording',()=>{
  const game=createGame(61101);
  setExpectedRank(game,1);
  assert.equal(assignSeasonObjectives(game).main.title,'Win the league title');
  setExpectedRank(game,2);
  assert.equal(assignSeasonObjectives(game).main.title,'Earn promotion');
  setExpectedRank(game,4);
  assert.equal(assignSeasonObjectives(game).main.title,'Finish in the top half');
  setExpectedRank(game,7);
  assert.equal(assignSeasonObjectives(game).main.title,'Finish 6th or higher');
  setExpectedRank(game,2,2);
  assert.equal(assignSeasonObjectives(game).main.title,'Finish in the top two');
});

test('side objective choices exclude unavailable academy and stadium goals',()=>{
  const game=createGame(61102);
  assert.ok(!sideObjectiveKinds(game).includes('academy_appearances'));
  assert.ok(sideObjectiveKinds(game).includes('stadium_occupancy'));
  const largerGround=createGame(61103);
  largerGround.progressIndex=PROGRESSION.findIndex(item=>item.id==='stadium2');
  assert.ok(!sideObjectiveKinds(largerGround).includes('stadium_occupancy'));
  const academyIndex=FACILITIES.findIndex(item=>item.id==='academy');
  game.facilities=['academy'];
  assert.ok(sideObjectiveKinds(game).includes('academy_appearances'));
  for(let seed=1;seed<=50;seed++) {
    const candidate=createGame(seed);
    candidate.facilities=['academy'];
    const choices=sideObjectiveKinds(candidate);
    assert.ok(choices.some(kind=>kind===assignSeasonObjectives(candidate).side.kind));
  }
});

test('live progress tracks positive cash, attendance, academy appearances, young signings, and clean sheets',()=>{
  const game=createGame(61103),own=ownClub(game);
  const cases:SeasonObjective['kind'][]=['positive_cash','stadium_occupancy','academy_appearances','young_signings','clean_sheets'];
  for(const kind of cases) {
    game.objectives.side=objective(kind);
    const result=matchFor(game);
    if(kind==='positive_cash')game.cash=100;
    if(kind==='academy_appearances') {
      const graduate=own.squad[0]!;
      graduate.academyGraduate=true;
      result.homePlayers=[{playerId:graduate.id,playerName:graduate.name,goals:0,assists:0,yellow:0,red:false,rating:6}];
    }
    if(kind==='young_signings')recordYoungSigning(game,21);
    updateSeasonObjectiveAfterRound(game,result);
    assert.equal(game.objectives.side.progress,1,kind);
    assert.equal(game.objectives.side.completed,true,kind);
  }
  const saved=parseSave(JSON.stringify(game));
  assert.deepEqual(saved.objectives,game.objectives);
});

test('objective rewards are fair, doubled only for three places above target, and misses only affect fans',()=>{
  const game=createGame(61104),own=ownClub(game),income=typicalSeasonIncome(game);
  const goal=objective('position','Finish in the top half',4);
  game.objectives.main=goal;
  game.objectives.side=objective('clean_sheets','Keep 4 clean sheets',4);
  game.objectives.side.progress=4;game.objectives.side.completed=true;
  const beforeCash=game.cash,beforeFans=own.fanInterest;
  const review=settleSeasonObjectives(game,1);
  assert.equal(review.mainCashReward,Math.round(income*.05/1000)*1000*2);
  assert.equal(review.sideCashReward,Math.round(income*.02/1000)*1000);
  assert.equal(own.fanInterest,beforeFans+7);
  assert.equal(game.cash,beforeCash+review.mainCashReward+review.sideCashReward);
  assert.ok(game.ledger.some(entry=>entry.description.includes('doubled')));

  const missed=createGame(61105),missedClub=ownClub(missed),cash=missed.cash,fans=missedClub.fanInterest;
  missed.objectives.main=objective('position','Finish in the top half',4);
  missed.objectives.side=objective('clean_sheets','Keep 4 clean sheets',4);
  const missedReview=settleSeasonObjectives(missed,5);
  assert.equal(missedReview.mainCashReward,0);
  assert.equal(missedReview.mainFanChange,-5);
  assert.equal(missedReview.sideCashReward,0);
  assert.equal(missedClub.fanInterest,fans-5);
  assert.equal(missed.cash,cash);
});

test('objective assignment and progress survive save and reload',()=>{
  const game=createGame(61106);
  game.objectives.side.progress=2;
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(restored.objectives,game.objectives);
  assert.equal(restored.objectives.season,game.season);

  const older=JSON.parse(JSON.stringify(game)) as Record<string,unknown>;
  delete older.objectives;
  const migrated=parseSave(JSON.stringify(older));
  assert.equal(migrated.objectives.season,migrated.season);
  assert.ok(migrated.objectives.main.title.length>0);
});
