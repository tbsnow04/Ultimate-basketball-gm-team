import { createGame, playRound } from './game';
import { ATTRIBUTES, overallRating } from './players';
import { autoLineup } from './lineup';
import { integer, seededRandom } from './random';
import { simulateFirstHalf, simulateMatch, simulateSecondHalf } from './sim';
import { tacticalFit } from './tactics';
import { stadiumHomeBonus } from './progression';
import { matchdayBudget } from './finances';
import { DIVISIONS, promotionBonus, prizeMoney } from './league';
import type { Club, Formation, PlayStyle } from './types';

export function benchmarkTeams(rating=60):[Club,Club] {
  const game=createGame(20261202),home:Club=JSON.parse(JSON.stringify(game.clubs[0]));
  home.id='benchmark-home';home.name='Benchmark Home';
  home.squad.forEach(p=>{ATTRIBUTES.forEach(k=>{p[k]=rating;});p.overall=overallRating(p);});
  home.formation='4-4-2';home.style='Possession';home.lineup=autoLineup(home);
  const away:Club=JSON.parse(JSON.stringify(home));away.id='benchmark-away';away.name='Benchmark Away';
  away.squad.forEach(p=>{p.id+=10000;});away.formation='4-4-2';away.style='Possession';away.lineup=autoLineup(away);
  return [home,away];
}
export type SquadArchetype='balanced'|'strong DEF'|'strong MID'|'strong FWD'|'fast';
const FORMATIONS:Formation[]=['4-4-2','4-3-3','5-3-2'];
const STYLES:PlayStyle[]=['Possession','Counter-attack','High press'];
export function tacticExpectation(type:SquadArchetype):{formation:Formation;style:PlayStyle} {
  if(type==='strong DEF')return {formation:'5-3-2',style:'High press'};
  if(type==='strong MID')return {formation:'4-4-2',style:'Possession'};
  if(type==='strong FWD')return {formation:'4-3-3',style:'Counter-attack'};
  if(type==='fast')return {formation:'4-3-3',style:'Counter-attack'};
  return {formation:'4-4-2',style:'Possession'};
}
function archetypeTeam(type:SquadArchetype):[Club,Club] {
  const [team,opponent]=benchmarkTeams();
  if(type!=='balanced') {
    for(const p of team.squad) {
      if(type==='fast')p.speed+=10;
      else if(p.position===type.slice(7)) {
        for(const attr of ['passing','shooting','tackling','speed','stamina','composure'] as const)p[attr]+=10;
        if(type==='strong DEF'){p.tackling+=6;p.stamina+=6;}
        if(type==='strong MID'){p.passing+=6;p.composure+=6;}
        if(type==='strong FWD'){p.shooting+=6;p.speed+=6;}
      }
      p.overall=overallRating(p);
    }
  }
  team.lineup=autoLineup(team);
  return [team,opponent];
}
export function runTacticsMatrix(games=4000,seed=20261203) {
  const rows:{squad:SquadArchetype;formation:Formation;style:PlayStyle;games:number;points:number;pointsPerGame:number;
    goalsFor:number;goalsAgainst:number;avgFor:number;avgAgainst:number;shotsFor:number;shotsAgainst:number;
    avgShotsFor:number;avgShotsAgainst:number;wins:number;draws:number;losses:number}[]=[];
  for(const squad of ['balanced','strong DEF','strong MID','strong FWD','fast'] as SquadArchetype[]) {
    for(const formation of FORMATIONS) for(const style of STYLES) {
      const [team,opponent]=archetypeTeam(squad);
      team.formation=formation;team.style=style;team.lineup=autoLineup(team);
      let points=0,wins=0,draws=0,losses=0,goalsFor=0,goalsAgainst=0,shotsFor=0,shotsAgainst=0;
      for(let i=0;i<games;i++) {
        // Pair each tactical cell on the same per-game seed instead of letting
        // variable event counts drift the random stream across later trials.
        const rng=seededRandom(seed+i);
        const isHome=i%2===0,r=simulateMatch(isHome?team:opponent,isHome?opponent:team,rng);
        const scored=isHome?r.homeGoals:r.awayGoals,conceded=isHome?r.awayGoals:r.homeGoals;
        goalsFor+=scored;goalsAgainst+=conceded;
        shotsFor+=isHome?r.homeShots:r.awayShots;shotsAgainst+=isHome?r.awayShots:r.homeShots;
        if(scored>conceded){wins++;points+=3;}else if(scored===conceded){draws++;points++;}else losses++;
      }
      rows.push({squad,formation,style,games,points,pointsPerGame:points/games,goalsFor,goalsAgainst,
        avgFor:goalsFor/games,avgAgainst:goalsAgainst/games,shotsFor,shotsAgainst,
        avgShotsFor:shotsFor/games,avgShotsAgainst:shotsAgainst/games,wins,draws,losses});
    }
  }
  return {seed,gamesPerCombination:games,opponent:'balanced 60-OVR, 4-4-2 Possession; 2,000 games at each venue',rows};
}

export function runTacticalFitValidation(games=1500,seed=20261207,squadCount=24) {
  const formations:Formation[]=['4-4-2','4-3-3','5-3-2'];
  const styles:PlayStyle[]=['Possession','Counter-attack','High press'];
  const rows:{squad:number;predictedBest:{formation:Formation;style:PlayStyle};measuredBest:{formation:Formation;style:PlayStyle};
    predictedPointsPerGame:number;bestPointsPerGame:number;gap:number;withinTolerance:boolean}[]=[];

  for(let squadIndex=0;squadIndex<squadCount;squadIndex++) {
    const [team]=benchmarkTeams(60);
    const attributeRng=seededRandom(seed+squadIndex*1009);
    team.id=`fit-squad-${squadIndex}`;team.name=`Fit Squad ${squadIndex+1}`;
    for(const player of team.squad) {
      for(const attribute of ATTRIBUTES)player[attribute]=Math.max(35,Math.min(85,60+integer(attributeRng,-14,14)));
      player.overall=overallRating(player);
    }
    team.lineup=autoLineup(team);
    const opponentRating=Math.round(team.squad.reduce((sum,player)=>sum+player.overall,0)/team.squad.length);
    const [,opponent]=benchmarkTeams(opponentRating);
    const predicted=tacticalFit(team).best;
    const measured:{formation:Formation;style:PlayStyle;pointsPerGame:number}[]=[];
    for(const formation of formations)for(const style of styles) {
      team.formation=formation;team.style=style;team.lineup=autoLineup(team);
      let points=0;
      for(let game=0;game<games;game++) {
        const rng=seededRandom(seed+100_000+squadIndex*games+game);
        const isHome=game%2===0;
        const result=simulateMatch(isHome?team:opponent,isHome?opponent:team,rng);
        const scored=isHome?result.homeGoals:result.awayGoals;
        const conceded=isHome?result.awayGoals:result.homeGoals;
        if(scored>conceded)points+=3;
        else if(scored===conceded)points++;
      }
      measured.push({formation,style,pointsPerGame:points/games});
    }
    const best=[...measured].sort((a,b)=>b.pointsPerGame-a.pointsPerGame)[0]!;
    const predictedResult=measured.find(item=>item.formation===predicted.formation&&item.style===predicted.style)!;
    const gap=best.pointsPerGame-predictedResult.pointsPerGame;
    rows.push({squad:squadIndex+1,predictedBest:predicted,measuredBest:{formation:best.formation,style:best.style},
      predictedPointsPerGame:predictedResult.pointsPerGame,bestPointsPerGame:best.pointsPerGame,gap,
      withinTolerance:gap<=.05});
  }
  return {seed,squads:squadCount,gamesPerCombination:games,combinations:formations.length*styles.length,
    opponent:'Balanced squad at each generated squad’s rounded average OVR, 4-4-2 Possession; venues alternated evenly',
    withinTolerance:rows.filter(row=>row.withinTolerance).length,requiredWithinTolerance:20,rows};
}

export function runHalfTimeTacticComparison(games=2000,seed=20261215) {
  const [team,opponent]=archetypeTeam('strong FWD');
  const fit=tacticalFit(team);
  const best=fit.best;
  const poor=[...fit.combinations].sort((a,b)=>a.score-b.score)[0]!;
  let bestPoints=0,poorPoints=0,bestGoalsFor=0,bestGoalsAgainst=0,poorGoalsFor=0,poorGoalsAgainst=0;
  for(let game=0;game<games;game++) {
    team.formation='4-4-2';team.style='Possession';team.lineup=autoLineup(team);
    const isHome=game%2===0;
    const home=isHome?team:opponent,away=isHome?opponent:team;
    const bestRng=seededRandom(seed+game),poorRng=seededRandom(seed+game);
    const bestState=simulateFirstHalf(home,away,bestRng);
    const poorState=simulateFirstHalf(home,away,poorRng);
    const firstHomeGoals=bestState.homeGoals,firstAwayGoals=bestState.awayGoals;
    team.formation=best.formation;team.style=best.style;
    const bestResult=simulateSecondHalf(home,away,bestRng,bestState);
    team.formation=poor.formation;team.style=poor.style;
    const poorResult=simulateSecondHalf(home,away,poorRng,poorState);
    const bestFor=isHome?bestResult.homeGoals-firstHomeGoals:bestResult.awayGoals-firstAwayGoals;
    const bestAgainst=isHome?bestResult.awayGoals-firstAwayGoals:bestResult.homeGoals-firstHomeGoals;
    const poorFor=isHome?poorResult.homeGoals-firstHomeGoals:poorResult.awayGoals-firstAwayGoals;
    const poorAgainst=isHome?poorResult.awayGoals-firstAwayGoals:poorResult.homeGoals-firstHomeGoals;
    bestGoalsFor+=bestFor;bestGoalsAgainst+=bestAgainst;poorGoalsFor+=poorFor;poorGoalsAgainst+=poorAgainst;
    if(bestFor>bestAgainst)bestPoints+=3;else if(bestFor===bestAgainst)bestPoints++;
    if(poorFor>poorAgainst)poorPoints+=3;else if(poorFor===poorAgainst)poorPoints++;
  }
  return {
    seed,games,team:'strong FWD',bestTactic:best,poorTactic:{formation:poor.formation,style:poor.style},
    bestSecondHalf:{points:bestPoints,pointsPerGame:bestPoints/games,goalsFor:bestGoalsFor/games,goalsAgainst:bestGoalsAgainst/games},
    poorSecondHalf:{points:poorPoints,pointsPerGame:poorPoints/games,goalsFor:poorGoalsFor/games,goalsAgainst:poorGoalsAgainst/games},
    improvementPointsPerGame:(bestPoints-poorPoints)/games,
  };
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
export function runFinanceCheck(seeds=100) {
  const divisions=DIVISIONS.map((division,d)=>{
    const values:number[]=[];
    for(let seed=1;seed<=seeds;seed++) {
      const game=createGame(seed);game.division=d;
      values.push(7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net)+prizeMoney(d,5));
    }
    return {division:division.name,seeds,position:5,mean:values.reduce((s,n)=>s+n,0)/seeds,
      min:Math.min(...values),max:Math.max(...values),withinTarget:values.every(n=>n>=-10000&&n<=10000)};
  });
  const promoted=[0,1].map(fromDivision=>{
    const toDivision=fromDivision+1,values:number[]=[];
    for(let seed=1;seed<=seeds;seed++) {
      const game=createGame(seed);game.division=toDivision;
      values.push(7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net)+
        prizeMoney(toDivision,5)+promotionBonus(toDivision));
    }
    return {from:DIVISIONS[fromDivision]!.name,to:DIVISIONS[toDivision]!.name,seeds,position:5,
      mean:values.reduce((s,n)=>s+n,0)/seeds,min:Math.min(...values),max:Math.max(...values),
      everySampleNonnegative:values.every(n=>n>=0)};
  });
  return {position5Midtable:divisions,promotedPosition5:promoted};
}
