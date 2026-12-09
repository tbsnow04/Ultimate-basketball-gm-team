import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game/game';
import { signAcademyCandidate, generateAcademyIntake, academySigningSlots } from '../game/academy';
import { FIRST_NAMES, SURNAMES, surnameKeyForName } from '../game/playerNames';
import { createPlayer } from '../game/players';
import { seededRandom } from '../game/random';
import { recruitAiClub } from '../game/world';
import {
  duplicateSurnamePlayerIds, formatPlayerName, formatPlayerNamesInText, formatPlayerShortName,
} from '../components/game/playerBadges';

function surnamesAreUnique(players:readonly {name:string}[]):boolean {
  const surnames=players.map(player=>surnameKeyForName(player.name));
  return new Set(surnames).size===surnames.length;
}

test('name pools provide more than 150 first names and 300 distinct surnames',()=>{
  assert.ok(FIRST_NAMES.length>=150);
  assert.ok(new Set(FIRST_NAMES).size>=150);
  assert.ok(SURNAMES.length>=300);
  assert.ok(new Set(SURNAMES).size>=300);
});

test('50 generated worlds keep squad and Academy surnames distinct, including AI recruits',()=>{
  for(let seed=1;seed<=50;seed++) {
    const game=createGame(91000+seed);
    for(const club of game.clubs) {
      assert.ok(surnamesAreUnique(club.squad),`seed ${seed}: ${club.name} has duplicate surnames`);
    }

    const aiClub=game.clubs[1+seed%23]!;
    aiClub.squad.pop();
    recruitAiClub(game,aiClub,seededRandom(92000+seed),aiClub.division);
    assert.ok(surnamesAreUnique(aiClub.squad),`seed ${seed}: AI recruitment duplicated a surname`);

    game.academy.level=4;
    game.facilities.push('academy');
    generateAcademyIntake(game,seededRandom(93000+seed));
    const own=game.clubs.find(club=>club.id===game.ownClubId)!;
    assert.ok(surnamesAreUnique([...own.squad,...game.academy.players,...game.academy.candidates]),
      `seed ${seed}: intake duplicated a surname`);
    for(const candidate of [...game.academy.candidates].slice(0,academySigningSlots(game.academy.level))) {
      signAcademyCandidate(game,candidate.id);
    }
    assert.ok(surnamesAreUnique([...own.squad,...game.academy.players,...game.academy.candidates]),
      `seed ${seed}: signing duplicated a surname`);
  }
});

test('legacy duplicate surnames are disambiguated for display without changing saved names',()=>{
  const first=createPlayer(seededRandom(951),1,'MID');
  const second=createPlayer(seededRandom(952),2,'FWD');
  const unique=createPlayer(seededRandom(953),3,'DEF');
  first.name='Jonas Salgado';first.academyGraduate=true;
  second.name='Mateo Salgado';second.academyGraduate=true;
  second.wonderkidGem=true;second.wonderkidDiscovered=true;
  unique.name='Elliot Ashcombe';
  const records=[first,second,unique];
  const savedNames=records.map(player=>player.name);
  const duplicateIds=duplicateSurnamePlayerIds(records);

  assert.deepEqual([...duplicateIds].sort((a,b)=>a-b),[1,2]);
  assert.equal(formatPlayerName(first,duplicateIds),'🎓 J. Salgado');
  assert.equal(formatPlayerName(second,duplicateIds),'🎓 ⭐ M. Salgado');
  assert.equal(formatPlayerShortName(first,duplicateIds),'🎓 J. Salgado');
  assert.equal(formatPlayerShortName(unique,duplicateIds),'Ashcombe');
  assert.equal(formatPlayerNamesInText(`${first.name} scored; ${second.name} assisted.`,records,duplicateIds),
    '🎓 J. Salgado scored; 🎓 ⭐ M. Salgado assisted.');
  assert.deepEqual(records.map(player=>player.name),savedNames);
});
