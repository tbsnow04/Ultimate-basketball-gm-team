import test from 'node:test';
import assert from 'node:assert/strict';
import { runPotentialRangeValidation } from '../game/benchmarks';
import { createGame } from '../game/game';
import { createPlayer } from '../game/players';
import { generateAcademyIntake, createAcademyState, scoutAcademyCandidate } from '../game/academy';
import { applyWonderkidPotentialBonus } from '../game/players';
import { parseSave } from '../game/save';
import { seededRandom } from '../game/random';
import type { AcademyCandidate } from '../game/types';
import {
  formatPlayerName, playerBadgeExplanations, playerBadgePrefix,
  formatPlayerNamesInText, wonderkidScoutNote,
} from '../components/game/playerBadges';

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

test('5,000 academy candidates produce about 5% capped gems whose true potential stays in range',()=>{
  const game=createGame(20261250),rng=seededRandom(20261251);
  const candidates:{level:number;candidate:AcademyCandidate}[]=[];
  game.facilities=['academy','scouting'];
  for(const level of [1,2,3,4]) {
    const levelCandidates:AcademyCandidate[]=[];
    while(levelCandidates.length<1250) {
      game.academy=createAcademyState(level);
      generateAcademyIntake(game,rng);
      levelCandidates.push(...game.academy.candidates);
    }
    candidates.push(...levelCandidates.slice(0,1250).map(candidate=>({level,candidate})));
  }
  const sample=candidates.map(item=>item.candidate),gems=sample.filter(candidate=>candidate.wonderkidGem);
  const rate=gems.length/sample.length;
  const perLevel=[1,2,3,4].map(level=>{
    const group=candidates.filter(item=>item.level===level).map(item=>item.candidate);
    return {level,candidates:group.length,gems:group.filter(candidate=>candidate.wonderkidGem).length};
  });
  const report={candidates:sample.length,gems:gems.length,rate:+rate.toFixed(4),
    perLevel,
    minimumGemPotential:Math.min(...gems.map(candidate=>candidate.potential)),
    maximumGemPotential:Math.max(...gems.map(candidate=>candidate.potential))};
  console.info('WONDERKID_GEM_RATE_5000',JSON.stringify(report));
  assert.ok(rate>=.04&&rate<=.06,JSON.stringify(report));
  assert.ok(perLevel.every(item=>item.gems/item.candidates>=.03&&item.gems/item.candidates<=.07),JSON.stringify(report));
  assert.ok(gems.every(candidate=>candidate.potential<=90),JSON.stringify(report));
  assert.ok(sample.every(candidate=>candidate.potential>=candidate.potentialRange.min&&
    candidate.potential<=candidate.potentialRange.max&&candidate.potentialRange.min>=1&&candidate.potentialRange.max<=99),
  JSON.stringify(report));
  assert.ok(sample.every(candidate=>candidate.wonderkidDiscovered===false));
  assert.equal(applyWonderkidPotentialBonus(60,true),70);
  assert.equal(applyWonderkidPotentialBonus(85,true),90);
  assert.equal(applyWonderkidPotentialBonus(85,false),85);
  const dualBadge={academyGraduate:true,wonderkidGem:true,wonderkidDiscovered:true};
  assert.equal(playerBadgePrefix(dualBadge),'🎓 ⭐ ');
  assert.equal(playerBadgeExplanations(dualBadge).length,2);
  const marked=createPlayer(seededRandom(20261254),900001,'FWD');
  marked.academyGraduate=true;marked.wonderkidGem=true;marked.wonderkidDiscovered=true;
  assert.equal(formatPlayerNamesInText(`Goal for club: ${marked.name}.`,[marked]),
    `Goal for club: 🎓 ⭐ ${marked.name}.`);
});

test('only a paid scout discovers a gem and shows its note and star',()=>{
  const game=createGame(20261252);game.cash=1_000_000;game.facilities=['academy','scouting'];
  game.academy=createAcademyState(4);
  const rng=seededRandom(20261253);
  let gem=undefined;
  while(!gem) {
    generateAcademyIntake(game,rng);
    gem=game.academy.candidates.find(candidate=>candidate.wonderkidGem);
  }
  const normal=game.academy.candidates.find(candidate=>!candidate.wonderkidGem)!;
  assert.equal(gem.wonderkidDiscovered,false);
  assert.equal(playerBadgePrefix(gem),'');
  assert.equal(wonderkidScoutNote(gem),null);
  assert.equal(normal.wonderkidDiscovered,false);
  const undiscoveredReload=parseSave(JSON.stringify(game));
  const savedGem=undiscoveredReload.academy.candidates.find(candidate=>candidate.id===gem.id)!;
  assert.equal(savedGem.wonderkidGem,true);
  assert.equal(savedGem.wonderkidDiscovered,false);
  scoutAcademyCandidate(game,normal.id);
  assert.equal(normal.wonderkidDiscovered,false);
  assert.equal(playerBadgePrefix(normal),'');
  assert.equal(wonderkidScoutNote(normal),null);
  scoutAcademyCandidate(game,gem.id);
  assert.equal(gem.wonderkidDiscovered,true);
  assert.equal(playerBadgePrefix(gem),'⭐ ');
  assert.equal(formatPlayerName(gem),`⭐ ${gem.name}`);
  assert.equal(wonderkidScoutNote(gem),'⭐ Our scout thinks he could be something special.');
  const restored=parseSave(JSON.stringify(game));
  const restoredGem=restored.academy.candidates.find(candidate=>candidate.id===gem!.id)!;
  assert.equal(restoredGem.wonderkidGem,true);
  assert.equal(restoredGem.wonderkidDiscovered,true);
  const corrupted=JSON.parse(JSON.stringify(game));
  corrupted.academy.candidates.find((candidate:{id:number})=>candidate.id===normal.id).wonderkidDiscovered=true;
  assert.throws(()=>parseSave(JSON.stringify(corrupted)),/invalid club or player records/);
});
