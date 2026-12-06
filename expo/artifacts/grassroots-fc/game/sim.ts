import type { Club, MatchEvent, MatchResult, Player, PlayerMatchStats, Random } from './types';
import { choose, clamp, integer, poisson } from './random';
import { available, startingXI, teamStrength } from './lineup';

/** Venue is always physical home/away, never the user's perspective. No global state. */
export function simulateMatch(home:Club,away:Club,rng:Random,homeBonus=0):MatchResult {
  const events:MatchEvent[]=[];
  const stats=new Map<number,PlayerMatchStats>();
  const initial=[startingXI(home),startingXI(away)];
  const clubs=[home,away];
  const stat=(id:number) => {
    let s=stats.get(id);
    if(!s) {s={playerId:id,goals:0,assists:0,yellow:0,red:false,rating:6};stats.set(id,s);}
    return s;
  };
  initial.flat().forEach(p=>stat(p.id));
  // Pre-plan substitutions from real, available, position-compatible reserves.
  const subs:{minute:number;team:number;out:Player;incoming:Player}[]=[];
  for(let team=0;team<2;team++) {
    const used=new Set(initial[team]!.map(p=>p.id));
    const starters=[...initial[team]!];
    for(let n=0;n<2;n++) {
      const candidates=starters.filter(p=>p.position!=='GK' && !subs.some(s=>s.out.id===p.id));
      if(!candidates.length) continue;
      const out=choose(rng,candidates);
      const incoming=clubs[team]!.squad.filter(p=>available(p)&&!used.has(p.id)&&p.position===out.position).sort((a,b)=>b.overall-a.overall)[0];
      if(incoming) {subs.push({minute:60+n*12,team,out,incoming});used.add(incoming.id);stat(incoming.id);}
    }
  }
  const active=(team:number,minute:number) => {
    let players=[...initial[team]!];
    for(const sub of subs.filter(s=>s.team===team&&s.minute<=minute)) players=players.map(p=>p.id===sub.out.id?sub.incoming:p);
    return players.filter(p=>!events.some(e=>e.type==='red'&&e.playerId===p.id&&e.minute<=minute));
  };
  for(const sub of subs) events.push({minute:sub.minute,type:'sub',clubId:clubs[sub.team]!.id,playerId:sub.incoming.id,text:`${sub.incoming.name} replaces ${sub.out.name}.`});
  const cardSlots=Array.from({length:integer(rng,0,4)},()=>({team:integer(rng,0,1),minute:integer(rng,3,88)})).sort((a,b)=>a.minute-b.minute);
  for(const {team,minute} of cardSlots) {
    const pool=active(team,minute);
    if(!pool.length) continue;
    const player=choose(rng,pool), s=stat(player.id);
    const red=s.yellow>0 || rng()<.06;
    if(red) s.red=true; else s.yellow++;
    events.push({minute,type:red?'red':'yellow',clubId:clubs[team]!.id,playerId:player.id,text:`${player.name}: ${red?'sent off':'yellow card'}.`});
    if(red) {
      // A dismissal cancels that player's later substitution immediately, before
      // later cards are assigned. A substitute cannot enter for a sent-off player.
      const cancelled=subs.find(sub=>sub.out.id===player.id&&sub.minute>=minute);
      if(cancelled) {
        subs.splice(subs.indexOf(cancelled),1);
        const index=events.findIndex(e=>e.type==='sub'&&e.playerId===cancelled.incoming.id);
        if(index>=0) events.splice(index,1);
        stats.delete(cancelled.incoming.id);
      }
    }
  }
  // If a player was sent off before a planned substitution, that substitution cannot happen.
  for(const sub of [...subs]) {
    if(events.some(e=>e.type==='red'&&e.playerId===sub.out.id&&e.minute<=sub.minute)) {
      subs.splice(subs.indexOf(sub),1);
      const index=events.findIndex(e=>e.type==='sub'&&e.playerId===sub.incoming.id);
      if(index>=0) events.splice(index,1);
      stats.delete(sub.incoming.id);
    }
  }
  const tempo=(club:Club) => club.tempo==='Attacking'?.12:club.tempo==='Defensive'?-.12:0;
  const diff=clamp((teamStrength(home)+homeBonus-teamStrength(away))/60,-.9,.9);
  const openness=1+tempo(home)+tempo(away);
  const redPenalty=(club:Club)=>events.filter(e=>e.type==='red'&&e.clubId===club.id).reduce((s,e)=>s+(90-e.minute)/90*.35,0);
  const homeMean=clamp(1.50*Math.exp(diff)*openness*(1-redPenalty(home)+redPenalty(away)),.12,5);
  const awayMean=clamp(1.20*Math.exp(-diff)*openness*(1-redPenalty(away)+redPenalty(home)),.12,5);
  const goalCounts=[poisson(rng,homeMean),poisson(rng,awayMean)];
  const shots=[0,0],sot=[0,0];
  for(let team=0;team<2;team++) {
    const club=clubs[team]!;
    for(let n=0;n<goalCounts[team]!;n++) {
      const minute=integer(rng,1,90), players=active(team,minute);
      const attackers=players.filter(p=>p.position==='FWD'||p.position==='MID');
      if(!players.length) continue;
      const scorer=choose(rng,attackers.length?attackers:players);
      stat(scorer.id).goals++;
      const helpers=players.filter(p=>p.id!==scorer.id&&p.position!=='GK');
      const assist=helpers.length&&rng()<.7?choose(rng,helpers):null;
      if(assist) stat(assist.id).assists++;
      events.push({minute,type:'goal',clubId:club.id,playerId:scorer.id,assistId:assist?.id,text:`Goal for ${club.name}: ${scorer.name}${assist?` (assist ${assist.name})`:''}.`});
    }
    const extraShots=integer(rng,5,12);
    for(let n=0;n<extraShots;n++) {
      const minute=integer(rng,1,90), players=active(team,minute);
      if(!players.length) continue;
      const p=choose(rng,players.filter(p=>p.position!=='GK').length?players.filter(p=>p.position!=='GK'):players);
      const type=choose(rng,['save','save','wide','blocked'] as const);
      events.push({minute,type,clubId:club.id,playerId:p.id,text:`${p.name}: ${type==='save'?'shot saved':type==='wide'?'shot wide':'shot blocked'}.`});
    }
    shots[team]=events.filter(e=>e.clubId===club.id&&['goal','save','wide','blocked'].includes(e.type)).length;
    sot[team]=events.filter(e=>e.clubId===club.id&&['goal','save'].includes(e.type)).length;
  }
  const homeGoals=events.filter(e=>e.type==='goal'&&e.clubId===home.id).length;
  const awayGoals=events.filter(e=>e.type==='goal'&&e.clubId===away.id).length;
  for(const [team,club] of clubs.entries()) {
    for(const player of club.squad) {
      const s=stats.get(player.id); if(!s) continue;
      const conceded=team===0?awayGoals:homeGoals;
      const won=team===0?homeGoals>awayGoals:awayGoals>homeGoals;
      s.rating=Math.round(clamp(6+s.goals*1.3+s.assists*.6-s.yellow*.15+(won?.25:0)+(rng()-.5)*.6+(['DEF','GK'].includes(player.position)?(conceded===0?.35:-conceded*.12):0),3,10)*10)/10;
      if(s.red) s.rating=Math.min(3.3,s.rating);
    }
  }
  return {
    homeId:home.id,awayId:away.id,homeGoals,awayGoals,homeShots:shots[0]!,awayShots:shots[1]!,
    homeSOT:sot[0]!,awaySOT:sot[1]!,homePossession:Math.round(clamp(50+diff*22+integer(rng,-5,5),25,75)),
    homeCorners:integer(rng,1,8),awayCorners:integer(rng,1,8),homeFouls:integer(rng,6,14),awayFouls:integer(rng,6,14),
    events:events.sort((a,b)=>a.minute-b.minute),
    homePlayers:home.squad.flatMap(p=>stats.has(p.id)?[stats.get(p.id)!]:[]),
    awayPlayers:away.squad.flatMap(p=>stats.has(p.id)?[stats.get(p.id)!]:[]),
  };
}
