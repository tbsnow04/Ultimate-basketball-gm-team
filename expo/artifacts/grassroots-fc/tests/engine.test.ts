import test from 'node:test';
import assert from 'node:assert/strict';
import { benchmarkTeams, runAcademyDevelopment, runDivisionHealth, runFinanceCheck, runStadium, runTacticalFitValidation, runTacticsMatrix, tacticExpectation, runHalfTimeTacticComparison, runObjectiveCalibration } from '../game/benchmarks';
import { runAutoManagerDebug, runDebug, runMismatch } from '../game/debug';
import { STARTING_CASH } from '../game/finances';
import { simulateMatch } from '../game/sim';
import { seededRandom, gameRandom } from '../game/random';
import { assignSlot, autoLineup, startingXI } from '../game/lineup';
import { createGame, ownClub, playRound, rolloverSeason } from '../game/game';
import { recruitAiClub } from '../game/world';
import { parseSave } from '../game/save';
import { quickSellPlayer, buyPlayer, acceptOffer, canSell } from '../game/transfers';
import { advanceProgression } from '../game/progression';
import { matchdayBudget, projectedSeasonEndBalance } from '../game/finances';
import { prizeMoney } from '../game/league';
import { applyBestFitTactics, tacticalFit } from '../game/tactics';
import { ATTRIBUTES, overallRating, playerValue } from '../game/players';
import type { SquadArchetype } from '../game/benchmarks';
let matrix:ReturnType<typeof runTacticsMatrix>|undefined;
let fitValidation:ReturnType<typeof runTacticalFitValidation>|undefined;

test('15-OVR quality gap wins 65–75% and loses at most 15% over 5,000 games',()=>{
  const r=runMismatch();console.info('QUALITY_MISMATCH',JSON.stringify(r));
  assert.ok(r.winPct>=65&&r.winPct<=75);assert.ok(r.lossPct<=15);
});
test('20,000 equal 60-OVR matches retain 2.7 goals and 45/25/30 venue calibration',()=>{
  const [a,b]=benchmarkTeams(),rng=seededRandom(20261205),games=20000;
  let goals=0,wins=0,draws=0,losses=0;
  for(let i=0;i<games;i++) {
    const r=simulateMatch(a,b,rng);goals+=r.homeGoals+r.awayGoals;
    if(r.homeGoals>r.awayGoals)wins++;else if(r.homeGoals===r.awayGoals)draws++;else losses++;
  }
  const r={games,goalsPerMatch:goals/games,homePct:wins/games*100,drawPct:draws/games*100,awayPct:losses/games*100};
  console.info('EQUAL_60_OVR',JSON.stringify(r));
  assert.ok(Math.abs(r.goalsPerMatch-2.7)<.12);
  assert.ok(Math.abs(r.homePct-45)<2&&Math.abs(r.drawPct-25)<2&&Math.abs(r.awayPct-30)<2);
});
test('equal attribute squads keep every formation/style within 0.05 points per game',()=>{
  const r=matrix??(matrix=runTacticsMatrix());console.info('TACTIC_MATRIX',JSON.stringify(r));
  const rows=r.rows.filter(row=>row.squad==='balanced'),values=rows.map(row=>row.pointsPerGame);
  assert.ok(Math.max(...values)-Math.min(...values)<=.05,`equal-team PPG range ${Math.max(...values)-Math.min(...values)}`);
  const attack=rows.find(row=>row.formation==='4-3-3'&&row.style==='Possession')!;
  const base=rows.find(row=>row.formation==='4-4-2'&&row.style==='Possession')!;
  const defend=rows.find(row=>row.formation==='5-3-2'&&row.style==='Possession')!;
  assert.ok(attack.avgShotsFor>base.avgShotsFor&&attack.avgShotsAgainst>base.avgShotsAgainst);
  assert.ok(defend.avgShotsFor<base.avgShotsFor&&defend.avgShotsAgainst<base.avgShotsAgainst);
});
test('formation/style that matches each squad specialty earns at least 0.10 more PPG',()=>{
  const r=matrix??(matrix=runTacticsMatrix());
  for(const squad of ['strong DEF','strong MID','strong FWD','fast'] as SquadArchetype[]) {
    const expected=tacticExpectation(squad);
    const fit=r.rows.find(row=>row.squad===squad&&row.formation===expected.formation&&row.style===expected.style)!;
    const nextBest=Math.max(...r.rows.filter(row=>row.squad===squad&&row!==fit).map(row=>row.pointsPerGame));
    assert.ok(fit.pointsPerGame>=nextBest+.10,`${squad} matching tactic ${fit.pointsPerGame} vs next ${nextBest}`);
  }
});
test('seeded fit ranking stays within 0.05 PPG for at least 20 of 24 squads',()=>{
  const r=fitValidation??(fitValidation=runTacticalFitValidation());
  console.info('TACTICAL_FIT_VALIDATION',JSON.stringify(r));
  assert.equal(r.squads,24);assert.equal(r.gamesPerCombination,1500);
  assert.ok(r.withinTolerance>=20,`${r.withinTolerance}/24 predicted choices within 0.05 PPG`);
});
test('best-fit halftime tactic earns more second-half points than a poor-fit choice',()=>{
  const r=runHalfTimeTacticComparison(2000,20261215);
  console.info('HALFTIME_TACTIC_COMPARISON',JSON.stringify(r));
  assert.equal(r.games,2000);
  assert.ok(r.bestSecondHalf.pointsPerGame>r.poorSecondHalf.pointsPerGame,JSON.stringify(r));
  assert.ok(r.improvementPointsPerGame>=.05,JSON.stringify(r));
});
test('AI clubs use measured best-fit tactics after creation, season recruitment, and transfers',()=>{
  const game=createGame(20261216),own=ownClub(game);
  const verify=(phase:string)=>{
    for(const club of game.clubs.filter(candidate=>candidate.id!==game.ownClubId)) {
      assert.deepEqual(tacticalFit(club).best,{formation:club.formation,style:club.style},`${phase}: ${club.name}`);
    }
  };
  verify('creation');
  recruitAiClub(game,game.clubs[1]!,gameRandom(game),game.clubs[1]!.division);
  verify('recruitment');
  game.round=14;
  for(const league of game.leagues)for(const row of league.table)Object.assign(row,{p:14,w:7,d:0,l:7,pts:21,gf:20,ga:10});
  rolloverSeason(game);
  verify('season start');
  const quickSale=own.squad.find(player=>canSell(game,player))!;
  quickSellPlayer(game,quickSale.id);
  verify('quick sale to AI');
  const listed=own.squad.find(player=>canSell(game,player))!;
  const buyer=game.clubs.find(club=>club.id!==own.id)!;
  game.listings.push({playerId:listed.id,maxOffers:1,offers:[{id:998812,clubId:buyer.id,amount:20000}]});
  acceptOffer(game,listed.id,998812);
  verify('accepted AI transfer');
});
test('tactical fit recalculates from player attributes and overall ratings',()=>{
  const [club]=benchmarkTeams(60);
  const before=tacticalFit(club);
  for(const player of club.squad.filter(p=>p.position==='FWD')) {
    player.shooting+=25;player.speed+=25;player.overall=overallRating(player);
  }
  const afterAttributes=tacticalFit(club);
  assert.notEqual(afterAttributes.styles['Counter-attack'].value,before.styles['Counter-attack'].value);
  assert.notEqual(afterAttributes.styles['Counter-attack'].label,before.styles['Counter-attack'].label);
  assert.notEqual(afterAttributes.formations['4-3-3'].label,before.formations['4-3-3'].label);
  assert.notDeepEqual(afterAttributes, before);

  for(const player of club.squad.filter(p=>p.position==='DEF'))player.overall+=25;
  const afterRatings=tacticalFit(club);
  assert.notEqual(afterRatings.formations['5-3-2'].value,afterAttributes.formations['5-3-2'].value);
  assert.notEqual(afterRatings.formations['5-3-2'].label,afterAttributes.formations['5-3-2'].label);
});
test('manual lineup changes update the current formation label and best-fit estimate',()=>{
  const [club]=benchmarkTeams(60),rng=seededRandom(3);
  for(const player of club.squad) {
    for(const attribute of ATTRIBUTES)player[attribute]=35+Math.floor(rng()*51);
    player.overall=overallRating(player);
  }
  club.formation='4-4-2';club.lineup=autoLineup(club);
  const before=tacticalFit(club);
  const reserveForward=club.squad.filter(p=>p.position==='FWD'&&!club.lineup.includes(p.id))
    .sort((a,b)=>b.overall-a.overall)[0]!;
  assignSlot(club,9,reserveForward.id);
  const after=tacticalFit(club);

  assert.notEqual(after.formations[club.formation].label,before.formations[club.formation].label);
  assert.notDeepEqual(after.best,before.best);
});
test('injured and suspended starters are excluded from tactical fit like match lineups',()=>{
  const [availableClub]=benchmarkTeams(60),rng=seededRandom(3);
  for(const player of availableClub.squad) {
    for(const attribute of ATTRIBUTES)player[attribute]=35+Math.floor(rng()*51);
    player.overall=overallRating(player);
  }
  availableClub.formation='4-4-2';availableClub.lineup=autoLineup(availableClub);
  const starterId=availableClub.lineup[5]!;
  const availableFit=tacticalFit(availableClub);

  for(const status of ['injury','ban'] as const) {
    const club=structuredClone(availableClub);
    club.squad.find(player=>player.id===starterId)![status]=1;
    const matchXI=startingXI(club);
    const fit=tacticalFit(club);
    const fitFromAvailableXI=tacticalFit({...club,lineup:autoLineup(club)});

    assert.ok(!matchXI.some(player=>player.id===starterId),`${status} player must be omitted from the match XI`);
    assert.deepEqual(fit,fitFromAvailableXI,`${status} fit must use the same available XI as the match`);
    assert.notDeepEqual(fit,availableFit,`${status} player must not remain in the fit estimate`);
  }
});
test('tactics cannot overcome a 10-OVR squad-quality deficit',()=>{
  const [weak,strong]=benchmarkTeams(),rng=seededRandom(20261206);
  for(const p of weak.squad){for(const key of ['passing','shooting','tackling','speed','stamina','composure'] as const)p[key]-=10;p.overall=overallRating(p);}
  applyBestFitTactics(weak);
  let weakPoints=0,strongPoints=0;const games=10000;
  for(let i=0;i<games;i++){
    const home=i%2===0,r=simulateMatch(home?weak:strong,home?strong:weak,rng);
    const wg=home?r.homeGoals:r.awayGoals,sg=home?r.awayGoals:r.homeGoals;
    if(wg>sg)weakPoints+=3;else if(wg===sg)weakPoints++;
    if(sg>wg)strongPoints+=3;else if(sg===wg)strongPoints++;
  }
  assert.ok(weakPoints/games<strongPoints/games,`weak ${weakPoints/games} vs strong ${strongPoints/games}`);
});
test('full-stadium tier-7 bonus adds 4–6 percentage points across paired 20,000-game samples',()=>{
  const r=runStadium();console.info('STADIUM_TRIAL',JSON.stringify(r));
  assert.ok(r.homeWinIncreasePoints>=4&&r.homeWinIncreasePoints<=6);
  assert.equal(r.baseline.bonus,0);assert.equal(r.fullTier7.bonus,2);
});
test('high press alone sets the additional late injury exposure',()=>{
  const [home,away]=benchmarkTeams();home.style='High press';
  const result=simulateMatch(home,away,seededRandom(171));
  assert.equal(result.homeLateInjuryRisk,.015);assert.equal(result.awayLateInjuryRisk,0);
});
test('high press creates more shots for both teams than a possession match',()=>{
  const [home,away]=benchmarkTeams(),games=2000;
  const sample=(pressing:boolean)=>{
    home.style=pressing?'High press':'Possession';away.style='Possession';
    let homeShots=0,awayShots=0;
    for(let i=0;i<games;i++) {
      const r=simulateMatch(home,away,seededRandom(7000+i));
      homeShots+=r.homeShots;awayShots+=r.awayShots;
    }
    return {home:homeShots/games,away:awayShots/games};
  };
  const baseline=sample(false),pressing=sample(true);
  console.info('HIGH_PRESS_SHOTS',JSON.stringify({games,baseline,pressing}));
  assert.ok(pressing.home>baseline.home&&pressing.away>baseline.away,
    `baseline ${JSON.stringify(baseline)} vs pressing ${JSON.stringify(pressing)}`);
});
test('all divisions avoid quality deflation over 20 seasons with promotion/relegation',()=>{
  for(const seed of [20261202,42,9182]) {
    const r=runDivisionHealth(20,seed),first=r.rows[0]!;
    console.info('DIVISION_HEALTH',JSON.stringify(r));
    for(const row of r.rows)for(const d of row.divisions) {
      assert.ok(Math.abs(d.overall-first.divisions[d.division]!.overall)<=2+1e-9,`seed ${seed}, season ${row.season}, AI division ${d.division}`);
      assert.ok(Math.abs(d.allClubOverall-first.divisions[d.division]!.allClubOverall)<=2+1e-9,`seed ${seed}, season ${row.season}, full division ${d.division}`);
    }
    assert.ok(r.signings>0&&r.vacancies>0);
  }
});
test('ten-season mixed-strength career scores between 2.6 and 2.8 goals per match',()=>{
  const report=runDebug(10,20261202);console.info('TEN_SEASON_GOAL_RATE',report.goalsPerMatch);
  assert.ok(report.goalsPerMatch>=2.6&&report.goalsPerMatch<=2.8);
});
test('unmanaged and auto-manager careers meet their ten-season cash targets',()=>{
  const unmanaged=runDebug(10,20261202),autoManager=runAutoManagerDebug(10,20261202);
  const table=(report:typeof unmanaged)=>report.rows.map(row=>({
    season:row.season,division:row.division,position:row.position,age:+row.averageAge.toFixed(2),
    cash:row.cash,income:row.totalIncome,wages:row.totalWages,net:row.operatingNet,
  }));
  console.info('UNMANAGED_10_SEASONS',JSON.stringify(table(unmanaged)));
  console.info('AUTO_MANAGER_10_SEASONS',JSON.stringify({
    renewals:autoManager.renewals,
    rows:table(autoManager).map((row,index)=>({...row,renewals:autoManager.renewalsBySeason[index]})),
  }));
  assert.ok(unmanaged.rows.every(row=>row.averageAge>=24&&row.averageAge<=29),
    `unmanaged ages ${unmanaged.rows.map(row=>row.averageAge.toFixed(2)).join(', ')}`);
  const unmanagedCashChange=unmanaged.rows.at(-1)!.cash-STARTING_CASH;
  assert.ok(Math.abs(unmanagedCashChange)<=100000,`unmanaged cash change £${unmanagedCashChange}`);
  const managerCashChange=autoManager.rows.at(-1)!.cash-STARTING_CASH;
  assert.ok(Math.abs(managerCashChange)<=60000,`auto-manager cash change £${managerCashChange}`);
  assert.ok(autoManager.rows.every(row=>row.cash>=0),
    `auto-manager season-end cash ${autoManager.rows.map(row=>row.cash).join(', ')}`);
  assert.ok(autoManager.renewals>0);
});
test('division finance matches wage multipliers, mid-table stays within £10k, and promotion pays',()=>{
  const r=runFinanceCheck(100);console.info('FINANCE_CHECK',JSON.stringify(r));
  assert.equal(r.incomeMatchesWageMultiplier,true);
  assert.ok(r.position5Midtable.every(d=>d.baseWithinTenThousand));
  assert.ok(r.position5Midtable.every(d=>Math.abs(d.mean-d.baseMean-d.meanMainObjectiveReward-d.meanSideObjectiveReward)<.01));
  assert.ok(r.promotedPosition5.every(d=>d.firstSeasonNeverNegative));
  assert.ok(r.promotedPosition5.every(d=>Math.abs(d.mean-d.baseMean-d.meanMainObjectiveReward-d.meanSideObjectiveReward)<.01));
});
test('Academy cohorts scout, accept their best loan offers and resolve age-19 players',()=>{
  const seeds=[20261230,20261231,20261232];
  const typical=runAcademyDevelopment(seeds,10,'A');
  const committed=runAcademyDevelopment(seeds,10,'B');
  console.info('ACADEMY_DEVELOPMENT_SCENARIO_A',JSON.stringify(typical));
  console.info('ACADEMY_DEVELOPMENT_SCENARIO_B',JSON.stringify(committed));
  for(const report of [typical,committed]) {
    assert.deepEqual(report.rows.map(row=>row.seed),seeds);
    assert.ok(report.rows.every(row=>row.signed>0));
    assert.equal(report.totalPromotedAt19+report.totalReleasedAt19,report.totalSigned);
    assert.equal(report.totalScouted,seeds.length*10*2);
    assert.equal(report.loanOffers.High+report.loanOffers.Regular+report.loanOffers.Medium+report.loanOffers.Low,
      (report.acceptedLoans.High+report.acceptedLoans.Regular+report.acceptedLoans.Medium+report.acceptedLoans.Low)*3);
    assert.ok(report.totalReachedDivisionAverage<=report.totalSigned);
    assert.ok(report.totalReached70<=report.totalReachedDivisionAverage);
  }
  assert.equal(typical.level,2);
  assert.equal(committed.level,4);
});
test('unchanged-club objectives stay calibrated across three seeded careers',()=>{
  const report=runObjectiveCalibration([20261221,20261222,20261223],20);
  console.info('OBJECTIVE_CALIBRATION',JSON.stringify(report));
  assert.deepEqual(report.rows.map(row=>row.seasons),[20,20,20]);
  assert.ok(report.overallCompletionRate>=.30&&report.overallCompletionRate<=.70,JSON.stringify(report));
  assert.ok(report.rows.every(row=>row.completionRate>=.20&&row.completionRate<=.70),JSON.stringify(report));
});
test('negative cash blocks new purchases and all development spending',()=>{
  const game=createGame();game.cash=-1;ownClub(game).squad.pop();
  assert.throws(()=>buyPlayer(game,game.market[0]!.player.id),/frozen player purchases/);
  assert.throws(()=>advanceProgression(game),{
    message:'The board has frozen development spending while the club is in debt.',
  });
  assert.equal(parseSave(JSON.stringify(game)).cash,-1);
});
test('debt-season rollover sells the most valuable player at 60% and warns the board',()=>{
  const game=createGame(9001),own=game.clubs.find(c=>c.id===game.ownClubId)!;
  for(const p of own.squad) {
    p.age=20;p.potential=p.id===own.squad[0]!.id?95:45;
    ATTRIBUTES.forEach(key=>{p[key]=p.id===own.squad[0]!.id?95:45;});
    p.overall=overallRating(p);
  }
  const best=[...own.squad].sort((a,b)=>playerValue(b)-playerValue(a))[0]!;
  game.cash=-1_000_000;game.debtWarning=true;game.round=14;
  for(const league of game.leagues)for(const [i,row] of league.table.entries())Object.assign(row,{p:14,w:7,d:0,l:7,pts:21,gf:20-i,ga:10});
  const expected=Math.round(playerValue(best)*.6);
  for(const league of game.leagues) {
    // Give the user an unambiguous mid-table finish so prize money cannot clear debt.
    const row=league.table.find(r=>r.clubId===game.ownClubId);
    if(row)Object.assign(row,{pts:15,gf:10,ga:10});
  }
  rolloverSeason(game);
  const summary=game.summaries.at(-1)!;
  assert.equal(summary.forcedSaleAmount,expected);assert.equal(summary.debtWarning,true);
  assert.ok(summary.forcedSale?.includes(best.name));assert.ok(game.cash> -1_000_000+expected);
  assert.ok(game.clubs.some(c=>c.id!==own.id&&c.squad.some(p=>p.id===best.id)));
  assert.ok(own.squad.length>=18);
});
test('projected season balance includes remaining fixtures and a mid-table prize',()=>{
  const game=createGame();
  assert.equal(projectedSeasonEndBalance(game),game.cash+
    7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net)+prizeMoney(0,5));
});
test('quick sale accepts any eligible squad player at 60% and moves them to an AI club',()=>{
  const game=createGame(),own=game.clubs.find(c=>c.id===game.ownClubId)!,player=own.squad.find(p=>p.position==='GK')!;
  const value=Math.round(playerValue(player)*.6),result=quickSellPlayer(game,player.id);
  assert.equal(result.amount,value);assert.equal(game.cash,80000+value);
  assert.ok(!own.squad.some(p=>p.id===player.id));
  const buyer=game.clubs.find(c=>c.name===result.buyerName)!;
  assert.ok(buyer.squad.some(p=>p.id===player.id));assert.equal(buyer.squad.length,18);
});
test('every shot is a replayable chance and all score, SOT and possession totals reconcile',()=>{
  const [home,away]=benchmarkTeams(),clubs=[home,away];
  for(let seed=1;seed<=100;seed++) {
    const r=simulateMatch(home,away,seededRandom(seed));
    const active=clubs.map(c=>new Set(startingXI(c).map(p=>p.id)));
    for(const e of r.events) {
      const team=e.clubId===home.id?0:1;
      if(e.type==='sub') {
        assert.ok(active[team]!.has(e.replacedPlayerId!));
        active[team]!.delete(e.replacedPlayerId!);active[team]!.add(e.playerId);
      }else {
        assert.ok(active[team]!.has(e.playerId));
        if(e.type==='red')active[team]!.delete(e.playerId);
      }
      if(e.chance) {
        assert.equal(e.chance.attackerId,e.playerId);assert.equal(e.chance.outcome,e.type);
        assert.ok(e.minute>=1&&e.minute<=90);
        if(e.chance.assisterId)assert.ok(e.chance.assisterId!==e.playerId);
      } else assert.ok(!['goal','save','wide','blocked'].includes(e.type));
    }
    for(const [i,c] of clubs.entries()) {
      const chances=r.events.filter(e=>e.clubId===c.id&&e.chance);
      assert.equal(chances.length,i===0?r.homeShots:r.awayShots);
      assert.equal(chances.filter(e=>e.type==='goal').length,i===0?r.homeGoals:r.awayGoals);
      assert.equal(chances.filter(e=>e.type==='goal'||e.type==='save').length,i===0?r.homeSOT:r.awaySOT);
      const players=i===0?r.homePlayers:r.awayPlayers;
      assert.equal(players.reduce((s,p)=>s+p.goals,0),chances.filter(e=>e.type==='goal').length);
      assert.equal(players.reduce((s,p)=>s+p.assists,0),chances.filter(e=>e.type==='goal'&&e.assistId).length);
    }
    assert.equal(r.possessions!.home+r.possessions!.away,540);
    assert.equal(r.homePossession,Math.round(r.possessions!.home/540*100));
  }
});
test('AI recruitment changes roster membership, never surviving player ratings or attributes',()=>{
  const game=createGame(),club=game.clubs[1]!,before=JSON.parse(JSON.stringify(club.squad));
  recruitAiClub(game,club,gameRandom(game),2);
  assert.equal(club.squad.length,18);
  for(const p of club.squad) {
    const original=before.find((old:{id:number})=>old.id===p.id);
    if(original)assert.deepEqual(p,original);
  }
  assert.ok(club.squad.filter(p=>before.some((old:{id:number})=>old.id===p.id)).length>=15);
  assert.ok(game.aiTransfers!.length>0);
});
test('current style saves validate and reload without legacy tempo fields',()=>{
  const game=createGame(),raw=JSON.stringify(game),saved=JSON.parse(raw);
  assert.ok(saved.clubs.every((club:{style?:string;tempo?:string})=>
    ['Possession','Counter-attack','High press'].includes(club.style??'')&&!('tempo' in club)));
  assert.deepEqual(parseSave(raw),saved);
});
test('new chance data survives save/load and old v3 results without it still load',()=>{
  const game=createGame();playRound(game);
  const raw=JSON.stringify(game),loaded=parseSave(raw);
  assert.deepEqual(loaded,JSON.parse(raw));
  const old=JSON.parse(raw);
  delete old.aiTransfers;delete old.aiQualityTargets;
  for(const r of [old.lastMatch,...old.lastRound]){
    delete r.possessions;for(const e of r.events){delete e.chance;delete e.replacedPlayerId;}
  }
  assert.doesNotThrow(()=>parseSave(JSON.stringify(old)));
  const legacyV3=JSON.parse(raw);
  const legacyTempos=['Defensive','Balanced','Attacking'] as const;
  legacyV3.clubs=legacyV3.clubs.map((club:{style:string;[key:string]:unknown},index:number)=>{
    const {style,...rest}=club;
    return {...rest,tempo:legacyTempos[index%legacyTempos.length]};
  });
  delete legacyV3.debtWarning;
  legacyV3.version=3;
  legacyV3.aiTransfers=legacyV3.aiTransfers.filter((item:{reason:string})=>item.reason!=='market');
  delete legacyV3.facilities;
  for(const s of legacyV3.summaries) {
    delete s.prizeMoney;delete s.promotionBonus;delete s.debtWarning;delete s.forcedSale;delete s.forcedSaleAmount;
  }
  const migrated=parseSave(JSON.stringify(legacyV3));
  const styleFromTempo={Defensive:'High press',Balanced:'Possession',Attacking:'Counter-attack'} as const;
  assert.deepEqual(migrated.clubs.map(club=>club.style),
    legacyV3.clubs.map((club:{tempo:keyof typeof styleFromTempo})=>styleFromTempo[club.tempo]));
});
