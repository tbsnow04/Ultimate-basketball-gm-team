import type {
  ChanceType, Club, MatchEngineState, MatchEvent, MatchResult, Player, PlayerMatchStats, Position, Random,
} from './types';
import { choose, clamp, integer } from './random';
import { available, startingXI } from './lineup';
import { tacticalEffects, tacticalProfile } from './tactics';
import { MAX_MATCH_SUBSTITUTIONS } from './constants';

// Formation changes chance creation AND defensive exposure, not a team's stored OVR.
const CHANCE:Record<ChanceType,{weight:number;conversion:number}> = {
  open_play:{weight:52,conversion:1},
  through_ball:{weight:20,conversion:1.32},
  cross:{weight:18,conversion:.80},
  set_piece:{weight:5,conversion:.52},
  counter_attack:{weight:5,conversion:1.18},
  pressing_turnover:{weight:5,conversion:.92},
};
function weighted<T>(rng:Random,items:readonly T[],weight:(item:T)=>number):T {
  let roll=rng()*items.reduce((sum,item)=>sum+weight(item),0);
  for(const item of items) {roll-=weight(item);if(roll<0)return item;}
  return items[items.length-1]!;
}
const mean=(players:Player[],fallback=0)=>players.length?players.reduce((sum,p)=>sum+p.overall,0)/players.length:fallback;
function units(players:Player[]) {
  const forwards=players.filter(p=>p.position==='FWD'),midfielders=players.filter(p=>p.position==='MID');
  const defenders=players.filter(p=>p.position==='DEF'),keeper=players.find(p=>p.position==='GK');
  return {
    attack:(.65*mean(forwards)+.35*mean(midfielders))*players.length/11,
    defence:(.75*mean(defenders)+.25*(keeper?.overall??20))*players.length/11,
    keeper,
  };
}
const emptyStats=(playerId:number):PlayerMatchStats=>({playerId,goals:0,assists:0,yellow:0,red:false,rating:6});
type Side='home'|'away';
const sideName=(team:number):Side=>team===0?'home':'away';
// Emergency cover prefers the nearest playing line, then the highest-rated player there.
const emergencyPositionOrder:Record<Position,Position[]>={
  GK:['DEF','MID','FWD'],
  DEF:['MID','FWD','GK'],
  MID:['FWD','DEF','GK'],
  FWD:['MID','DEF','GK'],
};

export function bestAvailableInjuryReplacement(club:Club,injured:Player,usedPlayerIds:readonly number[]):Player|undefined {
  const used=new Set([...usedPlayerIds,injured.id]);
  const candidates=club.squad.filter(player=>available(player)&&!used.has(player.id));
  const byQuality=(a:Player,b:Player)=>b.overall-a.overall||a.id-b.id;
  const samePosition=candidates.filter(player=>player.position===injured.position).sort(byQuality);
  if(samePosition.length)return samePosition[0];
  const fallbackOrder=emergencyPositionOrder[injured.position];
  return candidates.sort((a,b)=>
    fallbackOrder.indexOf(a.position)-fallbackOrder.indexOf(b.position)||byQuality(a,b),
  )[0];
}

export function createMatchEngineState(home:Club,away:Club,homeBonus=0):MatchEngineState {
  const homeXI=startingXI(home),awayXI=startingXI(away);
  return {
    homeId:home.id,awayId:away.id,homeBonus,nextMinute:1,
    activePlayerIds:{home:homeXI.map(player=>player.id),away:awayXI.map(player=>player.id)},
    usedPlayerIds:{home:homeXI.map(player=>player.id),away:awayXI.map(player=>player.id)},
    playerStats:{home:homeXI.map(player=>emptyStats(player.id)),away:awayXI.map(player=>emptyStats(player.id))},
    homeGoals:0,awayGoals:0,homeShots:0,awayShots:0,homeSOT:0,awaySOT:0,homePossession:0,
    homeCorners:0,awayCorners:0,homeFouls:0,awayFouls:0,
    possessions:{home:0,away:0},substitutionsUsed:{home:0,away:0},events:[],
  };
}
function teamPlayers(club:Club,state:MatchEngineState,team:number):Player[] {
  const side=sideName(team),ids=state.activePlayerIds[side];
  return ids.flatMap(id=>{
    const player=club.squad.find(candidate=>candidate.id===id);
    if(!player)throw new Error(`Active match player ${id} is missing from ${club.name}.`);
    return [player];
  });
}
function statFor(state:MatchEngineState,team:number,playerId:number):PlayerMatchStats {
  const stats=state.playerStats[sideName(team)];
  let statsForPlayer=stats.find(item=>item.playerId===playerId);
  if(!statsForPlayer) {statsForPlayer=emptyStats(playerId);stats.push(statsForPlayer);}
  return statsForPlayer;
}
function setCount(state:MatchEngineState,field:'homeGoals'|'awayGoals'|'homeShots'|'awayShots'|'homeSOT'|'awaySOT'|'homeCorners'|'awayCorners'|'homeFouls'|'awayFouls') {
  state[field]++;
}
function refreshActiveState(home:Club,away:Club,state:MatchEngineState) {
  const clubs=[home,away];
  return clubs.map((club,team)=>{
    const players=teamPlayers(club,state,team);
    return {players,units:units(players),profile:tacticalProfile(players)};
  });
}
function activeStatList(club:Club,stats:PlayerMatchStats[]) {
  return club.squad.flatMap(player=>{
    const item=stats.find(candidate=>candidate.playerId===player.id);
    return item?[{
      ...item,
      playerName:item.playerName??player.name,
      academyGraduate:player.academyGraduate===true,
      wonderkidGem:player.wonderkidGem===true,
      wonderkidDiscovered:player.wonderkidGem===true&&player.wonderkidDiscovered===true,
    }]:[];
  });
}
function snapshot(home:Club,away:Club,state:MatchEngineState):MatchResult {
  const totalPossessions=state.possessions.home+state.possessions.away;
  return {
    homeId:home.id,awayId:away.id,homeGoals:state.homeGoals,awayGoals:state.awayGoals,
    homeShots:state.homeShots,awayShots:state.awayShots,homeSOT:state.homeSOT,awaySOT:state.awaySOT,
    homePossession:totalPossessions?Math.round(state.possessions.home/totalPossessions*100):50,
    possessions:{...state.possessions},
    homeLateInjuryRisk:home.style==='High press'?.015:0,awayLateInjuryRisk:away.style==='High press'?.015:0,
    homeCorners:state.homeCorners,awayCorners:state.awayCorners,homeFouls:state.homeFouls,awayFouls:state.awayFouls,
    events:state.events.map(event=>event.chance?{...event,chance:{...event.chance}}:{...event}),
    homePlayers:activeStatList(home,state.playerStats.home),awayPlayers:activeStatList(away,state.playerStats.away),
  };
}

function simulateHalf(home:Club,away:Club,rng:Random,state:MatchEngineState):void {
  if(state.homeId!==home.id||state.awayId!==away.id)throw new Error('Match state does not match the two clubs.');
  const firstHalf=state.nextMinute===1;
  const start=state.nextMinute,end=firstHalf?45:90;
  if(start!==1&&start!==46)throw new Error('Match half has already been simulated.');
  const clubs=[home,away];
  const cardSlots=Array.from({length:integer(rng,0,2)},()=>({
    team:integer(rng,0,1),minute:integer(rng,Math.max(3,start),Math.min(88,end)),
  }));
  // A potential injury is drawn only for the half currently being played, so
  // nothing in the second half is simulated or pre-rolled before the HT choice.
  const injurySlots=[0,1].flatMap(team=>rng()<.10?[{team,minute:integer(rng,start,end)}]:[]);
  let current=refreshActiveState(home,away,state);
  for(let minute=start;minute<=end;minute++) {
    let lineupChanged=false;
    for(const card of cardSlots.filter(slot=>slot.minute===minute)) {
      const team=card.team,side=sideName(team),active=teamPlayers(clubs[team]!,state,team);
      if(!active.length)continue;
      const player=choose(rng,active),playerStats=statFor(state,team,player.id);
      const red=playerStats.yellow>0||rng()<.06;
      if(red) {
        playerStats.red=true;
        state.activePlayerIds[side]=state.activePlayerIds[side].filter(id=>id!==player.id);
        lineupChanged=true;
      } else playerStats.yellow++;
      setCount(state,team===0?'homeFouls':'awayFouls');
      state.events.push({minute,type:red?'red':'yellow',clubId:clubs[team]!.id,playerId:player.id,playerName:player.name,text:`${player.name}: ${red?'sent off':'yellow card'}.`});
    }
    for(const injury of injurySlots.filter(slot=>slot.minute===minute)) {
      const team=injury.team,side=sideName(team),club=clubs[team]!;
      const active=teamPlayers(club,state,team);
      if(!active.length)continue;
      const injured=choose(rng,active);
      state.activePlayerIds[side]=state.activePlayerIds[side].filter(id=>id!==injured.id);
      lineupChanged=true;
       state.events.push({minute,type:'injury',clubId:club.id,playerId:injured.id,playerName:injured.name,text:`${injured.name} is forced off with an injury.`});
       if(state.substitutionsUsed[side]>=MAX_MATCH_SUBSTITUTIONS)continue;
       const incoming=bestAvailableInjuryReplacement(club,injured,state.usedPlayerIds[side]);
      if(!incoming)continue;
      state.activePlayerIds[side].push(incoming.id);
      state.usedPlayerIds[side].push(incoming.id);
      state.substitutionsUsed[side]++;
      statFor(state,team,incoming.id);
       state.events.push({minute,type:'sub',clubId:club.id,playerId:incoming.id,replacedPlayerId:injured.id,
         playerName:incoming.name,replacedPlayerName:injured.name,text:`${incoming.name} replaces ${injured.name}.`});
      lineupChanged=true;
    }

    if(lineupChanged)current=refreshActiveState(home,away,state);
    const active=current.map(item=>item.players);
    const strengths=current.map(item=>item.units),profiles=current.map(item=>item.profile);
    const styleControl=(club:Club,fit:number)=>club.style==='Possession'?.005+fit*.001:
      club.style==='Counter-attack'?-.005-fit*.001:fit*.0005;
    const control=clamp(.5+(strengths[0]!.attack-strengths[1]!.attack)/240+
      styleControl(home,profiles[0]!.style[home.style==='Possession'?'possession':home.style==='Counter-attack'?'counter':'press'])-
      styleControl(away,profiles[1]!.style[away.style==='Possession'?'possession':away.style==='Counter-attack'?'counter':'press']),.25,.75);
    for(let sequence=0;sequence<6;sequence++) {
      const team=rng()<control?0:1,opponent=1-team,side=sideName(team);
      // Possession is the observed share of these sequences, never random filler.
      state.possessions[side]++;
      const ours=strengths[team]!,theirs=strengths[opponent]!,club=clubs[team]!,other=clubs[opponent]!;
      const venue=team===0?1.111111:.888889;
      const tactics=tacticalEffects(club.formation,club.style,profiles[team]!,other.formation,other.style,profiles[opponent]!);
      const opposingTactics=tacticalEffects(other.formation,other.style,profiles[opponent]!,club.formation,club.style,profiles[team]!);
      const homeMatchup=Math.exp(clamp(2*(strengths[0]!.attack-strengths[1]!.defence)/70,-1.3,1.3));
      const awayMatchup=Math.exp(clamp(2*(strengths[1]!.attack-strengths[0]!.defence)/70,-1.3,1.3));
      const meanMatchup=control*homeMatchup+(1-control)*awayMatchup;
      const normalizedMatchup=(team===0?homeMatchup:awayMatchup)/meanMatchup;
      const meanTactics=control*tactics.impact+(1-control)*opposingTactics.impact;
      const meanShape=control*tactics.shapeChanceMultiplier+(1-control)*opposingTactics.shapeChanceMultiplier;
      const meanConversion=control*tactics.conversionFit*tactics.chanceConversion+
        (1-control)*opposingTactics.conversionFit*opposingTactics.chanceConversion;
      const pressingTransition=home.style==='High press'||away.style==='High press'?1.03:1;
      const opportunity=clamp(8.75/270*venue*Math.exp((team===0?1:-1)*clamp(state.homeBonus,0,2)/26)*
        normalizedMatchup*tactics.shapeChanceMultiplier*tactics.impact/meanTactics*pressingTransition,0,.40);
      if(rng()>=opportunity)continue;
      const outfield=active[team]!.filter(player=>player.position!=='GK');
      if(!outfield.length)continue;
      const shooter=weighted(rng,outfield,player=>(.5*player.shooting+.2*player.speed+.3*player.composure)*
        (player.position==='FWD'?2:player.position==='MID'?1.4:.45));
      const helpers=outfield.filter(player=>player.id!==shooter.id);
      const assist=helpers.length&&rng()<.72?weighted(rng,helpers,player=>player.passing*player.composure):undefined;
      const typeWeights:Record<ChanceType,number>=tactics.counter?
        {open_play:40,through_ball:20,cross:15,set_piece:5,counter_attack:20,pressing_turnover:0}:
        tactics.pressing?{open_play:47,through_ball:20,cross:18,set_piece:5,counter_attack:0,pressing_turnover:10}:
        tactics.controlled?{open_play:45,through_ball:30,cross:18,set_piece:7,counter_attack:0,pressing_turnover:0}:
        {open_play:55,through_ball:20,cross:20,set_piece:5,counter_attack:0,pressing_turnover:0};
      const chanceType=weighted(rng,Object.keys(CHANCE) as ChanceType[],type=>typeWeights[type]);
      const finish=.65*shooter.shooting+.35*shooter.composure;
      const keeper=theirs.keeper,keeping=keeper?.overall??20;
      const conversion=clamp(.1525*CHANCE[chanceType].conversion*tactics.conversionFit/(meanConversion*meanShape)*
        Math.exp(clamp((finish-ours.attack-(keeping-theirs.defence))/70,-1.5,1.5)),.015,.75);
      const roll=rng();
      let outcome:'goal'|'save'|'wide'|'blocked';
      if(roll<conversion)outcome='goal';
      else {
        const miss=rng(),saveShare=clamp(.39+(keeping-finish)/300,.20,.60);
        outcome=miss<saveShare?'save':miss<saveShare+.32?'wide':'blocked';
      }
      setCount(state,team===0?'homeShots':'awayShots');
      if(outcome==='save'||outcome==='goal')setCount(state,team===0?'homeSOT':'awaySOT');
      if(outcome==='goal') {
        setCount(state,team===0?'homeGoals':'awayGoals');
        statFor(state,team,shooter.id).goals++;
        if(assist)statFor(state,team,assist.id).assists++;
      }
      if(outcome==='blocked'&&rng()<.45)setCount(state,team===0?'homeCorners':'awayCorners');
      state.events.push({
        minute,type:outcome,clubId:club.id,playerId:shooter.id,
        ...(assist?{assistId:assist.id}:{}),
        playerName:shooter.name,...(assist?{assistName:assist.name}:{}),
        chance:{
          attackerId:shooter.id,...(assist?{assisterId:assist.id}:{}),...(keeper?{goalkeeperId:keeper.id}:{}),
          danger:conversion,type:chanceType,outcome,
        },
        text:outcome==='goal'?`Goal for ${club.name}: ${shooter.name}${assist?` (assist ${assist.name})`:''}.`:
          `${shooter.name}: ${outcome==='save'?'shot saved':outcome==='wide'?'shot wide':'shot blocked'}.`,
      });
    }
  }
  state.nextMinute=end+1;
  const total=state.possessions.home+state.possessions.away;
  state.homePossession=total?Math.round(state.possessions.home/total*100):50;
}

export function simulateFirstHalf(home:Club,away:Club,rng:Random,homeBonus=0):MatchEngineState {
  const state=createMatchEngineState(home,away,homeBonus);
  simulateHalf(home,away,rng,state);
  return state;
}

export function applyHalftimeSubstitutions(club:Club,state:MatchEngineState,changes:{outId:number;inId:number}[]):void {
  if(state.nextMinute!==46)throw new Error('Substitutions can only be made at half-time.');
  const side=club.id===state.homeId?'home':club.id===state.awayId?'away':null;
  if(!side)throw new Error('The club is not part of this match.');
  for(const change of changes) {
    if(state.substitutionsUsed[side]>=MAX_MATCH_SUBSTITUTIONS)throw new Error(`A team may make at most ${MAX_MATCH_SUBSTITUTIONS} substitutions.`);
    if(!state.activePlayerIds[side].includes(change.outId))throw new Error('The outgoing player is not on the pitch.');
    if(state.usedPlayerIds[side].includes(change.inId))throw new Error('A player who has already appeared cannot return.');
    const outgoing=club.squad.find(player=>player.id===change.outId);
    const incoming=club.squad.find(player=>player.id===change.inId);
    if(!outgoing||!incoming||!available(incoming))throw new Error('The selected replacement is not available.');
    state.activePlayerIds[side]=state.activePlayerIds[side].filter(id=>id!==outgoing.id);
    state.activePlayerIds[side].push(incoming.id);
    state.usedPlayerIds[side].push(incoming.id);
    state.substitutionsUsed[side]++;
    statFor(state,side==='home'?0:1,incoming.id);
     state.events.push({minute:46,type:'sub',clubId:club.id,playerId:incoming.id,replacedPlayerId:outgoing.id,
       playerName:incoming.name,replacedPlayerName:outgoing.name,text:`${incoming.name} replaces ${outgoing.name}.`});
  }
}

function completeRatings(home:Club,away:Club,rng:Random,state:MatchEngineState):void {
  const clubs=[home,away];
  for(const [team,club] of clubs.entries())for(const player of club.squad) {
    const playerStats=state.playerStats[sideName(team)].find(item=>item.playerId===player.id);
    if(!playerStats)continue;
    const goals=team===0?state.homeGoals:state.awayGoals;
    const conceded=team===0?state.awayGoals:state.homeGoals;
    playerStats.rating=Math.round(clamp(6+playerStats.goals*1.3+playerStats.assists*.6-playerStats.yellow*.15+
      (goals>conceded?.25:0)+(rng()-.5)*.6+(['DEF','GK'].includes(player.position)?(conceded===0?.35:-conceded*.12):0),3,10)*10)/10;
    if(playerStats.red)playerStats.rating=Math.min(3.3,playerStats.rating);
  }
}

export function getPartialMatchResult(home:Club,away:Club,state:MatchEngineState):MatchResult {
  return snapshot(home,away,state);
}

export function simulateSecondHalf(home:Club,away:Club,rng:Random,state:MatchEngineState):MatchResult {
  if(state.nextMinute!==46)throw new Error('The first half must finish before the second half begins.');
  simulateHalf(home,away,rng,state);
  completeRatings(home,away,rng,state);
  return snapshot(home,away,state);
}

/** Results and statistics are derived from two chronological halves of chances. */
export function simulateMatch(home:Club,away:Club,rng:Random,homeBonus=0):MatchResult {
  const state=simulateFirstHalf(home,away,rng,homeBonus);
  return simulateSecondHalf(home,away,rng,state);
}
