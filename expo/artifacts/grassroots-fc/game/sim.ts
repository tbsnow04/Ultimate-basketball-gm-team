import type { ChanceType, Club, MatchEvent, MatchResult, Player, PlayerMatchStats, Random } from './types';
import { choose, clamp, integer } from './random';
import { available, startingXI } from './lineup';

// Formation changes chance creation AND defensive exposure, not a team's stored OVR.
const SHAPE = {
  '4-4-2': { attack:1, exposure:1 },
  '4-3-3': { attack:1.15, exposure:1.10 },
  '5-3-2': { attack:.83, exposure:.86 },
};
const PACE = {
  Balanced: { attack:1, exposure:1 },
  Attacking: { attack:1.23, exposure:1.10 },
  Defensive: { attack:.80, exposure:.90 },
};
const CHANCE:Record<ChanceType,{weight:number;conversion:number}> = {
  open_play:{weight:55,conversion:1},
  through_ball:{weight:20,conversion:1.32},
  cross:{weight:20,conversion:.80},
  set_piece:{weight:5,conversion:.52},
};
function weighted<T>(rng:Random,items:readonly T[],weight:(item:T)=>number):T {
  let roll=rng()*items.reduce((s,item)=>s+weight(item),0);
  for(const item of items) {roll-=weight(item);if(roll<0)return item;}
  return items[items.length-1]!;
}
const mean=(players:Player[],fallback=0)=>players.length?players.reduce((s,p)=>s+p.overall,0)/players.length:fallback;
function units(players:Player[]) {
  const fw=players.filter(p=>p.position==='FWD'),mid=players.filter(p=>p.position==='MID');
  const def=players.filter(p=>p.position==='DEF'),gk=players.find(p=>p.position==='GK');
  return {
    attack:(.65*mean(fw)+.35*mean(mid))*players.length/11,
    defence:(.75*mean(def)+.25*(gk?.overall??20))*players.length/11,
    keeper:gk,
  };
}

/** Chronological possessions -> chances -> shooter/keeper contests -> score.
 * No score is sampled beforehand; shots, SOT and possession are event-derived.
 * homeBonus is the existing 0..2 ground bonus, distinct from base venue advantage.
 */
export function simulateMatch(home:Club,away:Club,rng:Random,homeBonus=0):MatchResult {
  const clubs=[home,away],events:MatchEvent[]=[],stats=new Map<number,PlayerMatchStats>();
  const stat=(id:number)=>{
    let s=stats.get(id);
    if(!s){s={playerId:id,goals:0,assists:0,yellow:0,red:false,rating:6};stats.set(id,s);}
    return s;
  };
  const active=[startingXI(home),startingXI(away)];
  active.flat().forEach(p=>stat(p.id));
  const substitutes:{minute:number;team:number;out:Player;incoming:Player}[]=[];
  for(let team=0;team<2;team++) {
    const used=new Set(active[team]!.map(p=>p.id));
    for(let n=0;n<2;n++) {
      const candidates=active[team]!.filter(p=>p.position!=='GK'&&!substitutes.some(s=>s.out.id===p.id));
      if(!candidates.length)break;
      const out=choose(rng,candidates);
      const incoming=clubs[team]!.squad.filter(p=>available(p)&&!used.has(p.id)&&p.position===out.position).sort((a,b)=>b.overall-a.overall)[0];
      if(incoming){substitutes.push({minute:60+12*n,team,out,incoming});used.add(incoming.id);}
    }
  }
  const cardSlots=Array.from({length:integer(rng,0,4)},()=>({team:integer(rng,0,1),minute:integer(rng,3,88)}));
  let strengths=active.map(units);
  const shots=[0,0],sot=[0,0],goals=[0,0],corners=[0,0],possessions=[0,0],fouls=[0,0];
  for(let minute=1;minute<=90;minute++) {
    // Process removals before substitutions/chances at the same minute.
    for(const card of cardSlots.filter(c=>c.minute===minute)) {
      const team=card.team,pool=active[team]!;
      if(!pool.length)continue;
      const p=choose(rng,pool),s=stat(p.id),red=s.yellow>0||rng()<.06;
      if(red){s.red=true;active[team]=pool.filter(x=>x.id!==p.id);}
      else s.yellow++;
      fouls[team]!++;
      events.push({minute,type:red?'red':'yellow',clubId:clubs[team]!.id,playerId:p.id,text:`${p.name}: ${red?'sent off':'yellow card'}.`});
      strengths=active.map(units);
    }
    for(const sub of substitutes.filter(s=>s.minute===minute)) {
      if(!active[sub.team]!.some(p=>p.id===sub.out.id))continue;
      active[sub.team]=active[sub.team]!.map(p=>p.id===sub.out.id?sub.incoming:p);
      stat(sub.incoming.id);
      events.push({minute,type:'sub',clubId:clubs[sub.team]!.id,playerId:sub.incoming.id,replacedPlayerId:sub.out.id,text:`${sub.incoming.name} replaces ${sub.out.name}.`});
      strengths=active.map(units);
    }
    // Six possession sequences per minute. An attack can fail before a shot.
    // Possession is the observed share of these sequences, never random filler.
    const control=clamp(.5+(strengths[0]!.attack-strengths[1]!.attack)/240,.25,.75);
    for(let sequence=0;sequence<6;sequence++) {
      const team=rng()<control?0:1,opponent=1-team;
      possessions[team]!++;
      const ours=strengths[team]!,theirs=strengths[opponent]!,club=clubs[team]!,other=clubs[opponent]!;
      const shape=SHAPE[club.formation],pace=PACE[club.tempo];
      const venue=team===0?1.111111:.888889;
      const ground=Math.exp((team===0?1:-1)*clamp(homeBonus,0,2)/26);
      // Better control yields more opportunities, on top of the unit matchup.
      const opportunity=clamp(9.55/270*venue*ground*
        Math.exp(clamp((ours.attack-theirs.defence)/70,-1.3,1.3))*
        shape.attack*pace.attack*SHAPE[other.formation].exposure*PACE[other.tempo].exposure,0,.40);
      if(rng()>=opportunity)continue;
      const outfield=active[team]!.filter(p=>p.position!=='GK');
      if(!outfield.length)continue;
      const shooter=weighted(rng,outfield,p=>Math.pow(.5*p.shooting+.2*p.speed+.3*p.composure,2)*(p.position==='FWD'?3:p.position==='MID'?1.5:.3));
      const helpers=outfield.filter(p=>p.id!==shooter.id);
      const assist=helpers.length&&rng()<.72?weighted(rng,helpers,p=>p.passing*p.composure):undefined;
      const chanceType=weighted(rng,Object.keys(CHANCE) as ChanceType[],t=>CHANCE[t].weight);
      const finish=.65*shooter.shooting+.35*shooter.composure;
      const keeper=theirs.keeper;
      const keeping=keeper?.overall??20;
      const conversion=clamp(.1414*CHANCE[chanceType].conversion*Math.exp(clamp((finish-keeping)/70,-1.5,1.5)),.015,.75);
      const roll=rng();
      let outcome:'goal'|'save'|'wide'|'blocked';
      if(roll<conversion)outcome='goal';
      else {
        const miss=rng();
        // Better keepers turn on-target attempts into saves; all four outcomes
        // are mutually exclusive and every one is exactly one shot.
        const saveShare=clamp(.39+(keeping-finish)/300,.20,.60);
        outcome=miss<saveShare?'save':miss<saveShare+.32?'wide':'blocked';
      }
      shots[team]!++;
      if(outcome==='save'||outcome==='goal')sot[team]!++;
      if(outcome==='goal'){goals[team]!++;stat(shooter.id).goals++;if(assist)stat(assist.id).assists++;}
      if(outcome==='blocked'&&rng()<.45)corners[team]!++;
      events.push({
        minute,type:outcome,clubId:club.id,playerId:shooter.id,assistId:assist?.id,
        chance:{attackerId:shooter.id,assisterId:assist?.id,goalkeeperId:keeper?.id,type:chanceType,outcome},
        text:outcome==='goal'?`Goal for ${club.name}: ${shooter.name}${assist?` (assist ${assist.name})`:''}.`:
          `${shooter.name}: ${outcome==='save'?'shot saved':outcome==='wide'?'shot wide':'shot blocked'}.`,
      });
    }
  }
  for(const [team,club] of clubs.entries()) for(const p of club.squad) {
    const s=stats.get(p.id);if(!s)continue;
    s.rating=Math.round(clamp(6+s.goals*1.3+s.assists*.6-s.yellow*.15+(goals[team]!>goals[1-team]!?.25:0)+(rng()-.5)*.6+
      (['DEF','GK'].includes(p.position)?(goals[1-team]===0?.35:-goals[1-team]!*.12):0),3,10)*10)/10;
    if(s.red)s.rating=Math.min(3.3,s.rating);
  }
  return {
    homeId:home.id,awayId:away.id,homeGoals:goals[0]!,awayGoals:goals[1]!,
    homeShots:shots[0]!,awayShots:shots[1]!,homeSOT:sot[0]!,awaySOT:sot[1]!,
    homePossession:Math.round(possessions[0]!/(possessions[0]!+possessions[1]!)*100),
    possessions:{home:possessions[0]!,away:possessions[1]!},
    homeCorners:corners[0]!,awayCorners:corners[1]!,homeFouls:fouls[0]!,awayFouls:fouls[1]!,
    events,homePlayers:home.squad.flatMap(p=>stats.has(p.id)?[stats.get(p.id)!]:[]),
    awayPlayers:away.squad.flatMap(p=>stats.has(p.id)?[stats.get(p.id)!]:[]),
  };
}
