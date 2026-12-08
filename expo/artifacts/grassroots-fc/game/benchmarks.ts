import { createGame, playRound, rolloverSeason } from './game';
import { ATTRIBUTES, agePlayer, createPlayer, narrowPotentialRange, overallRating, potentialRangeFor, potentialRangeWidth } from './players';
import { autoLineup } from './lineup';
import { gameRandom, integer, seededRandom } from './random';
import { simulateFirstHalf, simulateMatch, simulateSecondHalf } from './sim';
import { tacticalFit } from './tactics';
import {
  advanceProgression, buildFacility, FACILITIES, progressionCost, PROGRESSION,
  stadiumHomeBonus, STADIUM_COSTS,
} from './progression';
import { matchdayBudget } from './finances';
import { DIVISIONS, promotionBonus, prizeMoney } from './league';
import type { Club, Formation, PlayStyle } from './types';
import { assignSeasonObjectives, settleSeasonObjectives } from './objectives';
import {
  createAcademyState, developPlayer, generateAcademyIntake, releaseAllAcademyCandidates,
  signAcademyCandidate, upgradeAcademy,
} from './academy';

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

export function runPotentialRangeValidation(samples=5000,seed=20261240) {
  const game=createGame(seed);game.cash=1000000;
  buildFacility(game,'academy');upgradeAcademy(game);upgradeAcademy(game);upgradeAcademy(game);
  const rng=seededRandom(seed),candidates=[];
  while(candidates.length<samples) {
    generateAcademyIntake(game,rng);
    candidates.push(...game.academy.candidates);
  }
  const rows=candidates.slice(0,samples);
  let contained=0,scoutContained=0,ageContained=0;
  const offsets=rows.map(player=>{
    const initial=player.potentialRange;
    if(player.potential>=initial.min&&player.potential<=initial.max)contained++;
    const scouted=narrowPotentialRange(player.potential,initial,
      potentialRangeWidth(player.age,true),rng);
    if(scouted.min>=initial.min&&scouted.max<=initial.max&&
      player.potential>=scouted.min&&player.potential<=scouted.max)scoutContained++;
    const age17=narrowPotentialRange(player.potential,initial,potentialRangeWidth(17,false),rng);
    const age18=narrowPotentialRange(player.potential,age17,potentialRangeWidth(18,false),rng);
    if(age17.min>=initial.min&&age17.max<=initial.max&&age18.min>=age17.min&&age18.max<=age17.max&&
      player.potential>=age18.min&&player.potential<=age18.max)ageContained++;
    return player.potential-(initial.min+initial.max)/2;
  });
  const meanBias=offsets.reduce((sum,value)=>sum+value,0)/samples;
  const standardDeviation=Math.sqrt(offsets.reduce((sum,value)=>sum+(value-meanBias)**2,0)/samples);
  return {seed,samples,selection:'real generated Level-4 candidates, ages 15–16',
    truePotentialContained:contained,meanTrueMinusMidpoint:+meanBias.toFixed(3),
    standardDeviation:+standardDeviation.toFixed(3),scoutingNarrowingContained:scoutContained,
    ageNarrowingContained:ageContained};
}

function setScenarioPosition(game:ReturnType<typeof createGame>,position:number):void {
  // This budget scenario assumes a strong manager achieves the stated finish;
  // every fixture and its cashflow is still simulated from the seeded match engine.
  const league=game.leagues.find(item=>item.division===game.division)!;
  const ordered=league.table.filter(row=>row.clubId!==game.ownClubId);
  const points=position===2?[35,33,27,24,20,16,13,10]:[35,33,31,29,25,20,16,12];
  const records:Record<number,[number,number,number]>={ // wins, draws, losses
    35:[11,2,1],33:[10,3,1],31:[9,4,1],29:[9,2,3],27:[8,3,3],
    25:[7,4,3],24:[7,3,4],20:[6,2,6],16:[4,4,6],13:[4,1,9],12:[3,3,8],10:[3,1,10],
  };
  const ranking=Array.from({length:8},(_,rank)=>rank+1);
  const rows=(position===2?[...ranking.slice(0,1),2,...ranking.slice(2)]:[1,2,3,4,5,6,7,8]);
  let peerIndex=0;
  for(const rank of rows) {
    const row=rank===position?league.table.find(item=>item.clubId===game.ownClubId)!:ordered[peerIndex++]!;
    const total=points[rank-1]!;
    const [w,d,l]=records[total]!;
    Object.assign(row,{p:14,w,d,l,pts:total,gf:36-rank*2,ga:12+rank*2});
  }
}

export function runWellRunClubTimeline(seeds=[20261241,20261242,20261243],seasons=20) {
  const strategy='Budget scenario (finish positions are assumptions, not match-result predictions): buy Club Store and Club Offices when affordable, then invest available positive cash in stadium steps. Assume 2nd in lower divisions and 4th in the Premier; all fixtures and cashflows are simulated.';
  const rows=seeds.map(seed=>{
    const game=createGame(seed);
    const builtFacilities:string[]=[];
    const seasonsLog:{season:number;division:string;position:number;stadiumStep:string;stepIndex:number;
      upgrades:string[];cashAfterInvestment:number;cashAfterSeason:number}[]=[];
    for(let season=1;season<=seasons;season++) {
      const upgrades:string[]=[];
      for(const id of ['megastore','clubOffices']) {
        const facility=FACILITIES.find(item=>item.id===id)!;
        if(!game.facilities.includes(id)&&game.cash>=facility.cost!) {
          buildFacility(game,id);builtFacilities.push(facility.label);
        }
      }
      while(game.progressIndex<PROGRESSION.length-1&&game.cash>=progressionCost(game.progressIndex+1)) {
        const next=PROGRESSION[game.progressIndex+1]!;
        advanceProgression(game);upgrades.push(next.label);
      }
      const targetPosition=game.division<2?2:4;
      const startDivision=DIVISIONS[game.division]!.name;
      const cashAfterInvestment=game.cash;
      for(let round=0;round<14;round++)playRound(game,round===13);
      setScenarioPosition(game,targetPosition);
      rolloverSeason(game);
      seasonsLog.push({
        season,division:startDivision,position:targetPosition,
        stadiumStep:PROGRESSION[game.progressIndex]!.label,stepIndex:game.progressIndex,
        upgrades,cashAfterInvestment,cashAfterSeason:game.cash,
      });
    }
    return {seed,strategy,facilities:[...builtFacilities],seasons:seasonsLog,
      grandEntranceSeason:seasonsLog.find(row=>row.stepIndex>=10)?.season??null,
      womensStadiumSeason:seasonsLog.find(row=>row.stepIndex===16)?.season??null};
  });
  return {seeds,seasons,strategy,stadiumCosts:PROGRESSION.map((item,index)=>({
    index,label:item.label,cost:STADIUM_COSTS[index]??0,
  })),rows};
}
export function runObjectiveCalibration(seeds=[20261221,20261222,20261223],seasons=20) {
  const rows=seeds.map(seed=>{
    const game=createGame(seed);
    for(let round=0;round<seasons*14;round++)playRound(game);
    const reviews=game.summaries.slice(0,seasons).flatMap(summary=>summary.objectiveReview?[summary.objectiveReview]:[]);
    const completed=reviews.filter(review=>review.main.completed).length;
    return {seed,seasons:reviews.length,completed,completionRate:reviews.length?completed/reviews.length:0};
  });
  const completed=rows.reduce((sum,row)=>sum+row.completed,0),totalSeasons=rows.reduce((sum,row)=>sum+row.seasons,0);
  return {seeds,seasons,definition:'No purchases, tactical changes, or objective-specific actions; standard match simulation only.',
    completed,totalSeasons,overallCompletionRate:totalSeasons?completed/totalSeasons:0,rows};
}
export function runFinanceCheck(seeds=100) {
  const prepareDivision=(game:ReturnType<typeof createGame>,division:number)=>{
    const own=game.clubs.find(club=>club.id===game.ownClubId)!;
    if(own.division!==division) {
      const swap=game.clubs.find(club=>club.division===division&&club.id!==own.id)!;
      swap.division=own.division;own.division=division;
    }
    game.division=division;
    game.facilities=['academy'];
    game.academy=createAcademyState(2);
    const rng=gameRandom(game);
    for(let i=0;i<8;i++) {
      const player=createPlayer(rng,game.nextId++,'MID',true);
      player.age=17;
      game.academy.players.push({...player,academyGraduate:true,scouted:false,
        potentialRange:potentialRangeFor(player.potential,12,rng)});
    }
    game.objectives=assignSeasonObjectives(game);
    game.objectives.side.progress=game.objectives.side.target;
    game.objectives.side.completed=true;
  };
  const withObjectiveRewards=(game:ReturnType<typeof createGame>,position:number)=>{
    const review=settleSeasonObjectives(game,position);
    return {main:review.mainCashReward,side:review.sideCashReward};
  };
  const divisions=DIVISIONS.map((division,d)=>{
    const values:number[]=[],baseValues:number[]=[],mainRewards:number[]=[],sideRewards:number[]=[];
    for(let seed=1;seed<=seeds;seed++) {
      const game=createGame(seed);prepareDivision(game,d);
      const operatingNet=7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net);
      const baseNet=operatingNet+prizeMoney(d,5);
      const reward=withObjectiveRewards(game,5);
      mainRewards.push(reward.main);sideRewards.push(reward.side);
      baseValues.push(baseNet);
      values.push(baseNet+reward.main+reward.side);
    }
    return {division:division.name,seeds,position:5,mean:values.reduce((s,n)=>s+n,0)/seeds,
      min:Math.min(...values),max:Math.max(...values),baseMean:baseValues.reduce((s,n)=>s+n,0)/seeds,
      baseMin:Math.min(...baseValues),baseMax:Math.max(...baseValues),meanMainObjectiveReward:mainRewards.reduce((s,n)=>s+n,0)/seeds,
      meanSideObjectiveReward:sideRewards.reduce((s,n)=>s+n,0)/seeds,
      baseWithinTarget:baseValues.every(n=>n>=-10000&&n<=10000)};
  });
  const promoted=[0,1].map(fromDivision=>{
    const toDivision=fromDivision+1,values:number[]=[],baseValues:number[]=[],mainRewards:number[]=[],sideRewards:number[]=[];
    for(let seed=1;seed<=seeds;seed++) {
      const game=createGame(seed);prepareDivision(game,toDivision);
      const operatingNet=7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net);
      const baseNet=operatingNet+prizeMoney(toDivision,5)+promotionBonus(toDivision);
      const reward=withObjectiveRewards(game,5);
      mainRewards.push(reward.main);sideRewards.push(reward.side);
      baseValues.push(baseNet);
      values.push(baseNet+reward.main+reward.side);
    }
    return {from:DIVISIONS[fromDivision]!.name,to:DIVISIONS[toDivision]!.name,seeds,position:5,
      mean:values.reduce((s,n)=>s+n,0)/seeds,min:Math.min(...values),max:Math.max(...values),
      baseMean:baseValues.reduce((s,n)=>s+n,0)/seeds,baseMin:Math.min(...baseValues),baseMax:Math.max(...baseValues),
      meanMainObjectiveReward:mainRewards.reduce((s,n)=>s+n,0)/seeds,meanSideObjectiveReward:sideRewards.reduce((s,n)=>s+n,0)/seeds,
      everySampleNonnegative:values.every(n=>n>=0)};
  });
  return {position5Midtable:divisions,promotedPosition5:promoted};
}

export function runAcademyDevelopment(seeds=[20261230,20261231,20261232],seasons=10) {
  const rows=seeds.map(seed=>{
    const game=createGame(seed);
    game.facilities=['academy'];
    game.academy=createAcademyState(2);
    const sameDivision=game.clubs.filter(club=>club.division===game.division);
    const divisionAverage=sameDivision.flatMap(club=>club.squad)
      .reduce((sum,player)=>sum+player.overall,0)/sameDivision.reduce((sum,club)=>sum+club.squad.length,0);
    const rng=gameRandom(game);
    let signed=0,reachedDivisionAverage=0,reached70=0;
    const evaluated=new Set<number>();
    for(let season=1;season<=seasons;season++) {
      generateAcademyIntake(game,rng);
      const freeSpaces=Math.max(0,10-game.academy.players.length);
      const slots=Math.min(4,freeSpaces);
      const selected=[...game.academy.candidates]
        .sort((a,b)=>b.potentialRange.max-a.potentialRange.max||b.overall-a.overall||b.potentialRange.min-a.potentialRange.min)
        .slice(0,slots);
      for(const candidate of selected) {
        signAcademyCandidate(game,candidate.id);
        signed++;
      }
      releaseAllAcademyCandidates(game);
      for(const player of game.academy.players) {
        if(player.age<19) {
          developPlayer(player,'academy',2,rng,0);
          player.age++;
        } else {
          agePlayer(player,rng,0,'normal',potentialRangeWidth(player.age+1,false));
        }
        if(player.age===21&&!evaluated.has(player.id)) {
          evaluated.add(player.id);
          if(player.overall>=divisionAverage)reachedDivisionAverage++;
          if(player.overall>=70)reached70++;
        }
      }
    }
    return {seed,seasons,level:2,divisionAverage:+divisionAverage.toFixed(2),signed,age21:evaluated.size,
      reachedDivisionAverage,reached70};
  });
  return {seeds,seasons,level:2,selection:'Highest visible potential range, then current OVR; no paid scouting, loans, or training facilities. Age-19 prospects are projected as promoted for first-team growth; roster space is not simulated.',
    rows,totalSigned:rows.reduce((sum,row)=>sum+row.signed,0),
    totalReachedDivisionAverage:rows.reduce((sum,row)=>sum+row.reachedDivisionAverage,0),
    totalReached70:rows.reduce((sum,row)=>sum+row.reached70,0)};
}
