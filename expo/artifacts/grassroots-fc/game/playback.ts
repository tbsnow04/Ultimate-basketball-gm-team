import type { MatchEvent, MatchResult, PlayerMatchStats } from './types';

export const PLAYBACK_MIN_QUIET_TIME_MS=20_000;
export const PLAYBACK_MAX_QUIET_TIME_MS=30_000;
export const PLAYBACK_DEFAULT_QUIET_TIME_MS=25_000;
export const PLAYBACK_HALFTIME_MS=10_000;
export const PLAYBACK_MAX_DURATION_MS=100_000;
export const PLAYBACK_CHANCE_STEP_MS=1_200;
export const PLAYBACK_CHANCE_REVEAL_MS=2_500;
export const PLAYBACK_MINOR_EVENT_MS=1_000;
export const PLAYBACK_DISCIPLINE_EVENT_MS=2_000;
const MIN_MINOR_EVENT_MS=250;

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

function defaultTiming(event:MatchEvent):PlaybackEventTiming {
  const dangerousMiss=(event.type==='wide'||event.type==='blocked')&&(event.chance?.danger??0)>=.22;
  if(event.chance&&(event.type==='goal'||event.type==='save'||dangerousMiss)) {
    return {
      buildStepMs:[PLAYBACK_CHANCE_STEP_MS,PLAYBACK_CHANCE_STEP_MS],
      revealMs:PLAYBACK_CHANCE_REVEAL_MS,
      category:event.type==='goal'?'goal':'bigChance',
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

  // Trim short blocked-shot and substitution entries before touching big moments.
  for(const timing of timings) {
    if(!overflow||timing.category!=='minor')continue;
    const reduction=Math.min(overflow,timing.revealMs-MIN_MINOR_EVENT_MS);
    timing.revealMs-=reduction;overflow-=reduction;
  }
  // Cards and injury updates may be shortened slightly if a match is unusually event-heavy.
  for(const timing of timings) {
    if(!overflow||timing.category!=='discipline')continue;
    const reduction=Math.min(overflow,timing.revealMs-1_000);
    timing.revealMs-=reduction;overflow-=reduction;
  }
  // Quiet clock time can contract to 20s, but goal build-ups and reveals are never compressed.
  if(overflow) {
    const reduction=Math.min(overflow,quietTimeMs-PLAYBACK_MIN_QUIET_TIME_MS);
    quietTimeMs-=reduction;overflow-=reduction;
  }
  // In an extreme event-heavy match, shorten non-goal chance pacing only as a last resort.
  for(const timing of timings) {
    if(!overflow||timing.category!=='bigChance')continue;
    for(let index=0;index<timing.buildStepMs.length&&overflow>0;index++) {
      const reduction=Math.min(overflow,timing.buildStepMs[index]!-800);
      timing.buildStepMs[index]!-=reduction;overflow-=reduction;
    }
    const revealReduction=Math.min(overflow,timing.revealMs-1_500);
    timing.revealMs-=revealReduction;overflow-=revealReduction;
  }

  // Low-event matches use a longer quiet interval and half-time break to stay watchable.
  let shortfall=Math.max(0,60_000-total());
  const quietIncrease=Math.min(shortfall,PLAYBACK_MAX_QUIET_TIME_MS-quietTimeMs);
  quietTimeMs+=quietIncrease;shortfall-=quietIncrease;
  halftimeMs+=Math.min(shortfall,10_000);

  return {quietTimeMs,halftimeMs,events:timings,durationMs:total()};
}

export function playbackDurationMs(result:Pick<MatchResult,'events'>,speed:1|2=1):number {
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

export function skipPlaybackToFullTime(eventCount:number) {
  return {minute:90,eventIndex:eventCount,phase:'fulltime' as const};
}
