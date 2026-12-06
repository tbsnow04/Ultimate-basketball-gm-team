import { createGame, playRound } from './game';
import { ATTRIBUTES, overallRating } from './players';
import { autoLineup } from './lineup';
import { seededRandom } from './random';
import { simulateMatch } from './sim';
import { stadiumHomeBonus } from './progression';
import type { Club, Formation, Tempo } from './types';

export function benchmarkTeams(rating=60):[Club,Club] {
  const game=createGame(20261202),home:Club=JSON.parse(JSON.stringify(game.clubs[0]));
  home.id='benchmark-home';home.name='Benchmark Home';
  home.squad.forEach(p=>{ATTRIBUTES.forEach(k=>{p[k]=rating;});p.overall=overallRating(p);});
  home.lineup=autoLineup(home);
  const away:Club=JSON.parse(JSON.stringify(home));away.id='benchmark-away';away.name='Benchmark Away';
  away.squad.forEach(p=>{p.id+=10000;});away.lineup=autoLineup(away);
  return [home,away];
}
export function runTactics(games=2000,seed=20261203) {
  const [team,opponent]=benchmarkTeams();
  const rows:{formation:Formation;tempo:Tempo;games:number;goalsFor:number;goalsAgainst:number;avgFor:number;avgAgainst:number}[]=[];
  for(const formation of ['4-4-2','4-3-3','5-3-2'] as Formation[]) {
    for(const tempo of ['Defensive','Balanced','Attacking'] as Tempo[]) {
      team.formation=formation;team.tempo=tempo;team.lineup=autoLineup(team);
      const rng=seededRandom(seed);let goalsFor=0,goalsAgainst=0;
      for(let i=0;i<games;i++){
        const home=i%2===0,r=simulateMatch(home?team:opponent,home?opponent:team,rng);
        goalsFor+=home?r.homeGoals:r.awayGoals;goalsAgainst+=home?r.awayGoals:r.homeGoals;
      }
      rows.push({formation,tempo,games,goalsFor,goalsAgainst,avgFor:goalsFor/games,avgAgainst:goalsAgainst/games});
    }
  }
  return {seed,opponent:'same 60-OVR squad, 4-4-2 Balanced',rows};
}
export function runStadium(games=20000,seed=20261204) {
  const [home,away]=benchmarkTeams();
  const measure=(bonus:number)=>{
    const rng=seededRandom(seed);let wins=0,draws=0,losses=0,goalsFor=0,goalsAgainst=0;
    for(let i=0;i<games;i++) {
      const r=simulateMatch(home,away,rng,bonus);goalsFor+=r.homeGoals;goalsAgainst+=r.awayGoals;
      if(r.homeGoals>r.awayGoals)wins++;else if(r.homeGoals===r.awayGoals)draws++;else losses++;
    }
    return {bonus,games,wins,draws,losses,winPct:wins/games*100,avgFor:goalsFor/games,avgAgainst:goalsAgainst/games};
  };
  const baseline=measure(stadiumHomeBonus(0,0)),fullTier7=measure(stadiumHomeBonus(1,7));
  return {seed,baseline,fullTier7,homeWinIncreasePoints:fullTier7.winPct-baseline.winPct};
}
export function runDivisionHealth(seasons=20,seed=20261202) {
  const game=createGame(seed);
  for(let i=0;i<seasons*14;i++)playRound(game);
  const rows=game.summaries.map(s=>({
    season:s.season,divisions:[0,1,2].map(division=>{
      const clubs=s.aiClubs.filter(c=>c.division===division);
      const total=clubs.reduce((sum,c)=>sum+c.overall,0);
      return {division,clubs:clubs.length,overall:total/clubs.length,
        allClubOverall:(total+(s.division===division?s.clubOverall!:0))/8};
    }),
  }));
  return {seed,seasons,definition:'AI clubs only; full-squad OVR before annual ageing/recruitment; actual promotion/relegation enabled',
    targets:game.aiQualityTargets,rows,signings:game.aiTransfers?.filter(t=>t.reason==='signing').length??0,
    vacancies:game.aiTransfers?.filter(t=>t.reason==='vacancy').length??0};
}
