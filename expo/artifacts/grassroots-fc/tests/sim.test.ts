import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ownClub, playRound } from '../game/game';
import { seededRandom } from '../game/random';
import { simulateMatch } from '../game/sim';
import { getPlaybackSummary, playbackDurationMs, skipPlaybackToFullTime } from '../game/playback';
import { parseSave } from '../game/save';
import { benchmarkTeams } from '../game/benchmarks';

test('simulation is deterministic, produces valid statistics and does not mutate clubs',()=>{
  const game=createGame(),a=game.clubs[0]!,b=game.clubs[1]!,before=JSON.stringify(game);
  const first=simulateMatch(a,b,seededRandom(42)),second=simulateMatch(a,b,seededRandom(42));
  assert.deepEqual(first,second);assert.equal(JSON.stringify(game),before);
  assert.ok(first.homeShots>=first.homeSOT&&first.homeSOT>=first.homeGoals);
  assert.ok(first.awayShots>=first.awaySOT&&first.awaySOT>=first.awayGoals);
  assert.equal(first.events.filter(e=>e.type==='goal'&&e.clubId===a.id).length,first.homeGoals);
  assert.ok(first.events.every((event,i)=>!i||event.minute>=first.events[i-1]!.minute));
});

test('20,000 evenly matched games meet scoring and home/draw/away targets',()=>{
  const [home,away]=benchmarkTeams();
  const rng=seededRandom(9182),n=20000;
  let goals=0,homeWins=0,draws=0,awayWins=0;
  for(let i=0;i<n;i++) {
    const r=simulateMatch(home,away,rng);
    goals+=r.homeGoals+r.awayGoals;
    if(r.homeGoals>r.awayGoals) homeWins++; else if(r.homeGoals<r.awayGoals) awayWins++; else draws++;
  }
  const metrics={games:n,goalsPerMatch:goals/n,homePct:homeWins/n*100,drawPct:draws/n*100,awayPct:awayWins/n*100};
  console.info('EQUAL_TEAM_CALIBRATION',JSON.stringify(metrics));
  assert.ok(metrics.goalsPerMatch>=2.5&&metrics.goalsPerMatch<=3);
  assert.ok(Math.abs(metrics.homePct-45)<2);
  assert.ok(Math.abs(metrics.drawPct-25)<2);
  assert.ok(Math.abs(metrics.awayPct-30)<2);
});

test('injured and suspended players never appear, including as substitutes',()=>{
  const game=createGame(),home=ownClub(game),banned=home.squad[0]!,injured=home.squad[2]!;
  banned.ban=1;injured.injury=3;
  const r=simulateMatch(home,game.clubs[1]!,seededRandom(1));
  assert.ok(!r.homePlayers.some(p=>p.playerId===banned.id||p.playerId===injured.id));
  assert.ok(!r.events.some(e=>e.playerId===banned.id||e.playerId===injured.id));
});

test('one round plays twelve fixtures with real squads and processes availability',()=>{
  const game=createGame();ownClub(game).squad[0]!.ban=1;ownClub(game).squad[1]!.injury=2;
  playRound(game);
  assert.equal(game.lastRound.length,12);assert.equal(game.totals.games,12);
  assert.ok(game.leagues.every(l=>l.table.every(t=>t.p===1)));
  assert.equal(ownClub(game).squad[0]!.ban,0);
  assert.equal(ownClub(game).squad[1]!.injury,1);
  for(const r of game.lastRound) {
    const ids=game.clubs.find(c=>c.id===r.awayId)!.squad.map(p=>p.id);
    assert.ok(r.awayPlayers.every(p=>ids.includes(p.playerId)));
  }
});

test('match playback reveals the stored result and player statistics without changing them',()=>{
  const game=createGame(48);playRound(game);
  const match=game.lastMatch!;
  const before=JSON.stringify(match);
  const presentation=getPlaybackSummary(match);
  assert.equal(presentation.homeGoals,match.homeGoals);
  assert.equal(presentation.awayGoals,match.awayGoals);
  assert.equal(presentation.homeShots,match.homeShots);
  assert.equal(presentation.awayShots,match.awayShots);
  assert.equal(presentation.homeSOT,match.homeSOT);
  assert.equal(presentation.awaySOT,match.awaySOT);
  assert.equal(presentation.homePossession,match.homePossession);
  assert.equal(presentation.awayPossession,100-match.homePossession);
  assert.deepEqual(presentation.homePlayers,match.homePlayers);
  assert.deepEqual(presentation.awayPlayers,match.awayPlayers);
  assert.equal(JSON.stringify(match),before);
});

test('playback pacing stays within 60–90 seconds and doubles at 2×',()=>{
  const game=createGame(49);playRound(game);
  const match=game.lastMatch!;
  const normal=playbackDurationMs(match,1),fast=playbackDurationMs(match,2);
  assert.ok(normal>=60_000&&normal<=90_000);
  assert.equal(fast,normal/2);
  assert.deepEqual(skipPlaybackToFullTime(match.events.length),{
    minute:90,eventIndex:match.events.length,phase:'fulltime',
  });
});

test('post-match injury reports are retained in the saved match result',()=>{
  const game=createGame(1);playRound(game);
  const injuries=game.lastMatch!.events.filter(event=>event.type==='injury');
  assert.ok(injuries.length>0);
  assert.ok(injuries.every(event=>event.minute===90));
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(restored.lastMatch!.events.filter(event=>event.type==='injury'),injuries);
});

test('latest match summary data survives saving and reloading unchanged',()=>{
  const game=createGame(2026);playRound(game);
  const result=game.lastMatch!;
  const rng=game.rng;
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(JSON.parse(JSON.stringify(restored.lastMatch)),JSON.parse(JSON.stringify(result)));
  assert.equal(restored.rng,rng);
  assert.ok(restored.lastMatch!.events.length>0);
  assert.ok(restored.lastMatch!.homePlayers.length>0);
  assert.ok(restored.lastMatch!.awayPlayers.length>0);
});

test('dismissals prevent later participation and cannot be replaced by a substitute',()=>{
  const game=createGame();
  for(let seed=1;seed<=300;seed++) {
    const r=simulateMatch(game.clubs[0]!,game.clubs[1]!,seededRandom(seed));
    const participated=[...r.homePlayers,...r.awayPlayers].map(p=>p.playerId);
    for(const e of r.events) {
      assert.ok(participated.includes(e.playerId));
      assert.ok(!r.events.some(red=>red.type==='red'&&red.playerId===e.playerId&&red.minute<e.minute));
    }
  }
});
