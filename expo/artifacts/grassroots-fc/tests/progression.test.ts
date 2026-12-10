import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game/game';
import { runWellRunClubTimeline } from '../game/benchmarks';
import { parseSave } from '../game/save';
import {
  advanceProgression, buildFacility, FACILITIES, migrateLegacyDevelopment, PROGRESSION,
  progressionCost, STADIUM_COSTS,
} from '../game/progression';

test('the stadium is a separate 17-step track with repriced costs',()=>{
  assert.equal(PROGRESSION.length,17);
  assert.deepEqual(PROGRESSION.map(item=>item.label),[
    'Original Ground','Grass Banking','Terracing','Covered Stand','Full Roof','Modern Bowl',
    'Big Screen','Premium Pitch','Team Dugouts','Second Tier','Grand Entrance',
    'Perimeter Upgrade','Pitch Advertising','Executive Boxes','Club Monument','Third Tier',"Women's Stadium",
  ]);
  assert.deepEqual([...STADIUM_COSTS],[0,100000,150000,200000,250000,300000,350000,400000,450000,500000,550000,850000,1000000,1200000,1400000,1650000,1900000]);
  assert.deepEqual(PROGRESSION.map((_,index)=>progressionCost(index)),[...STADIUM_COSTS]);
  assert.equal(FACILITIES.length,7);
});

test('facilities can be bought in any order without advancing stadium progress',()=>{
  const game=createGame(72501);game.cash=500000;
  for(const facility of [...FACILITIES].reverse())buildFacility(game,facility.id);
  assert.deepEqual(game.facilities,[...FACILITIES].reverse().map(item=>item.id));
  assert.equal(game.progressIndex,0);
  assert.equal(game.academy.level,1);
  assert.equal(game.cash,500000-FACILITIES.reduce((sum,item)=>sum+(item.cost??0),0));
});

test('debt and insufficient cash block facilities and stadium upgrades',()=>{
  const game=createGame(72502);game.cash=-1;
  assert.throws(()=>buildFacility(game,'trainingPitch'),/frozen development spending/);
  assert.throws(()=>advanceProgression(game),/frozen development spending/);
  game.cash=19999;
  assert.throws(()=>buildFacility(game,'trainingPitch'),/Not enough cash/);
  game.cash=20000;
  assert.equal(buildFacility(game,'trainingPitch'),20000);
  assert.throws(()=>buildFacility(game,'trainingPitch'),/already been built/);
});

test('version-3 saves retain stadium progress and every facility already built',()=>{
  const game=createGame(72503),legacy=JSON.parse(JSON.stringify(game));
  legacy.version=3;
  legacy.aiTransfers=legacy.aiTransfers.filter((item:{reason:string})=>item.reason!=='market');
  legacy.progressIndex=23;
  delete legacy.facilities;
  delete legacy.academy;
  const migrated=parseSave(JSON.stringify(legacy));
  assert.equal(migrated.version,5);
  assert.equal(migrated.progressIndex,16);
  assert.deepEqual(migrated.facilities,FACILITIES.map(item=>item.id));
  assert.equal(migrated.academy.level,1);

  const partial=migrateLegacyDevelopment(10);
  assert.equal(partial.progressIndex,7);
  assert.deepEqual(partial.facilities,['trainingPitch','medical','academy']);
});

test('three seeded budget scenarios reach stadium milestones with contract renewals',()=>{
  const report=runWellRunClubTimeline([20261241,20261242,20261243],20);
  const milestones=report.rows.map(row=>({
    seed:row.seed,grandEntranceSeason:row.grandEntranceSeason,womensStadiumSeason:row.womensStadiumSeason,
  }));
  console.info('STADIUM_TIMELINE_MILESTONES',JSON.stringify(milestones));
  assert.ok(milestones.every(row=>row.grandEntranceSeason!==null&&row.grandEntranceSeason>=5&&row.grandEntranceSeason<=8),JSON.stringify(milestones));
  assert.ok(milestones.every(row=>row.womensStadiumSeason!==null&&row.womensStadiumSeason>=13&&row.womensStadiumSeason<=16),JSON.stringify(milestones));
});
