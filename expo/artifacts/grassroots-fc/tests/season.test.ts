import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ownClub, playRound, rolloverSeason } from '../game/game';
import { runDebug } from '../game/debug';
import { matchdayBudget, STARTING_CASH } from '../game/finances';
import { overallRating } from '../game/players';
import { parseSave } from '../game/save';
import { acceptOffer, buyPlayer, listPlayer, refreshMarket } from '../game/transfers';
import { gameRandom } from '../game/random';
import { divisionState } from '../game/league';

test('rollover preserves clubs and surviving players, ages once and resets fixtures/table',()=>{
  const game=createGame(64),clubs=game.clubs.map(c=>c.id),ages=new Map(game.clubs.flatMap(c=>c.squad.map(p=>[p.id,p.age] as const)));
  for(let i=0;i<14;i++) playRound(game);
  assert.equal(game.season,2);assert.equal(game.round,0);assert.equal(game.summaries.length,1);
  assert.equal(game.summaries[0]!.games,168);
  assert.deepEqual(game.clubs.map(c=>c.id),clubs);
  assert.ok(game.leagues.every(l=>l.table.every(t=>t.p===0&&t.pts===0)));
  for(const club of game.clubs) {
    assert.equal(club.squad.length,18);
    for(const p of club.squad) {
      if(ages.has(p.id)) assert.equal(p.age,ages.get(p.id)!+1);
      assert.equal(p.overall,overallRating(p));
    }
    // Expiring contracts plus up to three AI replacement signings may change
    // seven roster slots in a season, while the full squad is rebuilt.
    assert.ok(club.squad.filter(p=>ages.has(p.id)).length>=10);
  }
  assert.throws(()=>rolloverSeason(game));
});
test('10-season diagnostic uses all fixtures, preserves live save and remains reproducible',()=>{
  const live=createGame(1),before=JSON.stringify(live),report=runDebug();
  assert.equal(JSON.stringify(live),before);assert.equal(report.games,1680);assert.equal(report.rows.length,10);
  assert.deepEqual(report,runDebug());
  // Mixed-strength league fixtures are not an equal-team calibration sample.
  // The dedicated 20,000-game equal-team tests enforce the scoring target.
  assert.ok(Number.isFinite(report.goalsPerMatch)&&report.goalsPerMatch>0);
  assert.ok(report.rows.every(row=>Number.isFinite(row.cash)&&row.averageAge>=16&&row.averageAge<=40));
});
test('an unchanged mid-table club is near operating break-even',()=>{
  // 100 seeded initial squads; fixed fan interest excludes winning/losing streaks.
  let net=0;
  for(let seed=1;seed<=100;seed++) {
    const game=createGame(seed);
    net+=7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net);
  }
  const meanNet=net/100;
  console.info('MID_TABLE_ANNUAL_OPERATING_NET',meanNet);
  assert.ok(Math.abs(meanNet)<20000,`Expected near break-even; got ${meanNet}`);
  assert.equal(STARTING_CASH,80000);
});
test('save round-trip preserves RNG and the next round; invalid saves are rejected',()=>{
  const game=createGame();playRound(game);
  const restored=parseSave(JSON.stringify(game));
  playRound(game);playRound(restored);assert.deepEqual(game,restored);
  assert.throws(()=>parseSave('not json'));assert.throws(()=>parseSave('{"version":1}'));
  const corrupt=JSON.parse(JSON.stringify(game));corrupt.clubs[1].squad[0].id=corrupt.clubs[0].squad[0].id;
  assert.throws(()=>parseSave(JSON.stringify(corrupt)));
});
test('free-agent signings and sales preserve squad identities and update cash',()=>{
  const game=createGame();game.cash=10000000;ownClub(game).squad.pop();
  const source=game.clubs.find(club=>club.id!==game.ownClubId)!;
  const player=source.squad.pop()!;
  game.freeAgents.push(player);refreshMarket(game,gameRandom(game));
  const cash=game.cash;
  buyPlayer(game,player.id);assert.equal(game.cash,cash);assert.ok(ownClub(game).squad.includes(player));
  const p=ownClub(game).squad.find(p=>p.position==='DEF')!;
  p.academyGraduate=true;p.wonderkidGem=true;p.wonderkidDiscovered=true;
  const buyer=game.clubs.find(club=>club.id!==game.ownClubId&&club.id!==source.id)!;
  listPlayer(game,p.id,gameRandom(game));
  game.listings[0]!.offers.push({id:90000,clubId:buyer.id,amount:50000});
  const before=game.cash;acceptOffer(game,p.id,90000);
  assert.equal(game.cash,before+50000);assert.ok(!ownClub(game).squad.some(x=>x.id===p.id));
  const moved=buyer.squad.find(x=>x.id===p.id);
  assert.ok(moved);assert.equal(buyer.squad.length,18);
  assert.equal(moved.academyGraduate,true);assert.equal(moved.wonderkidGem,true);assert.equal(moved.wonderkidDiscovered,true);
});
test('academy candidates are never auto-signed and free replacements keep squads playable',()=>{
  const game=createGame(45);game.facilities=['academy'];game.academy.level=1;
  for(let n=0;n<14*10;n++) playRound(game);
  for(const club of game.clubs) {
    assert.ok(club.squad.length>=16&&club.squad.length<=22);
    assert.ok(club.squad.filter(p=>p.position==='GK').length>=2);
    assert.ok(club.squad.every(p=>p.age<44));
  }
  assert.equal(game.academy.players.length,0);
  assert.ok(ownClub(game).squad.every(player=>!player.academyGraduate));
});
