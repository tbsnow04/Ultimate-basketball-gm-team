import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tacticsSource=readFileSync(new URL('../components/game/SquadPanels.tsx',import.meta.url),'utf8');
const playbackSource=readFileSync(new URL('../components/game/MatchPlayback.tsx',import.meta.url),'utf8');
const timelineSource=readFileSync(new URL('../components/game/MatchPlaybackTimeline.tsx',import.meta.url),'utf8');
const halftimeSource=readFileSync(new URL('../components/game/HalfTimePanel.tsx',import.meta.url),'utf8');
const screenSource=readFileSync(new URL('../app/(tabs)/index.tsx',import.meta.url),'utf8');
const lineupSource=readFileSync(new URL('../components/game/LineupScreen.tsx',import.meta.url),'utf8');
const lineupControlsSource=readFileSync(new URL('../components/game/LineupControls.tsx',import.meta.url),'utf8');
const pitchSource=readFileSync(new URL('../components/game/PitchBoard.tsx',import.meta.url),'utf8');
const colorsSource=readFileSync(new URL('../constants/colors.ts',import.meta.url),'utf8');
const clubSource=readFileSync(new URL('../components/game/ClubPanels.tsx',import.meta.url),'utf8');
const academySource=readFileSync(new URL('../components/game/AcademyPanel.tsx',import.meta.url),'utf8');
const playerBadgesSource=readFileSync(new URL('../components/game/playerBadges.ts',import.meta.url),'utf8');

test('lineup opens full-screen with opponent, formation, fit, and auto-pick controls',()=>{
  assert.match(screenSource,/section==='Tactics'/);
  assert.match(screenSource,/<LineupScreen onBack=/);
  assert.match(lineupSource,/<Text style=\{styles\.title\}>Lineup<\/Text>/);
  assert.match(lineupSource,/Next: \{opponent\?\.name/);
  assert.match(lineupControlsSource,/fitLabel/);
  assert.match(lineupControlsSource,/Auto-pick/);
  assert.doesNotMatch(lineupSource,/Best fit for this squad:/);
});

test('live playback keeps a scrollable log of revealed events',()=>{
  assert.match(playbackSource,/<ScrollView style=\{styles\.liveEventScroll\}/);
  assert.match(playbackSource,/Match events · \{visibleEvents\.length\}/);
  assert.match(playbackSource,/newestPlaybackEvents\(visibleEvents\)\.map/);
});

test('live scoreboard derives its score from revealed events rather than the final result',()=>{
  assert.match(playbackSource,/liveScore\(playbackMatch\.events,playbackMatch\.homeId,visibleEventCount\)/);
  assert.match(playbackSource,/score\.homeGoals\} – \{score\.awayGoals/);
  assert.doesNotMatch(playbackSource,/<Text style=\{styles\.score\}>\{playbackMatch\.homeGoals\}/);
});

test('live clock uses one-minute steps and displays half-time and full-time markers',()=>{
  assert.match(playbackSource,/playbackClockStep\(clock,targetMinute\)/);
  assert.match(playbackSource,/HT · 45′/);
  assert.match(playbackSource,/FULL TIME · 90′/);
});

test('full-time summary uses a bounded scroll area and a match timeline',()=>{
  assert.match(playbackSource,/<TimelineView match=\{playbackMatch\}/);
  assert.match(playbackSource,/summaryScroll:\{flex:1,minHeight:0/);
  assert.match(playbackSource,/screen:\{flex:1,minHeight:0/);
  assert.doesNotMatch(playbackSource,/<Text style=\{s\.heading\}>Scorers<\/Text>/);
});

test('yellow and red cards use distinct semantic accents',()=>{
  assert.match(colorsSource,/yellow:/);
  assert.match(playbackSource,/event\.type==='yellow'\?styles\.yellowCard:event\.type==='red'\?styles\.card/);
  assert.match(playbackSource,/yellowCard:\{borderColor:c\.yellow/);
  assert.match(playbackSource,/card:\{borderColor:c\.warning/);
});

test('the page header, tabs, content, and footer share the vertical screen scroll',()=>{
  assert.match(screenSource,/<ScrollView key=\{section\} testID="whole-screen-scroll"/);
  assert.match(screenSource,/styles\.header/);
  assert.match(screenSource,/styles\.navigation/);
  assert.match(screenSource,/styles\.content/);
  assert.match(screenSource,/styles\.footer/);
  assert.match(screenSource,/screenScrollContent:\{flexGrow:1\}/);
});

test('half-time opens with the first-half summary and exactly two decisions',()=>{
  assert.match(halftimeSource,/HALF-TIME ·/);
  assert.match(halftimeSource,/<MatchTimeline match=\{match\} homePlayers=\{home\.squad\} awayPlayers=\{away\.squad\} halfTimeOnly\/>/);
  assert.match(halftimeSource,/<MatchStatistics match=\{match\} homeName=\{home\.name\} awayName=\{away\.name\}\/>/);
  assert.match(halftimeSource,/title="Tactics & subs" secondary id="halftime-tactics" onPress=\{\(\)=>setShowTactics\(true\)\}/);
  assert.match(halftimeSource,/title="Continue" id="halftime-continue"\s+onPress=\{\(\)=>onContinue\(\{formation:club\.formation,style:club\.style,substitutions:\[\]\}\)\}/);
  assert.doesNotMatch(halftimeSource,/Skip to full time/);
});

test('tactics and substitutions remain available as the alternate half-time path',()=>{
  assert.match(halftimeSource,/<LineupControls prefix="halftime"/);
  assert.match(halftimeSource,/currentTacticalFitLabel/);
  assert.match(halftimeSource,/SUBSTITUTIONS/);
  assert.match(halftimeSource,/engine\.substitutionsUsed\[side\]\+changes\.length\}\/\{MAX_MATCH_SUBSTITUTIONS\} used/);
  assert.match(halftimeSource,/Injury replacements count/);
  assert.match(halftimeSource,/title="Continue" id="halftime-continue-with-changes" onPress=\{\(\)=>onContinue\(choices\)\}/);
  assert.match(halftimeSource,/halftime-back-to-summary/);
});

test('injury notices appear after a match and availability links open Squad details',()=>{
  assert.match(playbackSource,/post-match-injury-notices/);
  assert.match(playbackSource,/event\.type==='injury'&&event\.clubId===game\.ownClubId/);
  assert.match(playbackSource,/<MatchStatistics match=\{playbackMatch\}/);
  assert.match(clubSource,/club-injuries-link/);
  assert.match(clubSource,/onPress=\{onOpenInjuries\}/);
  assert.match(screenSource,/setSquadView\('injuries'\);setSection\('Squad'\)/);
  assert.match(screenSource,/view=\{squadView\} onViewChange=\{setSquadView\}/);
  assert.match(tacticsSource,/Injuries & suspensions/);
  assert.match(tacticsSource,/compact-injury-player-\$\{player\.id\}/);
  assert.match(tacticsSource,/player\.injury/);
  assert.match(tacticsSource,/player\.ban/);
  assert.match(tacticsSource,/remaining/);
});

test('a pending match resumes from the saved half-time state',()=>{
  assert.match(screenSource,/pendingRound\?\.stage==='halftime'/);
  assert.match(screenSource,/showPlayback\|\|pendingRound/);
  assert.match(screenSource,/onContinueHalfTime=\{\(choices:HalfTimeChoices\)=>\{\s*setShowPlayback\(true\);/);
  assert.match(playbackSource,/pendingRound\?'Skip to half-time':'Skip to full time'/);
});

test('full-time reports use plain timeline names and the shared aligned statistics layout',()=>{
  assert.match(playbackSource,/<MatchStatistics match=\{playbackMatch\}/);
  assert.match(timelineSource,/export function MatchStatistics/);
  assert.match(timelineSource,/buildMatchStatistics\(match\)/);
  assert.match(timelineSource,/styles\.statsHome/);
  assert.match(timelineSource,/styles\.statsLabel/);
  assert.match(timelineSource,/styles\.statsAway/);
  assert.match(timelineSource,/event:\{gap:colors\.space\[1\],minHeight:36,justifyContent:'center'\}/);
});

test('match ratings use event-derived emoji markers without redundant stat labels',()=>{
  assert.match(playbackSource,/playerEventMarkers\(match,clubId,stat\.playerId\)/);
  assert.match(playbackSource,/player\?formatPlayerName\(player,duplicateIds\)/);
  assert.match(playbackSource,/playerBadgePrefix\(\{/);
  assert.match(playbackSource,/label=\{`\$\{name\}\$\{markers\.length/);
  assert.doesNotMatch(playbackSource,/· \$\{stat\.goals\}G/);
});

test('Academy gem note, player badges and badge explanations use the persisted flags',()=>{
  assert.match(playerBadgesSource,/player\.academyGraduate/);
  assert.match(playerBadgesSource,/player\.wonderkidGem&&player\.wonderkidDiscovered/);
  assert.match(playerBadgesSource,/Academy graduate — promoted from your Youth Academy/);
  assert.match(academySource,/wonderkidScoutNote\(candidate\)/);
  assert.match(academySource,/formatPlayerName\(candidate,duplicateIds\)/);
  assert.match(tacticsSource,/formatPlayerName\(selected,duplicateIds\)/);
  assert.match(tacticsSource,/playerBadgeExplanations\(selected\)/);
  assert.match(pitchSource,/formatPlayerShortName\(selectedPlayer,duplicateIds\)/);
  assert.match(halftimeSource,/<PitchBoard formation=\{formation\}/);
  assert.match(playbackSource,/playerBadgePrefix\(/);
  assert.match(playbackSource,/formatPlayerNamesInText\(buildupLines/);
  assert.match(playbackSource,/formatPlayerNamesInText\(event\.text/);
  assert.match(playbackSource,/markers\.join\(' '\)/);
  assert.match(playerBadgesSource,/⭐ Our scout thinks he could be something special\./);
});

test('Club screen shows live board-objective progress and season-end rewards',()=>{
  assert.match(clubSource,/Panel title="Board objectives"/);
  assert.match(clubSource,/Current league position/);
  assert.match(clubSource,/game\.objectives\.side\.progress/);
  assert.match(clubSource,/objectiveReview\.mainCashReward/);
  assert.match(clubSource,/objectiveReview\.sideCashReward/);
});

test('Academy screen exposes candidate decisions, development, promotion and loans',()=>{
  assert.match(screenSource,/section==='Academy'&&<AcademyPanel\/>/);
  assert.match(academySource,/receive the first candidates immediately/);
  assert.match(academySource,/Panel title="Candidates"/);
  assert.match(academySource,/academy-sign-\$\{candidate\.id\}/);
  assert.match(academySource,/academy-scout-\$\{candidate\.id\}/);
  assert.match(academySource,/Panel title="Academy players"/);
  assert.match(academySource,/academy-promote-\$\{player\.id\}/);
  assert.match(academySource,/Panel title="On loan and offers"/);
  assert.match(academySource,/Recent ratings/);
  assert.match(academySource,/loanDestinationName/);
  assert.match(academySource,/non-league/);
});

test('Club screen warns about intake deadlines and the age-19 academy rule',()=>{
  assert.match(clubSource,/Youth Academy notice/);
  assert.match(clubSource,/released when the first match is played/);
  assert.match(clubSource,/Season start is blocked until/);
});

test('Ground screen shows only current and next stadium steps with independent facilities',()=>{
  assert.match(clubSource,/Panel title="Snowfield Park"/);
  assert.match(clubSource,/Current stadium step/);
  assert.match(clubSource,/progressionCost\(game\.progressIndex\+1\)/);
  assert.doesNotMatch(clubSource,/17-step stadium path/);
  assert.match(clubSource,/Panel title="Facilities"/);
  assert.match(clubSource,/FACILITIES\.map/);
  assert.match(clubSource,/facility-build-\$\{facility\.id\}/);
  assert.match(clubSource,/Build next stadium step/);
});
