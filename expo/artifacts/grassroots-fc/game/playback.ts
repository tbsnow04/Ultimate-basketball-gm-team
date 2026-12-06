import type { MatchResult, PlayerMatchStats } from './types';

export const PLAYBACK_QUIET_TIME_MS=60_000;
export const PLAYBACK_MAX_MOMENT_TIME_MS=30_000;

export function playbackMomentWeight(type:MatchResult['events'][number]['type']):number {
  if(['goal','yellow','red','injury','save'].includes(type)) return 850;
  if(type==='wide'||type==='blocked') return 600;
  return 240;
}

export function playbackEventPauses(result:MatchResult):number[] {
  const weights=result.events.map(event=>playbackMomentWeight(event.type));
  const total=weights.reduce((sum,weight)=>sum+weight,0);
  const scale=total>PLAYBACK_MAX_MOMENT_TIME_MS?PLAYBACK_MAX_MOMENT_TIME_MS/total:1;
  return weights.map(weight=>Math.floor(weight*scale));
}

export function playbackDurationMs(result:MatchResult,speed:1|2=1):number {
  return (PLAYBACK_QUIET_TIME_MS+playbackEventPauses(result).reduce((sum,pause)=>sum+pause,0))/speed;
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
