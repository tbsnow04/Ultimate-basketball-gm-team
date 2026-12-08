import test from 'node:test';
import assert from 'node:assert/strict';
import { runPotentialRangeValidation } from '../game/benchmarks';
import { createGame } from '../game/game';
import { generateAcademyIntake, createAcademyState, scoutAcademyCandidate } from '../game/academy';
import { parseSave } from '../game/save';
import { seededRandom } from '../game/random';

test('5,000 generated prospects have random, accurate potential ranges and safe narrowing',()=>{
  const report=runPotentialRangeValidation(5000,20261240);
  console.info('POTENTIAL_RANGE_5000',JSON.stringify(report));
  assert.equal(report.truePotentialContained,5000);
  assert.ok(Math.abs(report.meanTrueMinusMidpoint)<0.6,JSON.stringify(report));
  assert.ok(report.standardDeviation>4,JSON.stringify(report));
  assert.equal(report.scoutingNarrowingContained,5000);
  assert.equal(report.ageNarrowingContained,5000);
});

test('candidate ranges persist across scouting and save/load without moving',()=>{
  const game=createGame(72504);game.cash=100000;game.facilities=['academy'];
  game.academy=createAcademyState(1);
  generateAcademyIntake(game,seededRandom(72505));
  const candidate=game.academy.candidates[0]!;
  const old={...candidate.potentialRange};
  scoutAcademyCandidate(game,candidate.id);
  const scouted={...candidate.potentialRange};
  assert.ok(scouted.min>=old.min&&scouted.max<=old.max);
  assert.ok(candidate.potential>=scouted.min&&candidate.potential<=scouted.max);
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(restored.academy.candidates[0]!.potentialRange,scouted);
  const stable=parseSave(JSON.stringify(restored));
  assert.deepEqual(stable.academy.candidates[0]!.potentialRange,scouted);
});
