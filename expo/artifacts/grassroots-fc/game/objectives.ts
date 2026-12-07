import type { GameState, MatchResult, ObjectiveReview, SeasonObjective, SeasonObjectives, SideObjectiveKind } from './types';
import { choose, seededRandom } from './random';
import { sortedTable, divisionState } from './league';
import { matchdayBudget } from './finances';
import { accessCapacity, desiredAttendance, hasFacility, stadiumCapacity } from './progression';

const ACADEMY_APPEARANCES=5;
const POSITIVE_CASH_ROUNDS=14;
const STADIUM_FILL_TARGET=5;
const STADIUM_FILL_THRESHOLD=.85;
const YOUNG_SIGNINGS=1;
const CLEAN_SHEETS=4;

function squadRating(club:GameState['clubs'][number]):number {
  return club.squad.reduce((sum,player)=>sum+player.overall,0)/Math.max(1,club.squad.length);
}

export function currentClubPosition(game:GameState):number {
  const index=sortedTable(divisionState(game).table).findIndex(row=>row.clubId===game.ownClubId);
  return index<0?8:index+1;
}

function mainObjective(game:GameState):SeasonObjective {
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const ranked=game.clubs.filter(club=>club.division===game.division)
    .sort((a,b)=>squadRating(b)-squadRating(a)||a.id.localeCompare(b.id));
  const expectedRank=ranked.findIndex(club=>club.id===own.id)+1;
  if(expectedRank===1) return {id:'league-title',kind:'position',title:'Win the league title',target:1,progress:currentClubPosition(game),completed:false};
  if(expectedRank===2) {
    const title=game.division<2?'Earn promotion':'Finish in the top two';
    return {id:'promotion-or-top-two',kind:'position',title,target:2,progress:currentClubPosition(game),completed:false};
  }
  if(expectedRank<=5) return {id:'top-half',kind:'position',title:'Finish in the top half',target:4,progress:currentClubPosition(game),completed:false};
  return {
    id:'avoid-bottom-two',kind:'position',
    title:game.division===0?'Finish 6th or higher':'Avoid the bottom two',
    target:6,progress:currentClubPosition(game),completed:false,
  };
}

function sideObjectivePool(game:GameState):SeasonObjective[] {
  const goals:SeasonObjective[]=[
    {id:'positive-cash',kind:'positive_cash',title:'Keep positive cash all season',target:POSITIVE_CASH_ROUNDS,progress:0,completed:false},
    {id:'young-signings',kind:'young_signings',title:'Sign a player aged 21 or younger',target:YOUNG_SIGNINGS,progress:0,completed:false},
    {id:'clean-sheets',kind:'clean_sheets',title:'Keep 4 clean sheets',target:CLEAN_SHEETS,progress:0,completed:false},
  ];
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const accessibleCapacity=Math.min(stadiumCapacity(game),accessCapacity(game));
  if(desiredAttendance(own.fanInterest)/accessibleCapacity>=STADIUM_FILL_THRESHOLD)goals.push({
    id:'stadium-occupancy',kind:'stadium_occupancy',title:'Fill 85% of accessible seats in 5 home matches',
    target:STADIUM_FILL_TARGET,progress:0,completed:false,
  });
  if(hasFacility(game,'academy')) goals.push({
    id:'academy-appearances',kind:'academy_appearances',
    title:`Give academy graduates ${ACADEMY_APPEARANCES} appearances`,
    target:ACADEMY_APPEARANCES,progress:0,completed:false,
  });
  return goals;
}

export function assignSeasonObjectives(game:GameState):SeasonObjectives {
  const seed=(game.rng^Math.imul(game.season,0x9e3779b1)^game.division^game.ownClubId.length)>>>0;
  const rng=seededRandom(seed||1);
  return {season:game.season,main:mainObjective(game),side:choose(rng,sideObjectivePool(game))};
}

function syncCompletion(objective:SeasonObjective):void {
  objective.progress=Math.max(0,Math.min(objective.target,objective.progress));
  objective.completed=objective.progress>=objective.target;
}

export function recordYoungSigning(game:GameState,age:number):void {
  const objectives=game.objectives;
  if(objectives.season!==game.season||objectives.side.kind!=='young_signings'||age>21)return;
  objectives.side.progress++;
  syncCompletion(objectives.side);
}

export function updateSeasonObjectiveAfterRound(game:GameState,result:MatchResult):void {
  const objectives=game.objectives;
  if(objectives.season!==game.season)throw new Error('Season objectives do not match the active season.');
  objectives.main.progress=currentClubPosition(game);
  objectives.main.completed=objectives.main.progress<=objectives.main.target;

  const side=objectives.side,ownId=game.ownClubId;
  switch(side.kind) {
    case 'positive_cash':
      if(game.cash>=0)side.progress++;
      break;
    case 'stadium_occupancy':
      if(result.homeId===ownId) {
        const own=game.clubs.find(club=>club.id===ownId)!;
        const capacity=Math.max(1,Math.min(stadiumCapacity(game),accessCapacity(game)));
        if(matchdayBudget(game,true).attendance/capacity>=STADIUM_FILL_THRESHOLD)side.progress++;
      }
      break;
    case 'academy_appearances': {
      const club=game.clubs.find(item=>item.id===ownId)!;
      const stats=result.homeId===ownId?result.homePlayers:result.awayPlayers;
      side.progress+=stats.filter(stat=>club.squad.some(player=>player.id===stat.playerId&&player.academyGraduate)).length;
      break;
    }
    case 'clean_sheets': {
      const conceded=result.homeId===ownId?result.awayGoals:result.homeGoals;
      if(conceded===0)side.progress++;
      break;
    }
    case 'young_signings':
      break;
  }
  syncCompletion(side);
}

export function typicalSeasonIncome(game:GameState):number {
  const home=matchdayBudget(game,true),away=matchdayBudget(game,false);
  return 7*(home.tickets+home.sponsorship+home.store+away.tickets+away.sponsorship+away.store);
}

function roundedBonus(income:number,rate:number):number {
  return Math.round(income*rate/1000)*1000;
}

export function settleSeasonObjectives(game:GameState,finalPosition:number):ObjectiveReview {
  const objectives=game.objectives;
  if(objectives.season!==game.season)throw new Error('Season objectives do not match the ending season.');
  const main={...objectives.main,progress:finalPosition,completed:finalPosition<=objectives.main.target};
  const side={...objectives.side,completed:objectives.side.progress>=objectives.side.target};
  const income=typicalSeasonIncome(game);
  const baseMainReward=roundedBonus(income,.05);
  const mainCashReward=main.completed
    ?baseMainReward*(main.target-finalPosition>=3?2:1)
    :0;
  const sideCashReward=side.completed?roundedBonus(income,.02):0;
  const requestedMainFanChange=main.completed?5:-5;
  const requestedSideFanChange=side.completed?2:0;
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const afterMain=Math.max(0,Math.min(100,own.fanInterest+requestedMainFanChange));
  const mainFanChange=afterMain-own.fanInterest;
  const afterSide=Math.max(0,Math.min(100,afterMain+requestedSideFanChange));
  const sideFanChange=afterSide-afterMain;
  own.fanInterest=afterSide;
  game.cash+=mainCashReward+sideCashReward;
  if(mainCashReward)game.ledger.push({
    season:game.season,round:14,
    description:`Board objective reward: ${main.title}${main.target-finalPosition>=3?' · doubled':''}`,
    amount:mainCashReward,
  });
  if(sideCashReward)game.ledger.push({
    season:game.season,round:14,description:`Side objective reward: ${side.title}`,amount:sideCashReward,
  });
  return {main,side,mainCashReward,mainFanChange,sideCashReward,sideFanChange};
}

export function sideObjectiveKinds(game:GameState):SideObjectiveKind[] {
  return sideObjectivePool(game).map(objective=>objective.kind as SideObjectiveKind);
}
