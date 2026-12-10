import type { Club, GameState, HalfTimeChoices, LegacyGameState, LegacyPlayer, MatchResult, PreMatchChoices, Random, SeasonTotals } from './types';
import { gameRandom, seededRandom, clamp, choose, integer } from './random';
import { agePlayer, averageAge, createPlayer, potentialRangeWidth, POSITIONS, SQUAD_COUNTS } from './players';
import { autoLineup, available, FORMATIONS } from './lineup';
import { applyTableResult, countMatch, divisionState, emptyMatchTotals, sortedTable, prizeMoney, promotionBonus } from './league';
import { applyHalftimeSubstitutions, simulateFirstHalf, simulateMatch, simulateSecondHalf } from './sim';
import { applyFinances, STARTING_CASH } from './finances';
import {
  buildFacility as buildProgressionFacility, desiredAttendance, hasFacility, migrateLegacyDevelopment,
  stadiumCapacity, stadiumTier, stadiumHomeBonus,
} from './progression';
import { refreshMarket, tickOffers, transferPlayerToAi } from './transfers';
import { CLUB_NAMES, clubSnapshot, freshLeagues, generateClub, recruitAiClub } from './world';
import { playerValue } from './players';
import { assignSeasonObjectives, settleSeasonObjectives, updateSeasonObjectiveAfterRound } from './objectives';
import { MAX_MATCH_SUBSTITUTIONS } from './constants';
import { createPlayerContract, defaultContractLength, refreshSquadRoles, weeklyWageForOverall } from './contracts';
import {
  advanceTransferMarket, resolvePreContractsAtRollover, transferWindow,
} from './transferMarket';
import { recordPlayerSeasonStats } from './playerStats';
import {
  assertAcademyAgeLimitResolved, createAcademyState, generateAcademyIntake,
  recordLoanRound, releaseUndecidedAcademyCandidates, rolloverAcademy,
} from './academy';

export const emptyTotals=():SeasonTotals=>({...emptyMatchTotals(),operatingNet:0,totalIncome:0,totalWages:0});
export const ownClub=(game:GameState) => game.clubs.find(c=>c.id===game.ownClubId)!;
export function buildFacility(game:GameState,id:string):number {
  const cost=buildProgressionFacility(game,id);
  if(id==='academy')generateAcademyIntake(game,gameRandom(game));
  return cost;
}
export function createGame(seed=20261202):GameState {
  const game:GameState={
  version:5,rng:seed>>>0||1,nextId:1,ownClubId:'club-0',clubs:[],season:1,round:0,division:0,cash:STARTING_CASH,
    progressIndex:0,facilities:[],leagues:[],market:[],listings:[],freeAgents:[],shortlist:[],
    transferBids:[],incomingBids:[],preContracts:[],
    ledger:[],lastMatch:null,lastRound:[],summaries:[],totals:emptyTotals(),
    debtWarning:false,academy:createAcademyState(),
    objectives:{
      season:1,
      main:{id:'initial',kind:'position',title:'',target:8,progress:8,completed:true},
      side:{id:'initial',kind:'clean_sheets',title:'',target:1,progress:0,completed:false},
    },
  };
  const rng=gameRandom(game);
  game.clubs=CLUB_NAMES.map((_,i)=>generateClub(game,rng,i,Math.floor(i/8)));
  game.aiQualityTargets=[0,1,2].map(d=>{
    const players=game.clubs.filter(c=>c.division===d&&c.id!==game.ownClubId).flatMap(c=>c.squad);
    return players.reduce((s,p)=>s+p.overall,0)/players.length;
  });
  game.aiTransfers=[];
  game.leagues=freshLeagues(game.clubs);
  refreshMarket(game,rng);
  advanceTransferMarket(game,rng);
  game.objectives=assignSeasonObjectives(game);
  return game;
}
function applyPlayerAfterMatch(game:GameState,club:Club,result:MatchResult,rng:Random,trackSeasonStats=true):void {
  const stats=club.id===result.homeId?result.homePlayers:result.awayPlayers;
  if(trackSeasonStats)recordPlayerSeasonStats(game,club,result);
  const newlyInjured=new Set(result.events.filter(event=>event.type==='injury'&&event.clubId===club.id&&event.minute<90).map(event=>event.playerId));
  const medical=club.id===game.ownClubId&&hasFacility(game,'medical');
  for(const p of club.squad) {
    p.ban=Math.max(0,p.ban-1);
    p.injury=newlyInjured.has(p.id)?Math.max(p.injury,integer(rng,1,medical?1:4)):Math.max(0,p.injury-1);
    if(newlyInjured.has(p.id)) {
      const event=result.events.find(item=>item.type==='injury'&&item.clubId===club.id&&item.playerId===p.id);
      if(event)event.text=`${p.name} injured: out for ${p.injury} matches.`;
    }
    const s=stats.find(s=>s.playerId===p.id);
    if(!s) continue;
    p.history=[...p.history,s.rating].slice(-5);
    if(s.red) p.ban=1;
    const lateRisk=club.id===result.homeId?(result.homeLateInjuryRisk??0):(result.awayLateInjuryRisk??0);
    if(!newlyInjured.has(p.id)&&rng()<(.035+lateRisk)*(medical?.34:1)) {
      p.injury=integer(rng,1,medical?1:4);
        result.events.push({minute:90,type:'injury',clubId:club.id,playerId:p.id,playerName:p.name,
          text:`${p.name} injured: out for ${p.injury} matches.`});
    }
  }
  const scored=club.id===result.homeId?result.homeGoals:result.awayGoals;
  const conceded=club.id===result.homeId?result.awayGoals:result.homeGoals;
  const offices=club.id===game.ownClubId&&hasFacility(game,'clubOffices');
  club.fanInterest=clamp(club.fanInterest+(scored>conceded?2:scored<conceded?-2:0)+(50-club.fanInterest)*.08+(offices?.3:0),0,100);
  // Keep a valid selection where possible; unavailable slots are replaced, never fielded.
  const replacement=autoLineup(club),used=new Set<number>();
  club.lineup=club.lineup.length===11?club.lineup:replacement;
  club.lineup=club.lineup.map((id,i)=>{
    const p=club.squad.find(p=>p.id===id);
    if(p&&p.ban===0&&p.injury===0&&!used.has(p.id)) {used.add(p.id);return id;}
    const candidate=replacement[i];
    if(candidate!=null&&!used.has(candidate)) {used.add(candidate);return candidate;}
    return null;
  });
}
function restorePreMatchChoices(game:GameState,choices:PreMatchChoices):void {
  const club=game.clubs.find(candidate=>candidate.id===choices.clubId);
  if(!club)return;
  club.formation=choices.formation;
  club.style=choices.style;
  const used=new Set<number>();
  club.lineup=FORMATIONS[club.formation].map((position,index)=>{
    const selectedId=choices.lineup[index];
    const selected=selectedId===null||selectedId===undefined
      ?undefined
      :club.squad.find(player=>player.id===selectedId);
    if(selected&&available(selected)&&selected.position===position&&!used.has(selected.id)) {
      used.add(selected.id);
      return selected.id;
    }
    const replacement=club.squad.filter(player=>available(player)&&player.position===position&&!used.has(player.id))
      .sort((a,b)=>b.overall-a.overall||a.id-b.id)[0];
    if(replacement)used.add(replacement.id);
    return replacement?.id??null;
  });
}
export function beginRoundToHalfTime(game:GameState):void {
  if(game.pendingRound)throw new Error('A match is already waiting for its half-time decision.');
  if(game.round===0) {
    assertAcademyAgeLimitResolved(game);
    releaseUndecidedAcademyCandidates(game);
  }
  const rng=gameRandom(game),before:MatchResult[]=[];
  for(const league of game.leagues)for(const fixture of league.schedule[game.round]!) {
    const home=game.clubs.find(club=>club.id===fixture.homeId)!,away=game.clubs.find(club=>club.id===fixture.awayId)!;
    if(home.id===game.ownClubId||away.id===game.ownClubId) {
      let bonus=0;
      if(home.id===game.ownClubId) {
        const fill=Math.min(1,desiredAttendance(home.fanInterest)/stadiumCapacity(game));
        bonus=stadiumHomeBonus(fill,stadiumTier(game));
      }
      const match=simulateFirstHalf(home,away,rng,bonus);
      const own=ownClub(game);
      const originalChoices:PreMatchChoices={
        clubId:game.ownClubId,formation:own.formation,style:own.style,lineup:[...own.lineup],
      };
      game.pendingRound={stage:'firstHalfPlayback',before,match,originalChoices};
      return;
    }
    const result=simulateMatch(home,away,rng);
    applyPlayerAfterMatch(game,home,result,rng);
    applyPlayerAfterMatch(game,away,result,rng);
    before.push(result);
  }
  throw new Error('No player-club fixture was found in this round.');
}
export function markHalfTimeReached(game:GameState):void {
  if(game.pendingRound)game.pendingRound.stage='halftime';
}
function fixturesForRound(game:GameState):{league:GameState['leagues'][number];fixture:GameState['leagues'][number]['schedule'][number][number]}[] {
  return game.leagues.flatMap(league=>league.schedule[game.round]!.map(fixture=>({league,fixture})));
}
export function finishHalfTimeRound(game:GameState,choices:HalfTimeChoices={}):void {
  const pending=game.pendingRound;
  if(!pending)throw new Error('There is no match waiting at half-time.');
  if(pending.stage!=='halftime')throw new Error('The first half must finish before the second half begins.');
  const rng=gameRandom(game),own=ownClub(game);
  if(choices.formation)own.formation=choices.formation;
  if(choices.style)own.style=choices.style;
  const substitutions=choices.substitutions??[];
  if(substitutions.length>MAX_MATCH_SUBSTITUTIONS)throw new Error(`A team may make at most ${MAX_MATCH_SUBSTITUTIONS} substitutions.`);
  applyHalftimeSubstitutions(own,pending.match,substitutions);
  for(const change of substitutions) {
    own.lineup=own.lineup.map(id=>id===change.outId?change.inId:id);
  }
  const allFixtures=fixturesForRound(game);
  const ownIndex=allFixtures.findIndex(({fixture})=>
    (fixture.homeId===pending.match.homeId&&fixture.awayId===pending.match.awayId));
  if(ownIndex<0||ownIndex!==pending.before.length)throw new Error('Saved half-time fixture order is invalid.');
  const home=game.clubs.find(club=>club.id===pending.match.homeId)!,away=game.clubs.find(club=>club.id===pending.match.awayId)!;
  const ownResult=simulateSecondHalf(home,away,rng,pending.match);
  const results=[...pending.before,ownResult];
  applyPlayerAfterMatch(game,home,ownResult,rng);
  applyPlayerAfterMatch(game,away,ownResult,rng);
  if(pending.originalChoices)restorePreMatchChoices(game,pending.originalChoices);
  for(let i=ownIndex+1;i<allFixtures.length;i++) {
    const {fixture}=allFixtures[i]!;
    const nextHome=game.clubs.find(club=>club.id===fixture.homeId)!,nextAway=game.clubs.find(club=>club.id===fixture.awayId)!;
    const result=simulateMatch(nextHome,nextAway,rng);
    results.push(result);
    applyPlayerAfterMatch(game,nextHome,result,rng);
    applyPlayerAfterMatch(game,nextAway,result,rng);
  }
  recordLoanRound(game,rng);
  for(let i=0;i<allFixtures.length;i++) {
    const {league}=allFixtures[i]!,result=results[i]!;
    applyTableResult(league.table,result);
    countMatch(game.totals,result);countMatch(league.totals,result);
  }
  game.lastRound=results;game.lastMatch=ownResult;
  delete game.pendingRound;
  applyFinances(game,ownResult.homeId===game.ownClubId);
  updateSeasonObjectiveAfterRound(game,ownResult);
  if(game.cash<0)game.debtWarning=true;
  refreshMarket(game,rng);tickOffers(game,rng);
  game.round++;
  if(transferWindow(game))tickOffers(game,rng);
  advanceTransferMarket(game,rng);
  if(game.round===14)rolloverSeason(game);
}
export function playRound(game:GameState,deferRollover=false):void {
  if(game.pendingRound)throw new Error('Finish the current half-time decision before playing another round.');
  if(game.round===0) {
    assertAcademyAgeLimitResolved(game);
    releaseUndecidedAcademyCandidates(game);
  }
  const rng=gameRandom(game);
  const results:MatchResult[]=[];
  for(const league of game.leagues) for(const fixture of league.schedule[game.round]!) {
    const home=game.clubs.find(c=>c.id===fixture.homeId)!,away=game.clubs.find(c=>c.id===fixture.awayId)!;
    // Base venue advantage is already in the simulator. Ground upgrades add a modest bonus.
    let bonus=0;
    if(home.id===game.ownClubId) {
      const fill=Math.min(1,desiredAttendance(home.fanInterest)/stadiumCapacity(game));
      bonus=stadiumHomeBonus(fill,stadiumTier(game));
    }
    const result=simulateMatch(home,away,rng,bonus);
    results.push(result); applyTableResult(league.table,result);
    applyPlayerAfterMatch(game,home,result,rng); applyPlayerAfterMatch(game,away,result,rng);
    countMatch(game.totals,result);countMatch(league.totals,result);
  }
  recordLoanRound(game,rng);
  game.lastRound=results;
  game.lastMatch=results.find(r=>r.homeId===game.ownClubId||r.awayId===game.ownClubId)!;
  applyFinances(game,game.lastMatch.homeId===game.ownClubId);
  updateSeasonObjectiveAfterRound(game,game.lastMatch);
  if(game.cash<0) game.debtWarning=true;
  refreshMarket(game,rng); tickOffers(game,rng);
  game.round++;
  if(transferWindow(game))tickOffers(game,rng);
  advanceTransferMarket(game,rng);
  if(game.round===14&&!deferRollover) rolloverSeason(game);
}
export function rolloverSeason(game:GameState):void {
  if(game.round!==14||game.leagues.some(l=>l.table.some(t=>t.p!==14))) throw new Error('Finish all 14 rounds in all three divisions before season rollover.');
  const rng=gameRandom(game), rankings=game.leagues.map(l=>sortedTable(l.table));
  const position=rankings[game.division]!.findIndex(t=>t.clubId===game.ownClubId)+1;
  const oldDivision=game.division;
  const objectiveReview=settleSeasonObjectives(game,position);
  const aiClubs=game.clubs.filter(c=>c.id!==game.ownClubId).map(clubSnapshot);
  const topAiClubs=rankings[oldDivision]!.filter(row=>row.clubId!==game.ownClubId).slice(0,3).map(row=>clubSnapshot(game.clubs.find(c=>c.id===row.clubId)!));
  const divisionStats=game.leagues.map(l=>({division:l.division,games:l.totals.games,goals:l.totals.goals}));
  // Calculate every move from the completed tables before applying any moves.
  // Clubs move at most one level; the middle division cannot cascade.
  const moves=new Map<string,number>();
  for(let lower=0;lower<2;lower++) {
    rankings[lower]!.slice(0,2).forEach(row=>moves.set(row.clubId,lower+1));
    rankings[lower+1]!.slice(-2).forEach(row=>moves.set(row.clubId,lower));
  }
  const newDivision=moves.get(game.ownClubId)??oldDivision;
  const seasonDebtWarning=Boolean(game.debtWarning)||game.cash<0;
  const prize=prizeMoney(oldDivision,position),promotion=promotionBonus(newDivision);
  game.cash+=prize+promotion;
  if(prize)game.ledger.push({season:game.season,round:14,description:`Division prize · ${position}${position===1?'st':position===2?'nd':position===3?'rd':'th'}`,amount:prize});
  if(promotion)game.ledger.push({season:game.season,round:14,description:'Promotion bonus',amount:promotion});
  let retired=0;
  const loanedFirstTeamIds=new Set(game.academy.loans.filter(loan=>loan.source==='first_team').map(loan=>loan.playerId));
  rolloverAcademy(game,rng);
  for(const club of game.clubs) {
    const training=club.id===game.ownClubId?Number(hasFacility(game,'trainingPitch'))+Number(hasFacility(game,'indoorTraining')):0;
    const potentialWidth=club.id===game.ownClubId
      ?(player:typeof club.squad[number])=>potentialRangeWidth(player.age+1,hasFacility(game,'scouting'))
      :undefined;
    const retirees=club.squad.filter(p=>agePlayer(
      p,rng,training,loanedFirstTeamIds.has(p.id)?'none':'normal',potentialWidth?.(p),
    ));
    retired+=retirees.length;
    club.squad=club.squad.filter(p=>!retirees.includes(p));
    const nextDivision=moves.get(club.id)??club.division;
    const retained:typeof club.squad=[];
    for(const player of club.squad) {
      const preContracted=game.preContracts.some(entry=>entry.playerId===player.id&&entry.fromClubId===club.id&&entry.season===game.season);
      if(player.contract.endSeason>game.season||preContracted) {retained.push(player);continue;}
      const goodAiPlayer=club.id!==game.ownClubId&&
        player.overall>=(game.aiQualityTargets?.[nextDivision]??player.overall)-3;
      const aiRenews=club.id!==game.ownClubId&&rng()<(goodAiPlayer ? .88 : .3);
      if(aiRenews) {
        const length=defaultContractLength(player.age,player.overall);
        player.contract=createPlayerContract(player,game.season+1,nextDivision,{
          weeklyWage:Math.round(Math.max(player.contract.weeklyWage,weeklyWageForOverall(player.overall,nextDivision))*1.03),
          role:player.contract.role,length,
        });
        retained.push(player);
      } else {
        player.onLoan=false;
        player.contract.leaveAtExpiry=false;
        game.freeAgents.push(player);
      }
    }
    club.squad=retained;
    if(club.id!==game.ownClubId) {
      recruitAiClub(game,club,rng,moves.get(club.id)??club.division);
      continue;
    }
    if(club.id===game.ownClubId) {
      for(const p of retirees) game.ledger.push({season:game.season,round:14,description:`${p.name} retired at ${p.age}`,amount:0});
      game.listings=game.listings.filter(l=>club.squad.some(p=>p.id===l.playerId));
    }
    // Every club has a basic intake after retirements. Free replacements prevent
    // a no-action career becoming unplayable; wages still apply. No wholesale reset.
    for(const pos of POSITIONS) {
      const required={GK:2,DEF:5,MID:4,FWD:3}[pos];
      while(club.squad.filter(p=>p.position===pos).length<required) {
        const occupied=club.id===game.ownClubId
          ?[...club.squad,...game.academy.players,...game.academy.candidates]
          :club.squad;
        const p=createPlayer(rng,game.nextId++,pos,true,occupied);
        p.joinedSeason=game.season+1;
        p.contract=createPlayerContract(p,game.season+1,nextDivision);
        club.squad.push(p);
        if(club.id===game.ownClubId) game.ledger.push({season:game.season,round:14,description:`Free youth replacement: ${p.name}`,amount:0});
      }
    }
    while(club.squad.length<18) {
      const pos=POSITIONS.find(pos=>club.squad.filter(p=>p.position===pos).length<SQUAD_COUNTS[pos])??'MID';
      const occupied=club.id===game.ownClubId
        ?[...club.squad,...game.academy.players,...game.academy.candidates]
        :club.squad;
      const p=createPlayer(rng,game.nextId++,pos,true,occupied);
      p.joinedSeason=game.season+1;
      p.contract=createPlayerContract(p,game.season+1,nextDivision);club.squad.push(p);
      if(club.id===game.ownClubId) game.ledger.push({season:game.season,round:14,description:`Free youth replacement: ${p.name}`,amount:0});
    }
    club.lineup=autoLineup(club);
  }
  resolvePreContractsAtRollover(game,moves);
  let forcedSale:string|null=null,forcedSaleAmount=0;
  if(game.cash<0) {
    const own=ownClub(game),mostValuable=[...own.squad].sort((a,b)=>playerValue(b)-playerValue(a)||a.id-b.id)[0];
    if(mostValuable) {
      const sale=transferPlayerToAi(game,mostValuable.id,'board');
      forcedSaleAmount=sale.amount;
      forcedSale=`${sale.playerName} → ${sale.buyerName} (£${sale.amount.toLocaleString('en-GB')})`;
      // Keep the first-team positional cover playable without a game-over state.
      for(const pos of POSITIONS) {
        const minimum={GK:2,DEF:5,MID:4,FWD:3}[pos];
        while(own.squad.filter(p=>p.position===pos).length<minimum) {
          const occupied=[...own.squad,...game.academy.players,...game.academy.candidates];
          const player=createPlayer(rng,game.nextId++,pos,true,occupied);
          player.joinedSeason=game.season+1;
          player.contract=createPlayerContract(player,game.season+1,newDivision);
          own.squad.push(player);
        }
      }
        while(own.squad.length<18) {
          const occupied=[...own.squad,...game.academy.players,...game.academy.candidates];
          const player=createPlayer(rng,game.nextId++,'MID',true,occupied);
          player.joinedSeason=game.season+1;
          player.contract=createPlayerContract(player,game.season+1,newDivision);
          own.squad.push(player);
      }
      own.lineup=autoLineup(own);
    }
    refreshSquadRoles(ownClub(game));
  }
  const average=averageAge(ownClub(game).squad),clubOverall=clubSnapshot(ownClub(game)).overall;
  game.summaries.push({
    season:game.season,division:oldDivision,position,cash:game.cash,averageAge:average,...game.totals,topAiClubs,aiClubs,divisionStats,
    retired,clubOverall,prizeMoney:prize,promotionBonus:promotion,debtWarning:seasonDebtWarning,forcedSale,forcedSaleAmount,objectiveReview,
    outcome:newDivision>oldDivision?'Promoted':newDivision<oldDivision?'Relegated':'Stayed in division',
  });
  game.division=newDivision;game.season++;game.round=0;game.totals=emptyTotals();
  game.clubs.forEach(club=>{club.division=moves.get(club.id)??club.division;});
  game.debtWarning=false;
  game.leagues=freshLeagues(game.clubs);
  // Unsigned market players are not persistent club members; renew the market annually.
  game.market=[];refreshMarket(game,rng);
  generateAcademyIntake(game,rng);
  game.objectives=assignSeasonObjectives(game);
  advanceTransferMarket(game,rng);
}

/** Preserve the existing eight-club career; add only the missing world divisions.
 * Historical seasons stay explicitly partial: no invented retrospective AI rankings.
 */
export function migrateLegacyGame(old:LegacyGameState):GameState {
  const {table,schedule,market,...rest}=old;
  const development=migrateLegacyDevelopment(old.progressIndex);
  const finance=(season:number)=>{
    const ledger=old.ledger.filter(e=>e.season===season);
    const totalWages=-ledger.filter(e=>e.description==='Matchday wages').reduce((s,e)=>s+e.amount,0);
    const totalIncome=ledger.filter(e=>['Home ticket receipts','Away allocation','Sponsorship & commercial','Club Store'].includes(e.description)).reduce((s,e)=>s+e.amount,0);
    return {totalIncome,totalWages};
  };
  const game:GameState={...rest,...development,version:5,clubs:[],leagues:[],freeAgents:[],shortlist:[],
    transferBids:[],incomingBids:[],preContracts:[],
    market:market.map(item=>({...item,player:{
      ...item.player,contract:item.player.contract??createPlayerContract(item.player,old.season,old.division),
      seasonStats:item.player.seasonStats??[],
    }})),
    academy:createAcademyState(development.facilities.includes('academy')?1:0),
    totals:{...old.totals,...finance(old.season)},
    objectives:{
      season:old.season,
      main:{id:'initial',kind:'position',title:'',target:8,progress:8,completed:true},
      side:{id:'initial',kind:'clean_sheets',title:'',target:1,progress:0,completed:false},
    },
    summaries:old.summaries.map(s=>({...s,...finance(s.season),topAiClubs:[],aiClubs:[],divisionStats:[{division:s.division,games:s.games,goals:s.goals}],
      prizeMoney:0,promotionBonus:0,debtWarning:false,forcedSale:null,forcedSaleAmount:0})),
  };
  const styleFromTempo={Defensive:'High press',Balanced:'Possession',Attacking:'Counter-attack'} as const;
  game.clubs=old.clubs.map(club=>{
    const {tempo,...rest}=club;
    const next={...rest,division:old.division,style:styleFromTempo[tempo],
      squad:club.squad.map((player:LegacyPlayer)=>({
        ...player,contract:player.contract??createPlayerContract(player,old.season,old.division),
        seasonStats:player.seasonStats??[],
      }))};
    return next;
  });
  game.debtWarning=false;
  const rng=seededRandom((old.rng^0x6a09e667)>>>0);
  const missing=[0,1,2].filter(d=>d!==old.division);
  for(let i=8;i<24;i++) game.clubs.push(generateClub(game,rng,i,missing[Math.floor((i-8)/8)]!));
  game.leagues=freshLeagues(game.clubs);
  const own=divisionState(game);own.table=table;own.schedule=schedule;own.totals={...emptyMatchTotals(),...old.totals};
  // Catch the two added divisions up to the saved round with the normal simulator.
  // The original clubs, table, cash and stored career RNG are untouched.
  for(let round=0;round<old.round;round++) for(const league of game.leagues.filter(l=>l.division!==old.division)) {
    for(const f of league.schedule[round]!) {
      const home=game.clubs.find(c=>c.id===f.homeId)!,away=game.clubs.find(c=>c.id===f.awayId)!;
      const result=simulateMatch(home,away,rng);
      applyTableResult(league.table,result);countMatch(league.totals,result);countMatch(game.totals,result);
      applyPlayerAfterMatch(game,home,result,rng,false);applyPlayerAfterMatch(game,away,result,rng,false);
    }
  }
  game.listings=game.listings.map(listing=>{
    const listed=ownClub(game).squad.find(player=>player.id===listing.playerId);
    return {...listing,askingPrice:listing.askingPrice??(listed?playerValue(listed):0)};
  });
  return game;
}
