import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTableResult, createSchedule, createTable, nextDivision, sortedTable } from '../game/league';
test('14-round schedule has one game per club per round and each pair has both venues',()=>{
  const ids=Array.from({length:8},(_,i)=>`club-${i}`),schedule=createSchedule(ids);
  assert.equal(schedule.length,14);assert.equal(schedule.flat().length,56);
  for(const round of schedule) assert.equal(new Set(round.flatMap(f=>[f.homeId,f.awayId])).size,8);
  for(const a of ids) {
    assert.equal(schedule.flat().filter(f=>f.homeId===a).length,7);
    assert.equal(schedule.flat().filter(f=>f.awayId===a).length,7);
    for(const b of ids.filter(id=>id!==a)) assert.equal(schedule.flat().filter(f=>f.homeId===a&&f.awayId===b).length,1);
  }
});
test('league table mirrors wins, draws, losses and goals with standard points',()=>{
  const table=createTable(['a','b','c']);
  applyTableResult(table,{homeId:'a',awayId:'b',homeGoals:3,awayGoals:1});
  applyTableResult(table,{homeId:'a',awayId:'c',homeGoals:1,awayGoals:1});
  applyTableResult(table,{homeId:'b',awayId:'c',homeGoals:0,awayGoals:2});
  assert.deepEqual(table[0],{clubId:'a',p:2,w:1,d:1,l:0,gf:4,ga:2,pts:4});
  assert.equal(table.reduce((s,t)=>s+t.gf,0),table.reduce((s,t)=>s+t.ga,0));
  assert.deepEqual(sortedTable(table).map(t=>t.clubId),['a','c','b']);
});
test('table sorting uses goal difference then goals scored without mutating source',()=>{
  const table=createTable(['a','b','c']);table.forEach(t=>{t.pts=10;});
  table[0]!.gf=3;table[0]!.ga=1;table[1]!.gf=5;table[1]!.ga=3;table[2]!.gf=7;table[2]!.ga=3;
  assert.deepEqual(sortedTable(table).map(t=>t.clubId),['c','b','a']);assert.equal(table[0]!.clubId,'a');
});
test('promotion and relegation respect division boundaries',()=>{
  assert.equal(nextDivision(0,1),1);assert.equal(nextDivision(1,2),2);assert.equal(nextDivision(2,1),2);
  assert.equal(nextDivision(2,7),1);assert.equal(nextDivision(1,8),0);assert.equal(nextDivision(0,8),0);
  assert.equal(nextDivision(1,4),1);
});
