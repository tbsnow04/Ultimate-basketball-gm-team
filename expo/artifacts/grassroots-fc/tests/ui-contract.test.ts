import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tacticsSource=readFileSync(new URL('../components/game/SquadPanels.tsx',import.meta.url),'utf8');
const playbackSource=readFileSync(new URL('../components/game/MatchPlayback.tsx',import.meta.url),'utf8');

test('tactics screen shows only the measured best-fit suggestion',()=>{
  assert.equal((tacticsSource.match(/Best fit for this squad:/g)??[]).length,1);
  assert.doesNotMatch(tacticsSource,/recommendTactics|Recommendation:/);
});

test('live playback keeps a scrollable log of revealed events',()=>{
  assert.match(playbackSource,/<ScrollView style=\{styles\.liveEventScroll\}/);
  assert.match(playbackSource,/Match events · \{visibleEvents\.length\}/);
});
