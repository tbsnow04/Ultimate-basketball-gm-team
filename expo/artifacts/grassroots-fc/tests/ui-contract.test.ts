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

test('live scoreboard derives its score from revealed events rather than the final result',()=>{
  assert.match(playbackSource,/liveScore\(match\.events,match\.homeId,visibleEventCount\)/);
  assert.match(playbackSource,/score\.homeGoals\} – \{score\.awayGoals/);
  assert.doesNotMatch(playbackSource,/<Text style=\{styles\.score\}>\{match\.homeGoals\}/);
});

test('live clock uses one-minute steps and displays half-time and full-time markers',()=>{
  assert.match(playbackSource,/playbackClockStep\(clock,targetMinute\)/);
  assert.match(playbackSource,/HT · 45′/);
  assert.match(playbackSource,/FULL TIME · 90′/);
});

test('full-time summary uses a bounded scroll area and a match timeline',()=>{
  assert.match(playbackSource,/<MatchTimeline match=\{match\}/);
  assert.match(playbackSource,/summaryScroll:\{flex:1,minHeight:0/);
  assert.match(playbackSource,/screen:\{flex:1,minHeight:0/);
  assert.doesNotMatch(playbackSource,/<Text style=\{s\.heading\}>Scorers<\/Text>/);
});
