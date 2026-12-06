import test from 'node:test';
import assert from 'node:assert/strict';
import { agePlayer, createPlayer, overallRating, retirementProbability } from '../game/players';
import { seededRandom } from '../game/random';

test('young players age once, develop towards potential and keep attribute/overall consistency',()=>{
  const p=createPlayer(seededRandom(3),1,'FWD',true);p.age=19;p.potential=90;
  const before=p.overall,originalAge=p.age;
  assert.equal(agePlayer(p,()=>.5),false);
  assert.equal(p.age,originalAge+1);assert.ok(p.overall>before);assert.ok(p.overall<=p.potential);
  assert.equal(p.overall,overallRating(p));
});
test('growth respects potential; players peak at 27–30 and decline afterwards',()=>{
  const p=createPlayer(seededRandom(3),1,'MID');p.age=20;p.potential=p.overall;
  const before=p.overall;agePlayer(p,()=>.5);assert.equal(p.overall,before);
  for(const age of [26,27,28,29]) {p.age=age;const o=p.overall;agePlayer(p,()=>.5);assert.equal(p.overall,o);}
  p.age=30;agePlayer(p,()=>.5);assert.ok(p.overall<before);assert.equal(p.overall,overallRating(p));
});
test('retirement begins at 35 and probability rises with age',()=>{
  assert.equal(retirementProbability(34),0);
  assert.ok(retirementProbability(35)>0);
  assert.ok(retirementProbability(39)>retirementProbability(35));
  assert.equal(retirementProbability(43),1);
  const p=createPlayer(seededRandom(4),1,'GK');p.age=34;
  assert.equal(agePlayer(p,()=>.01),true);assert.equal(p.age,35);
});
test('training improves annual youth development',()=>{
  const p=createPlayer(seededRandom(4),1,'MID',true);p.age=18;p.potential=99;
  const trained={...p};
  agePlayer(p,()=>.5,0);agePlayer(trained,()=>.5,2);
  assert.ok(trained.overall>p.overall);
});
