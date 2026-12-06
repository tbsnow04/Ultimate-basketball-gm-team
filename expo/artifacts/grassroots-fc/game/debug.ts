import { createGame, playRound } from './game';
import type { Club, SeasonSummary } from './types';
import { ATTRIBUTES, overallRating } from './players';
import { seededRandom } from './random';
import { autoLineup, teamStrength } from './lineup';
import { simulateMatch } from './sim';
export interface DebugReport {
  seed:number; seasons:number; games:number; goals:number; goalsPerMatch:number;
  homeWinPct:number; drawPct:number; awayWinPct:number; rows:SeasonSummary[];
}
export interface MismatchReport {
  seed:number;games:number;strongOverall:number;weakOverall:number;difference:number;
  goalsPerMatch:number;wins:number;draws:number;losses:number;winPct:number;drawPct:number;lossPct:number;
  strongHomeGames:number;strongAwayGames:number;
}
/** 2,500 home + 2,500 away, so venue advantage cannot masquerade as team strength. */
export function runMismatch(games=5000,seed=500015):MismatchReport {
  const game=createGame(),weak:Club=JSON.parse(JSON.stringify(game.clubs[0]));
  weak.id='weak';weak.name='Weak Team';
  weak.squad.forEach(p=>{ATTRIBUTES.forEach(key=>{p[key]=60;});p.overall=overallRating(p);});
  weak.lineup=autoLineup(weak);
  const strong:Club=JSON.parse(JSON.stringify(weak));strong.id='strong';strong.name='Strong Team';
  strong.squad.forEach(p=>{p.id+=10000;ATTRIBUTES.forEach(key=>{p[key]+=15;});p.overall=overallRating(p);});
  strong.lineup=autoLineup(strong);
  const rng=seededRandom(seed);let goals=0,wins=0,draws=0,losses=0,strongHomeGames=0;
  for(let i=0;i<games;i++) {
    const home=i%2===0;
    if(home) strongHomeGames++;
    const r=simulateMatch(home?strong:weak,home?weak:strong,rng);
    const scored=home?r.homeGoals:r.awayGoals,conceded=home?r.awayGoals:r.homeGoals;
    goals+=scored+conceded;
    if(scored>conceded) wins++;else if(scored<conceded) losses++;else draws++;
  }
  const strongOverall=teamStrength(strong),weakOverall=teamStrength(weak);
  return {seed,games,strongOverall,weakOverall,difference:strongOverall-weakOverall,
    goalsPerMatch:goals/games,wins,draws,losses,winPct:wins/games*100,drawPct:draws/games*100,lossPct:losses/games*100,
    strongHomeGames,strongAwayGames:games-strongHomeGames};
}
/** Uses the same engine as a career, on a completely separate state. No transfers/upgrades. */
export function runDebug(seasons=10,seed=20261202):DebugReport {
  const game=createGame(seed);
  for(let n=0;n<seasons*14;n++) playRound(game);
  const rows=game.summaries;
  const games=rows.reduce((s,r)=>s+r.games,0),goals=rows.reduce((s,r)=>s+r.goals,0);
  return {
    seed,seasons,games,goals,goalsPerMatch:goals/games,
    homeWinPct:rows.reduce((s,r)=>s+r.homeWins,0)/games*100,
    drawPct:rows.reduce((s,r)=>s+r.draws,0)/games*100,
    awayWinPct:rows.reduce((s,r)=>s+r.awayWins,0)/games*100,rows,
  };
}
