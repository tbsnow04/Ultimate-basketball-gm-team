import type { MatchEvent, MatchResult, PlayerMatchStats } from './types';
import { MAX_MATCH_SUBSTITUTIONS } from './constants';

export const PLAYBACK_MIN_QUIET_TIME_MS=18_000;
export const PLAYBACK_MAX_QUIET_TIME_MS=30_000;
export const PLAYBACK_DEFAULT_QUIET_TIME_MS=20_000;
export const PLAYBACK_HALFTIME_MS=1_000;
export const PLAYBACK_MIN_DURATION_MS=35_000;
export const PLAYBACK_MAX_DURATION_MS=52_000;
export const PLAYBACK_CHANCE_STEP_MS=900;
export const PLAYBACK_GOAL_REVEAL_MS=1_800;
export const PLAYBACK_BIG_CHANCE_REVEAL_MS=1_200;
export const PLAYBACK_MINOR_EVENT_MS=500;
export const PLAYBACK_DISCIPLINE_EVENT_MS=1_200;
const MIN_MINOR_EVENT_MS=250;
const MIN_DISCIPLINE_EVENT_MS=900;
const MIN_NON_GOAL_CHANCE_STEP_MS=600;
const MIN_NON_GOAL_CHANCE_REVEAL_MS=800;

export type PlaybackSpeed=1|2;
export interface PlaybackEventTiming {
  buildStepMs:number[];
  revealMs:number;
  category:'goal'|'bigChance'|'discipline'|'minor';
}
export interface PlaybackSchedule {
  quietTimeMs:number;
  halftimeMs:number;
  events:PlaybackEventTiming[];
  durationMs:number;
}
export interface RevealedScore {homeGoals:number;awayGoals:number}
export interface MatchStatRow {label:string;home:string;away:string}
export interface MatchTimelineEntry {
  eventIndex:number;
  minute:number;
  side:'home'|'away';
  event:MatchEvent;
  score?:string;
}

let lastPlaybackSpeed:PlaybackSpeed=1;

export function getLastPlaybackSpeed():PlaybackSpeed {
  return lastPlaybackSpeed;
}

export function rememberPlaybackSpeed(speed:PlaybackSpeed):void {
  lastPlaybackSpeed=speed;
}

export function playbackClockStep(currentMinute:number,targetMinute:number):number {
  if(currentMinute>=targetMinute)return currentMinute;
  return Math.min(currentMinute+1,targetMinute,90);
}

export function liveScore(events:MatchEvent[],homeClubId:string,revealedEventCount:number):RevealedScore {
  let homeGoals=0,awayGoals=0;
  for(const event of events.slice(0,Math.max(0,revealedEventCount))) {
    if(event.type!=='goal')continue;
    if(event.clubId===homeClubId)homeGoals++;
    else awayGoals++;
  }
  return {homeGoals,awayGoals};
}

export function newestPlaybackEvents<T>(events:readonly T[]):T[] {
  return [...events].reverse();
}

export function buildMatchStatistics(result:MatchResult):MatchStatRow[] {
  const homeSubs=result.events.filter(event=>event.type==='sub'&&event.clubId===result.homeId).length;
  const awaySubs=result.events.filter(event=>event.type==='sub'&&event.clubId===result.awayId).length;
  return [
    {label:'Shots',home:String(result.homeShots),away:String(result.awayShots)},
    {label:'On target',home:String(result.homeSOT),away:String(result.awaySOT)},
    {label:'Possession',home:`${result.homePossession}%`,away:`${100-result.homePossession}%`},
    {
      label:'Substitutions',
      home:`${homeSubs}/${MAX_MATCH_SUBSTITUTIONS}`,
      away:`${awaySubs}/${MAX_MATCH_SUBSTITUTIONS}`,
    },
  ];
}

const TIMELINE_EVENT_TYPES=new Set<MatchEvent['type']>(['goal','yellow','red','sub','injury']);

export function buildMatchTimeline(events:MatchEvent[],homeClubId:string):MatchTimelineEntry[] {
  const rows=events
    .map((event,eventIndex)=>({event,eventIndex,minute:event.minute,side:event.clubId===homeClubId?'home' as const:'away' as const}))
    .filter(row=>TIMELINE_EVENT_TYPES.has(row.event.type))
    .sort((a,b)=>a.minute-b.minute||a.eventIndex-b.eventIndex);
  let homeGoals=0,awayGoals=0;
  return rows.map(row=>{
    if(row.event.type!=='goal')return row;
    if(row.side==='home')homeGoals++;
    else awayGoals++;
    return {...row,score:`${homeGoals}-${awayGoals}`};
  });
}

function defaultTiming(event:MatchEvent):PlaybackEventTiming {
  if(event.type==='goal') {
    return {
      buildStepMs:event.chance?[PLAYBACK_CHANCE_STEP_MS,PLAYBACK_CHANCE_STEP_MS]:[],
      revealMs:PLAYBACK_GOAL_REVEAL_MS,
      category:'goal',
    };
  }
  const dangerousMiss=(event.type==='wide'||event.type==='blocked')&&(event.chance?.danger??0)>=.22;
  if(event.type==='save'||dangerousMiss) {
    return {
      buildStepMs:[PLAYBACK_CHANCE_STEP_MS,PLAYBACK_CHANCE_STEP_MS],
      revealMs:PLAYBACK_BIG_CHANCE_REVEAL_MS,
      category:'bigChance',
    };
  }
  if(event.type==='yellow'||event.type==='red'||event.type==='injury') {
    return {buildStepMs:[],revealMs:PLAYBACK_DISCIPLINE_EVENT_MS,category:'discipline'};
  }
  return {buildStepMs:[],revealMs:PLAYBACK_MINOR_EVENT_MS,category:'minor'};
}

export function playbackSchedule(events:MatchEvent[]):PlaybackSchedule {
  const timings=events.map(defaultTiming);
  let quietTimeMs=PLAYBACK_DEFAULT_QUIET_TIME_MS;
  let halftimeMs=PLAYBACK_HALFTIME_MS;
  const sumMoments=()=>timings.reduce((sum,event)=>sum+event.buildStepMs.reduce((a,b)=>a+b,0)+event.revealMs,0);
  const total=()=>quietTimeMs+halftimeMs+sumMoments();
  let overflow=Math.max(0,total()-PLAYBACK_MAX_DURATION_MS);

  // Compress only short background entries before touching any chance.
  for(const timing of timings) {
    if(!overflow||timing.category!=='minor')continue;
    const reduction=Math.min(overflow,timing.revealMs-MIN_MINOR_EVENT_MS);
    timing.revealMs-=reduction;overflow-=reduction;
  }
  for(const timing of timings) {
    if(!overflow||timing.category!=='discipline')continue;
    const reduction=Math.min(overflow,timing.revealMs-MIN_DISCIPLINE_EVENT_MS);
    timing.revealMs-=reduction;overflow-=reduction;
  }
  if(overflow) {
    const reduction=Math.min(overflow,quietTimeMs-PLAYBACK_MIN_QUIET_TIME_MS);
    quietTimeMs-=reduction;overflow-=reduction;
  }
  // Goal timing is fixed. Compress saves and dangerous misses only in extreme schedules.
  for(const timing of timings) {
    if(!overflow||timing.category!=='bigChance')continue;
    for(let index=0;index<timing.buildStepMs.length&&overflow>0;index++) {
      const reduction=Math.min(overflow,timing.buildStepMs[index]!-MIN_NON_GOAL_CHANCE_STEP_MS);
      timing.buildStepMs[index]!-=reduction;overflow-=reduction;
    }
    const revealReduction=Math.min(overflow,timing.revealMs-MIN_NON_GOAL_CHANCE_REVEAL_MS);
    timing.revealMs-=revealReduction;overflow-=revealReduction;
  }
  // If a rare match contains many chances, keep 1× playback under the hard
  // wall-clock cap by shortening only non-goal chance narration further.
  for(const timing of timings) {
    if(!overflow||timing.category!=='bigChance')continue;
    for(let index=0;index<timing.buildStepMs.length&&overflow>0;index++) {
      const reduction=Math.min(overflow,timing.buildStepMs[index]!-350);
      timing.buildStepMs[index]!-=reduction;overflow-=reduction;
    }
    const revealReduction=Math.min(overflow,timing.revealMs-500);
    timing.revealMs-=revealReduction;overflow-=revealReduction;
  }

  // Sparse matches get a longer quiet spell, keeping their total close to the target.
  const shortfall=Math.max(0,PLAYBACK_MIN_DURATION_MS-total());
  quietTimeMs+=Math.min(shortfall,PLAYBACK_MAX_QUIET_TIME_MS-quietTimeMs);

  return {quietTimeMs,halftimeMs,events:timings,durationMs:total()};
}

export function playbackDurationMs(result:Pick<MatchResult,'events'>,speed:PlaybackSpeed=1):number {
  return playbackSchedule(result.events).durationMs/speed;
}

export function getPlaybackSummary(result:MatchResult) {
  const copyStats=(stats:PlayerMatchStats[])=>stats.map(stat=>({...stat}));
  return {
    homeGoals:result.homeGoals,awayGoals:result.awayGoals,
    homeShots:result.homeShots,awayShots:result.awayShots,
    homeSOT:result.homeSOT,awaySOT:result.awaySOT,
    homePossession:result.homePossession,awayPossession:100-result.homePossession,
    homePlayers:copyStats(result.homePlayers),awayPlayers:copyStats(result.awayPlayers),
  };
}

/** Converts saved events into the compact markers used beside match ratings. */
export function playerEventMarkers(match:MatchResult,clubId:string,playerId:number):string[] {
  const markers:string[]=[];
  for(const event of match.events) {
    if(event.clubId!==clubId)continue;
    if(event.type==='goal') {
      if(event.playerId===playerId)markers.push('⚽');
      if((event.assistId??event.chance?.assisterId)===playerId)markers.push('👟');
    } else if(event.type==='yellow'&&event.playerId===playerId)markers.push('🟨');
    else if(event.type==='red'&&event.playerId===playerId)markers.push('🟥');
    else if(event.type==='injury'&&event.playerId===playerId)markers.push(`🩹 ${event.minute}′`);
    else if(event.type==='sub') {
      if(event.playerId===playerId)markers.push(`🔼 ${event.minute}′`);
      if(event.replacedPlayerId===playerId)markers.push(`🔽 ${event.minute}′`);
    }
  }
  return markers;
}

export function skipPlaybackToFullTime(eventCount:number) {
  return {minute:90,eventIndex:eventCount,phase:'fulltime' as const};
}
export function skipPlaybackToHalfTime(eventCount:number) {
  return {minute:45,eventIndex:eventCount,phase:'halftime' as const};
}
