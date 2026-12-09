import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ownClub, playRound, rolloverSeason } from '../game/game';
import { divisionState, sortedTable } from '../game/league';
import { parseSave } from '../game/save';
import { runDebug, runMismatch } from '../game/debug';
import type { LegacyGameState } from '../game/types';

test('world contains three eight-club divisions with unique persistent squads',()=>{
  const game=createGame();
  assert.equal(game.clubs.length,24);
  assert.equal(new Set(game.clubs.map(c=>c.id)).size,24);
  const players=game.clubs.flatMap(c=>c.squad);
  assert.equal(players.length,432);assert.equal(new Set(players.map(p=>p.id)).size,432);
  for(const l of game.leagues) {
    assert.equal(l.table.length,8);assert.equal(l.schedule.flat().length,56);
    assert.ok(l.table.every(t=>game.clubs.find(c=>c.id===t.clubId)!.division===l.division));
  }
  playRound(game);
  assert.ok(game.leagues.every(l=>l.totals.games===4));
});
test('promotion and relegation swap actual clubs at both boundaries without cascading',()=>{
  const game=createGame(),before=new Map(game.clubs.map(c=>[c.id,c.division]));
  game.round=14;
  for(const l of game.leagues) l.table.forEach((t,i)=>{
    Object.assign(t,{p:14,w:7,d:0,l:7,pts:21,gf:24-i,ga:10});
  });
  const ranks=game.leagues.map(l=>sortedTable(l.table));
  const expected=new Map(before);
  for(let lower=0;lower<2;lower++) {
    ranks[lower]!.slice(0,2).forEach(t=>expected.set(t.clubId,lower+1));
    ranks[lower+1]!.slice(-2).forEach(t=>expected.set(t.clubId,lower));
  }
  rolloverSeason(game);
  for(const c of game.clubs) assert.equal(c.division,expected.get(c.id),c.name);
  assert.equal(game.clubs.filter(c=>before.get(c.id)!==c.division).length,8);
  assert.ok(game.clubs.every(c=>Math.abs(c.division-before.get(c.id)!)<=1));
  assert.ok(game.leagues.every(l=>l.table.length===8));
  assert.equal(ownClub(game).division,game.division);
});
test('season income and wage totals reconcile with cash and division match counts',()=>{
  const report=runDebug(3);
  let cash=80000;
  for(const row of report.rows) {
    assert.equal(row.totalIncome-row.totalWages,row.operatingNet);
    const objectiveCash=(row.objectiveReview?.mainCashReward??0)+(row.objectiveReview?.sideCashReward??0);
    cash+=row.operatingNet+row.prizeMoney+row.promotionBonus+row.forcedSaleAmount+objectiveCash;assert.equal(row.cash,cash);
    assert.deepEqual(row.divisionStats.map(d=>d.games),[56,56,56]);assert.equal(row.games,168);
    assert.equal(row.aiClubs.length,23);assert.equal(row.topAiClubs.length,3);
    assert.ok(row.topAiClubs.every(c=>c.division===row.division&&c.clubId!=='club-0'));
  }
});
test('all 23 AI club identities persist across a ten-season career',()=>{
  const game=createGame(),original=game.clubs.filter(c=>c.id!==game.ownClubId).map(c=>[c.id,c.name]);
  for(let n=0;n<140;n++) playRound(game);
  assert.deepEqual(game.clubs.filter(c=>c.id!==game.ownClubId).map(c=>[c.id,c.name]),original);
  for(const row of game.summaries) assert.deepEqual(row.aiClubs.map(c=>[c.clubId,c.name]),original);
  assert.ok(game.summaries[9]!.aiClubs.some(c=>c.overall!==game.summaries[0]!.aiClubs.find(p=>p.clubId===c.clubId)!.overall));
});
test('midseason v2 save migration preserves career data and catches up only added divisions',()=>{
  const fresh=createGame();for(let n=0;n<4;n++) playRound(fresh);
  const {leagues,freeAgents,shortlist,...rest}=fresh;
  const active=divisionState(fresh);
  const legacy:LegacyGameState={
    ...rest,version:2,
    clubs:fresh.clubs.filter(c=>c.division===fresh.division).map(({division,style,squad,...club})=>({
      ...club,squad:squad.map(({contract,seasonStats,...player})=>player),
      tempo:style==='Possession'?'Balanced':style==='Counter-attack'?'Attacking':'Defensive',
    })),
    market:fresh.market.map(({player,...listing})=>({
      ...listing,player:(({contract,seasonStats,...legacyPlayer})=>legacyPlayer)(player),
    })),
    table:active.table,schedule:active.schedule,
    totals:{...active.totals,operatingNet:fresh.totals.operatingNet},
    summaries:[],
  };
  const raw=JSON.stringify(legacy),upgraded=parseSave(raw);
  assert.equal(upgraded.version,5);assert.equal(upgraded.clubs.length,24);
  assert.equal(upgraded.cash,legacy.cash);assert.equal(upgraded.round,4);assert.equal(upgraded.rng,legacy.rng);
  assert.deepEqual(upgraded.clubs.slice(0,8).map(({division,style,squad,...c})=>({
    ...c,squad:squad.map(({contract,seasonStats,...player})=>player),
    tempo:style==='Possession'?'Balanced':style==='Counter-attack'?'Attacking':'Defensive',
  })),legacy.clubs);
  assert.deepEqual(divisionState(upgraded).table,legacy.table);
  assert.equal(upgraded.totals.games,48);assert.ok(upgraded.leagues.every(l=>l.totals.games===16));
  const copy=parseSave(JSON.stringify(upgraded));playRound(upgraded);playRound(copy);
  assert.deepEqual(upgraded,copy);assert.equal(JSON.stringify(legacy),raw);
});
test('save validator rejects duplicate divisions and inconsistent fixtures or finance totals',()=>{
  const good=createGame();
  const invalid=JSON.parse(JSON.stringify(good));invalid.leagues[1].division=0;
  assert.throws(()=>parseSave(JSON.stringify(invalid)));
  const fixtures=JSON.parse(JSON.stringify(good));fixtures.leagues[0].schedule[0][0].homeId='club-23';
  assert.throws(()=>parseSave(JSON.stringify(fixtures)));
  const finance=JSON.parse(JSON.stringify(good));finance.totals.totalIncome=1;
  assert.throws(()=>parseSave(JSON.stringify(finance)));
});
test('5,000-game mismatch uses a 15-point gap and balanced venues',()=>{
  const r=runMismatch();
  assert.equal(r.difference,15);assert.equal(r.strongHomeGames,2500);assert.equal(r.strongAwayGames,2500);
  assert.equal(r.wins+r.draws+r.losses,5000);assert.ok(r.wins>r.losses);
  assert.ok(r.goalsPerMatch>2&&r.goalsPerMatch<4);
});
