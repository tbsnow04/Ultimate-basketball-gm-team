import type { Club, Formation, PlayStyle, Player } from './types';
import { autoLineup, startingXI } from './lineup';
const meanRating=(players:Player[],fallback:number)=>players.length?players.reduce((s,p)=>s+p.overall,0)/players.length:fallback;
const roleMean=(players:Player[],position:Player['position'],fallback:number)=>meanRating(players.filter(p=>p.position===position),fallback);
export function recommendTactics(club:Club):{formation:Formation;style:PlayStyle} {
  const players=club.squad;
  const fwd=roleMean(players,'FWD',0),mid=roleMean(players,'MID',0),def=roleMean(players,'DEF',0);
  const formation:Formation=fwd>mid+1&&fwd>=def?'4-3-3':def>mid+1?'5-3-2':'4-4-2';
  const xi=startingXI({...club,formation});
  const attr=(keys:('passing'|'composure'|'speed'|'shooting'|'stamina'|'tackling')[])=>
    xi.length?xi.reduce((s,p)=>s+keys.reduce((a,k)=>a+p[k]/keys.length,0),0)/xi.length:60;
  const pass=attr(['passing','composure']),counter=attr(['speed','shooting']),press=attr(['stamina','tackling']);
  const style:PlayStyle=press>pass+1&&press>=counter?'High press':counter>pass+1?'Counter-attack':'Possession';
  return {formation,style};
}
export function tacticalProfile(players:Player[]) {
  const meanAttr=(keys:('passing'|'composure'|'shooting'|'speed'|'stamina'|'tackling')[])=>players.length?
    players.reduce((s,p)=>s+keys.reduce((n,key)=>n+p[key],0)/keys.length,0)/players.length:60;
  const roleAttr=(position:Player['position'],keys:('passing'|'composure'|'shooting'|'speed'|'stamina'|'tackling')[])=>{
    const role=players.filter(p=>p.position===position);
    return role.length?role.reduce((s,p)=>s+keys.reduce((n,key)=>n+p[key],0)/keys.length,0)/role.length:meanAttr(keys);
  };
  const allMean=meanAttr(['passing','shooting','tackling','speed','stamina','composure']);
  const xiMean=meanRating(players,60);
  const average=allMean;
  return {
    formation:{fwd:roleMean(players,'FWD',xiMean),mid:roleMean(players,'MID',xiMean),def:roleMean(players,'DEF',xiMean),mean:xiMean},
    style:{
      possession:roleAttr('MID',['passing','composure'])-average,
      counter:roleAttr('FWD',['speed','shooting'])-average,
      press:roleAttr('DEF',['stamina','tackling'])-average,
    },
  };
}
export function applyRecommendedTactics(club:Club):void {
  const pick=recommendTactics(club);
  club.formation=pick.formation;club.style=pick.style;club.lineup=autoLineup(club);
}
