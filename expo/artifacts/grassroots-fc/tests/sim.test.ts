import test from 'node:test';
import assert from 'node:assert/strict';
import { beginRoundToHalfTime, createGame, finishHalfTimeRound, markHalfTimeReached, ownClub, playRound } from '../game/game';
import { seededRandom } from '../game/random';
import { autoLineup, available, FORMATIONS } from '../game/lineup';
import {
  applyHalftimeSubstitutions, bestAvailableInjuryReplacement, createMatchEngineState,
  getPartialMatchResult, simulateFirstHalf, simulateMatch, simulateSecondHalf,
} from '../game/sim';
import { MAX_MATCH_SUBSTITUTIONS } from '../game/constants';
import { CHANCE_BUILD_UP_TEMPLATES, chanceBuildUpLines } from '../game/commentary';
import {
  buildMatchStatistics, buildMatchTimeline, getLastPlaybackSpeed, getPlaybackSummary, liveScore, newestPlaybackEvents,
  playbackClockStep, playbackDurationMs, playbackSchedule, playerEventMarkers, rememberPlaybackSpeed,
  skipPlaybackToFullTime, skipPlaybackToHalfTime,
} from '../game/playback';
import { parseSave } from '../game/save';
import { benchmarkTeams } from '../game/benchmarks';
import type { MatchEvent } from '../game/types';

test('simulation is deterministic, produces valid statistics and does not mutate clubs',()=>{
  const game=createGame(),a=game.clubs[0]!,b=game.clubs[1]!,before=JSON.stringify(game);
  const first=simulateMatch(a,b,seededRandom(42)),second=simulateMatch(a,b,seededRandom(42));
  assert.deepEqual(first,second);assert.equal(JSON.stringify(game),before);
  assert.ok(first.homeShots>=first.homeSOT&&first.homeSOT>=first.homeGoals);
  assert.ok(first.awayShots>=first.awaySOT&&first.awaySOT>=first.awayGoals);
  assert.equal(first.events.filter(e=>e.type==='goal'&&e.clubId===a.id).length,first.homeGoals);
  assert.ok(first.events.every((event,i)=>!i||event.minute>=first.events[i-1]!.minute));
});

test('20,000 evenly matched games meet scoring and home/draw/away targets',()=>{
  const [home,away]=benchmarkTeams();
  const rng=seededRandom(9182),n=20000;
  let goals=0,homeWins=0,draws=0,awayWins=0;
  for(let i=0;i<n;i++) {
    const r=simulateMatch(home,away,rng);
    goals+=r.homeGoals+r.awayGoals;
    if(r.homeGoals>r.awayGoals) homeWins++; else if(r.homeGoals<r.awayGoals) awayWins++; else draws++;
  }
  const metrics={games:n,goalsPerMatch:goals/n,homePct:homeWins/n*100,drawPct:draws/n*100,awayPct:awayWins/n*100};
  console.info('EQUAL_TEAM_CALIBRATION',JSON.stringify(metrics));
  assert.ok(metrics.goalsPerMatch>=2.5&&metrics.goalsPerMatch<=3);
  assert.ok(Math.abs(metrics.homePct-45)<2);
  assert.ok(Math.abs(metrics.drawPct-25)<2);
  assert.ok(Math.abs(metrics.awayPct-30)<2);
});

test('injured and suspended players never appear, including as substitutes',()=>{
  const game=createGame(),home=ownClub(game),banned=home.squad[0]!,injured=home.squad[2]!;
  banned.ban=1;injured.injury=3;
  const r=simulateMatch(home,game.clubs[1]!,seededRandom(1));
  assert.ok(!r.homePlayers.some(p=>p.playerId===banned.id||p.playerId===injured.id));
  assert.ok(!r.events.some(e=>e.playerId===banned.id||e.playerId===injured.id));
});

test('one round plays twelve fixtures with real squads and processes availability',()=>{
  const game=createGame();ownClub(game).squad[0]!.ban=1;ownClub(game).squad[1]!.injury=2;
  playRound(game);
  assert.equal(game.lastRound.length,12);assert.equal(game.totals.games,12);
  assert.ok(game.leagues.every(l=>l.table.every(t=>t.p===1)));
  assert.equal(ownClub(game).squad[0]!.ban,0);
  assert.equal(ownClub(game).squad[1]!.injury,1);
  for(const r of game.lastRound) {
    const ids=game.clubs.find(c=>c.id===r.awayId)!.squad.map(p=>p.id);
    assert.ok(r.awayPlayers.every(p=>ids.includes(p.playerId)));
  }
});

test('half-time saves and reloads one pending match, then applies choices once',()=>{
  const game=createGame(61230);
  const original=ownClub(game);
  original.formation='5-3-2';original.style='High press';original.lineup=autoLineup(original);
  const preMatch={formation:original.formation,style:original.style,lineup:[...original.lineup]};
  beginRoundToHalfTime(game);
  const pending=game.pendingRound!;
  const home=game.clubs.find(club=>club.id===pending.match.homeId)!;
  const away=game.clubs.find(club=>club.id===pending.match.awayId)!;
  const partial=getPartialMatchResult(home,away,pending.match);
  assert.equal(pending.match.nextMinute,46);
  assert.equal(pending.match.possessions.home+pending.match.possessions.away,270);
  assert.equal(game.round,0);
  assert.ok(game.leagues.every(league=>league.totals.games===0&&league.table.every(row=>row.p===0)));
  markHalfTimeReached(game);
  const halftimeRng=game.rng;
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(restored.pendingRound,game.pendingRound);
  assert.equal(restored.pendingRound!.stage,'halftime');
  assert.deepEqual(restored.pendingRound!.originalChoices,{clubId:restored.ownClubId,...preMatch});
  assert.equal(restored.rng,halftimeRng);

  const club=ownClub(restored),side=club.id===restored.pendingRound!.match.homeId?'home':'away';
  const active=restored.pendingRound!.match.activePlayerIds[side];
  const outgoing=club.lineup.find(id=>id!==null&&active.includes(id))??active[0]!;
  const incoming=club.squad.find(player=>available(player)&&!restored.pendingRound!.match.usedPlayerIds[side].includes(player.id))!;
  const unavailableAtFullTime=club.squad.find(player=>preMatch.lineup.includes(player.id)&&player.id!==outgoing)!;
  unavailableAtFullTime.injury=5;
  const redCarded=club.squad.find(player=>preMatch.lineup.includes(player.id)&&player.id!==outgoing&&
    player.id!==unavailableAtFullTime.id&&active.includes(player.id));
  if(redCarded) {
    restored.pendingRound!.match.activePlayerIds[side]=active.filter(id=>id!==redCarded.id);
    const stats=restored.pendingRound!.match.playerStats[side].find(item=>item.playerId===redCarded.id)!;
    stats.red=true;
    restored.pendingRound!.match.events.push({minute:45,type:'red',clubId:club.id,playerId:redCarded.id,
      playerName:redCarded.name,text:`${redCarded.name}: sent off.`});
  }
  const halftimeChoices={formation:'4-3-3' as const,style:'Counter-attack' as const,substitutions:[{outId:outgoing,inId:incoming.id}]};
  finishHalfTimeRound(restored,halftimeChoices);

  assert.equal(restored.pendingRound,undefined);
  assert.equal(restored.round,1);
  assert.equal(restored.totals.games,12);
  assert.equal(restored.lastRound.length,12);
  assert.ok(restored.leagues.every(league=>league.totals.games===4&&league.table.every(row=>row.p===1)));
  assert.equal(club.formation,preMatch.formation);
  assert.equal(club.style,preMatch.style);
  assert.equal(club.lineup.length,11);
  assert.ok(!club.lineup.includes(unavailableAtFullTime.id),'Unavailable pre-match player should be removed from the restored lineup.');
  if(redCarded) {
    assert.equal(redCarded.ban,1);
    assert.ok(!club.lineup.includes(redCarded.id),'Sent-off player should be removed from the restored lineup.');
  }
  assert.ok(club.lineup.every(id=>id===null||available(club.squad.find(player=>player.id===id)!)));
  assert.ok(club.lineup.every((id,index)=>id===null||club.squad.find(player=>player.id===id)!.position===FORMATIONS[preMatch.formation][index]));
  assert.ok(restored.lastMatch!.events.some(event=>event.type==='sub'&&event.minute===46&&event.replacedPlayerId===outgoing&&event.playerId===incoming.id));
  assert.deepEqual(restored.lastMatch!.events.slice(0,partial.events.length),partial.events);
  assert.notEqual(restored.rng,halftimeRng);
  assert.throws(()=>finishHalfTimeRound(restored),/no match waiting/i);
  assert.equal(parseSave(JSON.stringify(restored)).totals.games,12);
});

test('half-time Continue completes the second half without making tactical changes',()=>{
  const game=createGame(61232),club=ownClub(game);
  club.formation='5-3-2';club.style='High press';club.lineup=autoLineup(club);
  const original={formation:club.formation,style:club.style,lineup:[...club.lineup]};
  beginRoundToHalfTime(game);
  markHalfTimeReached(game);
  finishHalfTimeRound(game,{formation:club.formation,style:club.style,substitutions:[]});
  assert.equal(game.pendingRound,undefined);
  assert.equal(game.round,1);
  assert.ok(game.lastMatch);
  assert.equal(club.formation,original.formation);
  assert.equal(club.style,original.style);
  assert.ok(club.lineup.every(id=>id===null||available(club.squad.find(player=>player.id===id)!)));
});

test('pending saves accept the five-substitution match limit',()=>{
  const game=createGame(61234);
  beginRoundToHalfTime(game);
  const pending=game.pendingRound!;
  const side=game.ownClubId===pending.match.homeId?'home':'away';
  pending.match.substitutionsUsed[side]=MAX_MATCH_SUBSTITUTIONS;
  const restored=parseSave(JSON.stringify(game));
  assert.equal(restored.pendingRound?.match.substitutionsUsed[side],MAX_MATCH_SUBSTITUTIONS);
});

test('a team can make five half-time substitutions but cannot make a sixth',()=>{
  const game=createGame(61235),club=ownClub(game),opponent=game.clubs.find(item=>item.id!==club.id)!;
  const state=createMatchEngineState(club,opponent);
  state.nextMinute=46;
  const side=club.id===state.homeId?'home':'away';
  const used=new Set(state.usedPlayerIds[side]),changes:{outId:number;inId:number}[]=[];
  for(const outId of state.activePlayerIds[side]) {
    const outgoing=club.squad.find(player=>player.id===outId)!;
    const incoming=club.squad.find(player=>available(player)&&!used.has(player.id)&&player.position===outgoing.position);
    if(incoming) {
      changes.push({outId,inId:incoming.id});
      used.add(incoming.id);
    }
    if(changes.length===MAX_MATCH_SUBSTITUTIONS)break;
  }
  assert.equal(changes.length,MAX_MATCH_SUBSTITUTIONS,'The squad has five valid same-position replacements.');
  applyHalftimeSubstitutions(club,state,changes);
  assert.equal(state.substitutionsUsed[side],MAX_MATCH_SUBSTITUTIONS);
  const outgoing=state.activePlayerIds[side][0]!;
  const incoming=club.squad.find(player=>available(player)&&!state.usedPlayerIds[side].includes(player.id));
  assert.ok(incoming,'A healthy unused bench player remains for the sixth-change check.');
  assert.throws(
    ()=>applyHalftimeSubstitutions(club,state,[{outId:outgoing,inId:incoming.id}]),
    /at most 5 substitutions/,
  );
});

test('injury replacements prefer the injured position, then the closest available role',()=>{
  const game=createGame(61236),club=ownClub(game);
  const injured=club.squad.find(player=>player.position==='FWD')!;
  const samePosition=club.squad.find(player=>player.position==='FWD'&&player.id!==injured.id)!;
  const midfielder=club.squad.find(player=>player.position==='MID')!;
  const defenders=club.squad.find(player=>player.position==='DEF')!;
  const candidates={...club,squad:[injured,{...samePosition,overall:40},{...midfielder,overall:60},{...defenders,overall:99}]};
  const used:number[]=[];

  assert.equal(bestAvailableInjuryReplacement(candidates,injured,used)?.id,samePosition.id,
    'An available same-position substitute wins even when another position has a higher OVR.');
  const withoutForwards={...candidates,squad:candidates.squad.map(player=>
    player.position==='FWD'?{...player,injury:1}:player,
  )};
  assert.equal(bestAvailableInjuryReplacement(withoutForwards,injured,used)?.id,midfielder.id,
    'A midfielder is preferred as emergency cover for a forward over a higher-rated defender.');
  assert.equal(bestAvailableInjuryReplacement(withoutForwards,injured,
    withoutForwards.squad.map(player=>player.id)),undefined,'A team has no replacement when no unused player is available.');
});

test('first-half dismissals and injuries remove players from the remaining match',()=>{
  const game=createGame(61231),home=game.clubs[0]!,away=game.clubs[1]!;
  let verified=false;
  for(let seed=1;seed<=200&&!verified;seed++) {
    const rng=seededRandom(seed),state=simulateFirstHalf(home,away,rng);
    const removal=state.events.find(event=>event.type==='red'||event.type==='injury');
    if(!removal)continue;
    const side=removal.clubId===home.id?'home':'away';
    assert.ok(!state.activePlayerIds[side].includes(removal.playerId));
    const removalIndex=state.events.indexOf(removal);
    const result=simulateSecondHalf(home,away,rng,state);
    assert.ok(!state.activePlayerIds[side].includes(removal.playerId));
    assert.ok(!result.events.slice(removalIndex+1).some(event=>event.clubId===removal.clubId&&event.playerId===removal.playerId));
    for(const club of [home,away]) {
      const substitutions=result.events.filter(event=>event.type==='sub'&&event.clubId===club.id);
       assert.ok(substitutions.length<=MAX_MATCH_SUBSTITUTIONS);
      assert.ok(substitutions.every(event=>result.events.some(injury=>injury.type==='injury'&&injury.clubId===club.id&&
        injury.playerId===event.replacedPlayerId&&injury.minute===event.minute)));
    }
    verified=true;
  }
  assert.ok(verified,'seed search did not find a first-half card or injury');
});

test('match playback reveals the stored result and player statistics without changing them',()=>{
  const game=createGame(48);playRound(game);
  const match=game.lastMatch!;
  const before=JSON.stringify(match);
  const presentation=getPlaybackSummary(match);
  assert.equal(presentation.homeGoals,match.homeGoals);
  assert.equal(presentation.awayGoals,match.awayGoals);
  assert.equal(presentation.homeShots,match.homeShots);
  assert.equal(presentation.awayShots,match.awayShots);
  assert.equal(presentation.homeSOT,match.homeSOT);
  assert.equal(presentation.awaySOT,match.awaySOT);
  assert.equal(presentation.homePossession,match.homePossession);
  assert.equal(presentation.awayPossession,100-match.homePossession);
  assert.deepEqual(presentation.homePlayers,match.homePlayers);
  assert.deepEqual(presentation.awayPlayers,match.awayPlayers);
  assert.equal(JSON.stringify(match),before);
});

test('playback uses about 20 seconds of quiet clock and stays within 35–55 seconds',()=>{
  const game=createGame(49);playRound(game);
  const match=game.lastMatch!;
  const schedule=playbackSchedule(match.events);
  const normal=playbackDurationMs(match,1),fast=playbackDurationMs(match,2);
  assert.ok(schedule.quietTimeMs>=18_000&&schedule.quietTimeMs<=30_000);
  assert.ok(normal>=35_000&&normal<=55_000);
  assert.equal(schedule.halftimeMs,1_000);
  assert.equal(fast,normal/2);
  assert.equal(normal,schedule.durationMs);
  const goalIndex=match.events.findIndex(event=>event.type==='goal');
  assert.ok(goalIndex>=0);
  assert.deepEqual(schedule.events[goalIndex]!.buildStepMs,[900,900]);
  assert.equal(schedule.events[goalIndex]!.revealMs,1_800);
  assert.deepEqual(skipPlaybackToFullTime(match.events.length),{
    minute:90,eventIndex:match.events.length,phase:'fulltime',
  });
  assert.deepEqual(skipPlaybackToHalfTime(match.events.length),{
    minute:45,eventIndex:match.events.length,phase:'halftime',
  });
});

test('busy playback shortens minor events before goal build-up',()=>{
  const events:MatchEvent[]=[
    ...Array.from({length:6},(_,i)=>({
      minute:i*7,type:'goal' as const,clubId:'home',playerId:i,text:'Goal',
      chance:{attackerId:i,assisterId:i+1,type:'open_play' as const,outcome:'goal' as const},
    })),
    ...Array.from({length:40},(_,i)=>({
      minute:i*2,type:'sub' as const,clubId:'home',playerId:i,text:'Substitution',
    })),
  ];
  const schedule=playbackSchedule(events);
  assert.ok(schedule.durationMs<=52_000);
  assert.ok(schedule.quietTimeMs>=18_000);
  assert.ok(schedule.events.slice(0,6).every(timing=>
    timing.buildStepMs.length===2&&timing.buildStepMs.every(ms=>ms===900)&&timing.revealMs===1_800,
  ));
  assert.ok(schedule.events.slice(6).some(timing=>timing.revealMs<500));
});

test('low-danger misses stay brief while dangerous misses get a full build-up',()=>{
  const lowDanger:MatchEvent={
    minute:22,type:'wide',clubId:'home',playerId:1,text:'Shot wide.',
    chance:{attackerId:1,type:'open_play',outcome:'wide',danger:.08},
  };
  const dangerous:MatchEvent={...lowDanger,chance:{...lowDanger.chance!,danger:.31}};
  const [lowTiming]=playbackSchedule([lowDanger]).events;
  const [highTiming]=playbackSchedule([dangerous]).events;
  assert.deepEqual(lowTiming!.buildStepMs,[]);
  assert.equal(lowTiming!.revealMs,500);
  assert.deepEqual(highTiming!.buildStepMs,[900,900]);
  assert.equal(highTiming!.revealMs,1_200);
});

test('scores count only goals that have entered the reveal phase',()=>{
  const events:MatchEvent[]=[
    {minute:4,type:'goal',clubId:'home',playerId:1,text:'Goal'},
    {minute:15,type:'save',clubId:'away',playerId:2,text:'Saved'},
    {minute:52,type:'goal',clubId:'away',playerId:3,text:'Goal'},
    {minute:81,type:'goal',clubId:'home',playerId:4,text:'Goal'},
  ];
  assert.deepEqual(liveScore(events,'home',0),{homeGoals:0,awayGoals:0});
  assert.deepEqual(liveScore(events,'home',1),{homeGoals:1,awayGoals:0});
  assert.deepEqual(liveScore(events,'home',2),{homeGoals:1,awayGoals:0});
  assert.deepEqual(liveScore(events,'home',3),{homeGoals:1,awayGoals:1});
  assert.deepEqual(liveScore(events,'home',4),{homeGoals:2,awayGoals:1});
});

test('live event log orders newest revealed events first without mutating the match',()=>{
  const events:MatchEvent[]=[
    {minute:4,type:'goal',clubId:'home',playerId:1,text:'Opening goal'},
    {minute:28,type:'yellow',clubId:'away',playerId:2,text:'First caution'},
    {minute:71,type:'save',clubId:'home',playerId:3,text:'Late save'},
  ];
  const before=[...events];
  assert.deepEqual(newestPlaybackEvents(events).map(event=>event.minute),[71,28,4]);
  assert.deepEqual(events,before);
});

test('playback clock advances one minute at a time and holds at events',()=>{
  let minute=0;
  const visited:number[]=[minute];
  for(const target of [3,3,8,45,47,90]) {
    while(minute<target) {
      const next=playbackClockStep(minute,target);
      assert.equal(next,minute+1);
      assert.ok(next>=minute&&next<=minute+1);
      minute=next;visited.push(minute);
    }
    assert.equal(playbackClockStep(minute,target),minute);
  }
  assert.deepEqual(visited.slice(0,4),[0,1,2,3]);
  assert.equal(visited.at(-1),90);
});

test('last selected playback speed is used for the next match',()=>{
  rememberPlaybackSpeed(2);
  assert.equal(getLastPlaybackSpeed(),2);
  rememberPlaybackSpeed(1);
  assert.equal(getLastPlaybackSpeed(),1);
});

test('match timeline includes each goal, card, substitution and injury once in minute order',()=>{
  const events:MatchEvent[]=[
    {minute:80,type:'goal',clubId:'away',playerId:6,text:'Away goal'},
    {minute:19,type:'yellow',clubId:'away',playerId:2,text:'Yellow card'},
    {minute:4,type:'goal',clubId:'home',playerId:1,text:'Home goal'},
    {minute:50,type:'sub',clubId:'home',playerId:4,replacedPlayerId:3,text:'Sub'},
    {minute:55,type:'injury',clubId:'away',playerId:5,text:'Injury'},
    {minute:32,type:'red',clubId:'home',playerId:7,text:'Red card'},
    {minute:30,type:'save',clubId:'home',playerId:8,text:'Save'},
  ];
  const rows=buildMatchTimeline(events,'home');
  assert.equal(rows.length,6);
  assert.deepEqual(rows.map(row=>row.minute),[4,19,32,50,55,80]);
  assert.deepEqual(rows.map(row=>row.side),['home','away','home','home','away','away']);
  assert.deepEqual(rows.map(row=>row.event.type),['goal','yellow','red','sub','injury','goal']);
  assert.deepEqual(rows.map(row=>row.eventIndex),[2,1,5,3,4,0]);
  assert.deepEqual(rows.filter(row=>row.score).map(row=>row.score),['1-0','1-1']);
  assert.equal(new Set(rows.map(row=>row.eventIndex)).size,rows.length);
});

test('match statistics keep a stable home-centre-away order and real values',()=>{
  const [home,away]=benchmarkTeams();
  const match=simulateMatch(home,away,seededRandom(14));
  match.events.push(
    {minute:46,type:'sub',clubId:home.id,playerId:101,replacedPlayerId:102,text:'Home change'},
    {minute:82,type:'sub',clubId:away.id,playerId:201,replacedPlayerId:202,text:'Away change'},
  );
  const rows=buildMatchStatistics(match);
  assert.deepEqual(rows.map(row=>row.label),['Shots','On target','Possession','Substitutions']);
  assert.deepEqual(rows[0],{label:'Shots',home:String(match.homeShots),away:String(match.awayShots)});
  assert.deepEqual(rows[1],{label:'On target',home:String(match.homeSOT),away:String(match.awaySOT)});
  assert.deepEqual(rows[2],{
    label:'Possession',home:`${match.homePossession}%`,away:`${100-match.homePossession}%`,
  });
  assert.deepEqual(rows[3],{label:'Substitutions',home:'1/5',away:'1/5'});
});

test('chance build-up is outcome-independent and uses two narrative steps',()=>{
  const game=createGame(61208),home=game.clubs[0]!,away=game.clubs[1]!;
  const result=simulateMatch(home,away,seededRandom(378));
  const chanceEvent=result.events.find(event=>event.chance)!;
  assert.ok(chanceEvent);
  const possibilities=[
    {type:'goal' as const,outcome:'goal' as const},
    {type:'save' as const,outcome:'save' as const},
    {type:'wide' as const,outcome:'wide' as const},
    {type:'blocked' as const,outcome:'blocked' as const},
  ];
  const narratives=possibilities.map(({type,outcome})=>{
    const event:MatchEvent={...chanceEvent,type,chance:{...chanceEvent.chance!,outcome}};
    return chanceBuildUpLines(event,home.id,home.squad,away.squad,7);
  });
  assert.ok(narratives.every(lines=>lines.length===2));
  assert.ok(narratives.every(lines=>JSON.stringify(lines)===JSON.stringify(narratives[0])));
  const roster=chanceEvent.clubId===home.id?home.squad:away.squad;
  const attacker=roster.find(player=>player.id===chanceEvent.chance!.attackerId)!;
  const assisterId=chanceEvent.chance!.assisterId??chanceEvent.assistId;
  const assister=assisterId===undefined?undefined:roster.find(player=>player.id===assisterId);
  const text=narratives[0]!.join(' ');
  assert.ok(text.includes(attacker.name));
  assert.ok(text.includes(attacker.subPosition.toLowerCase()));
  if(assister)assert.ok(text.includes(assister.name));
  assert.doesNotMatch(text,/\b(goal|save|wide|blocked|keeper)\b/i);
});

test('every chance type has three distinct options for each build-up step',()=>{
  const context={attacker:'Alex Forward',assister:'Sam Midfielder',position:'centre forward'};
  for(const [chanceType,steps] of Object.entries(CHANCE_BUILD_UP_TEMPLATES)) {
    for(const [index,templates] of [steps.first,steps.second].entries()) {
      assert.equal(templates.length,3,`${chanceType} step ${index+1}`);
      assert.equal(new Set(templates.map(template=>template(context))).size,3,`${chanceType} step ${index+1}`);
    }
  }
});

test('build-up lines stay varied across a sample of twenty matches',()=>{
  const lineCounts=new Map<string,number>();
  let chanceCount=0;
  for(let sample=0;sample<20;sample++) {
    const game=createGame(73000+sample),home=game.clubs[0]!,away=game.clubs[1]!;
    const result=simulateMatch(home,away,seededRandom(81000+sample));
    for(const [eventIndex,event] of result.events.entries()) {
      if(!event.chance)continue;
      chanceCount++;
      const lines=chanceBuildUpLines(event,home.id,home.squad,away.squad,eventIndex);
      assert.equal(lines.length,2);
      for(const line of lines)lineCounts.set(line,(lineCounts.get(line)??0)+1);
    }
  }
  const highestShare=Math.max(...lineCounts.values())/chanceCount;
  const mostCommon=[...lineCounts.entries()].sort((a,b)=>b[1]-a[1])[0]!;
  console.info('BUILDUP_VARIETY',JSON.stringify({
    matches:20,chances:chanceCount,uniqueLines:lineCounts.size,
    mostCommonCount:mostCommon[1],mostCommonPct:mostCommon[1]/chanceCount*100,
  }));
  assert.ok(chanceCount>80,`only ${chanceCount} chances were sampled`);
  assert.ok(highestShare<=.1,`a build-up line appeared in ${(highestShare*100).toFixed(1)}% of chances`);
});

test('1× playback examples cover 0–0, 2–1 and high-scoring matches',()=>{
  const [home,away]=benchmarkTeams();
  const samples:Record<string,{seed:number;score:string;events:number;seconds:number}|undefined>={
    '0-0':undefined,'2-1':undefined,'5+ goals':undefined,
  };
  for(let seed=1;seed<=1_000&&Object.values(samples).some(sample=>!sample);seed++) {
    const result=simulateMatch(home,away,seededRandom(91_000+seed));
    const totalGoals=result.homeGoals+result.awayGoals;
    const row={seed,score:`${result.homeGoals}-${result.awayGoals}`,events:result.events.length,seconds:playbackDurationMs(result)/1000};
    if(result.homeGoals===0&&result.awayGoals===0)samples['0-0']??=row;
    if(result.homeGoals===2&&result.awayGoals===1)samples['2-1']??=row;
    if(totalGoals>=5)samples['5+ goals']??=row;
  }
  console.info('PLAYBACK_TIMING_SAMPLES',JSON.stringify(samples));
  for(const [label,sample] of Object.entries(samples)) {
    assert.ok(sample,`no ${label} example found in 1,000 seeded matches`);
    assert.ok(sample.seconds>=35&&sample.seconds<=55,`${label} playback was ${sample.seconds}s`);
  }
});

test('post-match injury reports are retained in the saved match result',()=>{
  const game=createGame(1);game.rng=1;playRound(game);
  const injuries=game.lastMatch!.events.filter(event=>event.type==='injury');
  assert.ok(injuries.length>0);
  const duringMatch=injuries.filter(event=>event.minute<90);
  const afterMatch=injuries.filter(event=>event.minute===90);
  assert.ok(duringMatch.length>0);
  assert.ok(afterMatch.length>0);
  const ownInjuries=injuries.filter(event=>event.clubId===game.ownClubId);
  assert.ok(ownInjuries.length>0);
  assert.ok(ownInjuries.every(event=>/ injured: out for \d+ matches\.$/.test(event.text)));
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(restored.lastMatch!.events.filter(event=>event.type==='injury'),injuries);
});

test('latest match summary data survives saving and reloading unchanged',()=>{
  const game=createGame(2026);playRound(game);
  const result=game.lastMatch!;
  const rng=game.rng;
  const restored=parseSave(JSON.stringify(game));
  assert.deepEqual(JSON.parse(JSON.stringify(restored.lastMatch)),JSON.parse(JSON.stringify(result)));
  assert.equal(restored.rng,rng);
  assert.ok(restored.lastMatch!.events.length>0);
  assert.ok(restored.lastMatch!.homePlayers.length>0);
  assert.ok(restored.lastMatch!.awayPlayers.length>0);
  assert.ok([...restored.lastMatch!.homePlayers,...restored.lastMatch!.awayPlayers].every(player=>Boolean(player.playerName)));
  assert.ok(restored.lastMatch!.events.every(event=>Boolean(event.playerName)));
});

test('dismissals prevent later participation and cannot be replaced by a substitute',()=>{
  const game=createGame();
  for(let seed=1;seed<=300;seed++) {
    const r=simulateMatch(game.clubs[0]!,game.clubs[1]!,seededRandom(seed));
    const participated=[...r.homePlayers,...r.awayPlayers].map(p=>p.playerId);
    for(const e of r.events) {
      assert.ok(participated.includes(e.playerId));
      assert.ok(!r.events.some(red=>red.type==='red'&&red.playerId===e.playerId&&red.minute<e.minute));
    }
  }
});

test('player rating markers match every event exactly across twenty matches',()=>{
  const game=createGame(61234),observed=new Set<string>();
  const verify=(match:NonNullable<typeof game.lastMatch>)=>{
    const expected=new Map<number,string[]>();
    const add=(id:number,marker:string)=>{
      const list=expected.get(id)??[];
      list.push(marker);expected.set(id,list);
    };
    for(const event of match.events) {
      if(event.clubId!==match.homeId&&event.clubId!==match.awayId)continue;
      observed.add(event.type);
      if(event.type==='goal') {
        add(event.playerId,'⚽');
        const assister=event.assistId??event.chance?.assisterId;
        if(assister!==undefined){add(assister,'👟');observed.add('assist');}
      } else if(event.type==='yellow')add(event.playerId,'🟨');
      else if(event.type==='red')add(event.playerId,'🟥');
      else if(event.type==='injury')add(event.playerId,`🩹 ${event.minute}′`);
      else if(event.type==='sub') {
        add(event.playerId,`🔼 ${event.minute}′`);
        if(event.replacedPlayerId!==undefined)add(event.replacedPlayerId,`🔽 ${event.minute}′`);
      }
    }
    for(const [clubId,stats] of [[match.homeId,match.homePlayers],[match.awayId,match.awayPlayers]] as const) {
      for(const stat of stats) {
        const markers=playerEventMarkers(match,clubId,stat.playerId);
        assert.deepEqual(markers,expected.get(stat.playerId)??[],`player ${stat.playerId} in ${clubId}`);
        if(!expected.has(stat.playerId))assert.equal(markers.length,0);
        expected.delete(stat.playerId);
      }
    }
    assert.equal(expected.size,0,'Every event participant must appear in the player ratings.');
  };
  for(let matchNumber=0;matchNumber<20;matchNumber++) {
    beginRoundToHalfTime(game);
    markHalfTimeReached(game);
    const pending=game.pendingRound!,club=ownClub(game);
    const side=club.id===pending.match.homeId?'home':'away';
    const active=pending.match.activePlayerIds[side];
    const outgoing=active.find(id=>club.squad.some(player=>player.id===id));
    const incoming=club.squad.find(player=>available(player)&&!pending.match.usedPlayerIds[side].includes(player.id));
    finishHalfTimeRound(game,outgoing!==undefined&&incoming
      ?{substitutions:[{outId:outgoing,inId:incoming.id}]}
      :{});
    verify(game.lastMatch!);
  }
  for(const type of ['goal','assist','yellow','red','sub','injury']) {
    assert.ok(observed.has(type),`20 matches did not produce ${type} markers.`);
  }
});
