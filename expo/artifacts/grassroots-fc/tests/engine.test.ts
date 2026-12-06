import test from 'node:test';
import assert from 'node:assert/strict';
import { benchmarkTeams, runDivisionHealth, runStadium, runTactics } from '../game/benchmarks';
import { runMismatch } from '../game/debug';
import { simulateMatch } from '../game/sim';
import { seededRandom, gameRandom } from '../game/random';
import { startingXI } from '../game/lineup';
import { createGame, playRound } from '../game/game';
import { recruitAiClub } from '../game/world';
import { parseSave } from '../game/save';

test('15-OVR quality gap wins 65–75% and loses at most 15% over 5,000 games',()=>{
  const r=runMismatch();console.info('QUALITY_MISMATCH',JSON.stringify(r));
  assert.ok(r.winPct>=65&&r.winPct<=75);assert.ok(r.lossPct<=15);
});
test('20,000 equal 60-OVR matches retain 2.7 goals and 45/25/30 venue calibration',()=>{
  const [a,b]=benchmarkTeams(),rng=seededRandom(20261205),games=20000;
  let goals=0,wins=0,draws=0,losses=0;
  for(let i=0;i<games;i++) {
    const r=simulateMatch(a,b,rng);goals+=r.homeGoals+r.awayGoals;
    if(r.homeGoals>r.awayGoals)wins++;else if(r.homeGoals===r.awayGoals)draws++;else losses++;
  }
  const r={games,goalsPerMatch:goals/games,homePct:wins/games*100,drawPct:draws/games*100,awayPct:losses/games*100};
  console.info('EQUAL_60_OVR',JSON.stringify(r));
  assert.ok(Math.abs(r.goalsPerMatch-2.7)<.12);
  assert.ok(Math.abs(r.homePct-45)<2&&Math.abs(r.drawPct-25)<2&&Math.abs(r.awayPct-30)<2);
});
test('nine 2,000-game tactical trials demonstrate formation and tempo trade-offs',()=>{
  const r=runTactics();console.info('TACTICAL_TRIALS',JSON.stringify(r));
  for(const f of ['4-4-2','4-3-3','5-3-2']) {
    const d=r.rows.find(row=>row.formation===f&&row.tempo==='Defensive')!;
    const b=r.rows.find(row=>row.formation===f&&row.tempo==='Balanced')!;
    const a=r.rows.find(row=>row.formation===f&&row.tempo==='Attacking')!;
    assert.ok(d.avgFor<b.avgFor&&b.avgFor<a.avgFor);
    assert.ok(d.avgAgainst<b.avgAgainst&&b.avgAgainst<a.avgAgainst);
  }
  for(const tempo of ['Defensive','Balanced','Attacking']) {
    const d=r.rows.find(row=>row.formation==='5-3-2'&&row.tempo===tempo)!;
    const b=r.rows.find(row=>row.formation==='4-4-2'&&row.tempo===tempo)!;
    const a=r.rows.find(row=>row.formation==='4-3-3'&&row.tempo===tempo)!;
    assert.ok(d.avgFor<b.avgFor&&b.avgFor<a.avgFor);
    assert.ok(d.avgAgainst<b.avgAgainst&&b.avgAgainst<a.avgAgainst);
  }
});
test('full-stadium tier-7 bonus adds 4–6 percentage points across paired 20,000-game samples',()=>{
  const r=runStadium();console.info('STADIUM_TRIAL',JSON.stringify(r));
  assert.ok(r.homeWinIncreasePoints>=4&&r.homeWinIncreasePoints<=6);
  assert.equal(r.baseline.bonus,0);assert.equal(r.fullTier7.bonus,2);
});
test('all divisions avoid quality deflation over 20 seasons with promotion/relegation',()=>{
  for(const seed of [20261202,42,9182]) {
    const r=runDivisionHealth(20,seed),first=r.rows[0]!;
    console.info('DIVISION_HEALTH',JSON.stringify(r));
    for(const row of r.rows)for(const d of row.divisions) {
      assert.ok(Math.abs(d.overall-first.divisions[d.division]!.overall)<=2,`seed ${seed}, season ${row.season}, AI division ${d.division}`);
      assert.ok(Math.abs(d.allClubOverall-first.divisions[d.division]!.allClubOverall)<=2,`seed ${seed}, season ${row.season}, full division ${d.division}`);
    }
    assert.ok(r.signings>0&&r.vacancies>0);
  }
});
test('every shot is a replayable chance and all score, SOT and possession totals reconcile',()=>{
  const [home,away]=benchmarkTeams(),clubs=[home,away];
  for(let seed=1;seed<=100;seed++) {
    const r=simulateMatch(home,away,seededRandom(seed));
    const active=clubs.map(c=>new Set(startingXI(c).map(p=>p.id)));
    for(const e of r.events) {
      const team=e.clubId===home.id?0:1;
      if(e.type==='sub') {
        assert.ok(active[team]!.has(e.replacedPlayerId!));
        active[team]!.delete(e.replacedPlayerId!);active[team]!.add(e.playerId);
      }else {
        assert.ok(active[team]!.has(e.playerId));
        if(e.type==='red')active[team]!.delete(e.playerId);
      }
      if(e.chance) {
        assert.equal(e.chance.attackerId,e.playerId);assert.equal(e.chance.outcome,e.type);
        assert.ok(e.minute>=1&&e.minute<=90);
        if(e.chance.assisterId)assert.ok(e.chance.assisterId!==e.playerId&&active[team]!.has(e.chance.assisterId));
        if(e.chance.goalkeeperId)assert.ok(active[1-team]!.has(e.chance.goalkeeperId));
      } else assert.ok(!['goal','save','wide','blocked'].includes(e.type));
    }
    for(const [i,c] of clubs.entries()) {
      const chances=r.events.filter(e=>e.clubId===c.id&&e.chance);
      assert.equal(chances.length,i===0?r.homeShots:r.awayShots);
      assert.equal(chances.filter(e=>e.type==='goal').length,i===0?r.homeGoals:r.awayGoals);
      assert.equal(chances.filter(e=>e.type==='goal'||e.type==='save').length,i===0?r.homeSOT:r.awaySOT);
      const players=i===0?r.homePlayers:r.awayPlayers;
      assert.equal(players.reduce((s,p)=>s+p.goals,0),chances.filter(e=>e.type==='goal').length);
      assert.equal(players.reduce((s,p)=>s+p.assists,0),chances.filter(e=>e.type==='goal'&&e.assistId).length);
    }
    assert.equal(r.possessions!.home+r.possessions!.away,540);
    assert.equal(r.homePossession,Math.round(r.possessions!.home/540*100));
  }
});
test('AI recruitment changes roster membership, never surviving player ratings or attributes',()=>{
  const game=createGame(),club=game.clubs[1]!,before=JSON.parse(JSON.stringify(club.squad));
  recruitAiClub(game,club,gameRandom(game),2);
  assert.equal(club.squad.length,18);
  for(const p of club.squad) {
    const original=before.find((old:{id:number})=>old.id===p.id);
    if(original)assert.deepEqual(p,original);
  }
  assert.ok(club.squad.filter(p=>before.some((old:{id:number})=>old.id===p.id)).length>=15);
  assert.ok(game.aiTransfers!.length>0);
});
test('new chance data survives save/load and old v3 results without it still load',()=>{
  const game=createGame();playRound(game);
  const raw=JSON.stringify(game),loaded=parseSave(raw);
  assert.deepEqual(loaded,JSON.parse(raw));
  const old=JSON.parse(raw);
  delete old.aiTransfers;delete old.aiQualityTargets;
  for(const r of [old.lastMatch,...old.lastRound]){
    delete r.possessions;for(const e of r.events){delete e.chance;delete e.replacedPlayerId;}
  }
  assert.doesNotThrow(()=>parseSave(JSON.stringify(old)));
});
