import type { Club, Formation, PlayStyle, Player } from './types';
import { autoLineup, startingXI } from './lineup';
import { clamp } from './random';

const FORMATIONS:Formation[]=['4-4-2','4-3-3','5-3-2'];
const STYLES:PlayStyle[]=['Possession','Counter-attack','High press'];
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

/**
 * Shared tactical multipliers used by both the match engine and the squad-fit
 * preview. Keep this calculation in sync by keeping it in one place.
 */
export function tacticalEffects(
  formation:Formation,
  style:PlayStyle,
  profile:ReturnType<typeof tacticalProfile>,
  opponentFormation:Formation,
  opponentStyle:PlayStyle,
  opponentProfile:ReturnType<typeof tacticalProfile>,
) {
  const roleFit=formation==='4-3-3'?profile.formation.fwd-profile.formation.mean:
    formation==='5-3-2'?profile.formation.def-profile.formation.mean:
    profile.formation.mid-profile.formation.mean;
  const defensiveFit=opponentFormation==='5-3-2'?opponentProfile.formation.def-opponentProfile.formation.mean:
    opponentFormation==='4-4-2'?opponentProfile.formation.mid-opponentProfile.formation.mean:
    opponentProfile.formation.def-opponentProfile.formation.mean;
  const formationSpecialty=formation==='4-3-3'?profile.style.counter*.14:0;
  const shapeAttack=formation==='4-3-3'?.015:formation==='5-3-2'?-.015:0;
  const shapeExposure=opponentFormation==='4-3-3'?-.015:opponentFormation==='5-3-2'?.015:0;
  const shapeChanceMultiplier=Math.exp(shapeAttack-shapeExposure);
  const formationBonus=Math.exp(clamp(roleFit*.01+formationSpecialty,-.25,.25)-
    clamp(defensiveFit*.008,-.25,.25));
  const styleFit=style==='Possession'?profile.style.possession:
    style==='Counter-attack'?profile.style.counter:profile.style.press;
  const opponentStyleFit=opponentProfile.style[
    opponentStyle==='Possession'?'possession':opponentStyle==='Counter-attack'?'counter':'press'
  ];
  const controlled=style==='Possession',counter=style==='Counter-attack',pressing=style==='High press';
  const chanceRate=controlled?.94:counter?.90:1;
  const pressesAgainst=opponentStyle==='High press'?1.08:1;
  const styleOpportunity=Math.exp(clamp(styleFit*(counter?.015:.01),-.25,.25))*
    (pressing?Math.exp(clamp(-opponentStyleFit*.002,-.05,.05)):1);
  const conversionFit=controlled?1.05*Math.exp(clamp(styleFit*.012,-.22,.22)):
    counter?1.10*Math.exp(clamp(styleFit*.035,-.35,.35)):
    pressing?1.08*Math.exp(clamp(styleFit*.02,-.25,.25)):1;
  const chanceConversion=counter?1.064:pressing?.996:controlled?1.0264:1.032;
  return {
    styleFit,controlled,counter,pressing,conversionFit,shapeChanceMultiplier,
    chanceConversion,formationBonus,chanceRate,pressesAgainst,
    impact:formationBonus*chanceRate*pressesAgainst*styleOpportunity,
  };
}

export type FitLabel='Poor'|'OK'|'Good'|'Great';
export interface TacticalChoiceFit {
  value:number;
  label:FitLabel;
}
export interface TacticalFit {
  formations:Record<Formation,TacticalChoiceFit>;
  styles:Record<PlayStyle,TacticalChoiceFit>;
  combinations:{formation:Formation;style:PlayStyle;score:number}[];
  best:{formation:Formation;style:PlayStyle};
}

function fitLabel(value:number,mean:number):FitLabel {
  const relative=value-mean;
  if(relative<-.06)return 'Poor';
  if(relative<.02)return 'OK';
  if(relative<.10)return 'Good';
  return 'Great';
}

/**
 * Compare every tactic combination using the same role and attribute
 * multipliers used in matches. Candidate XIs reflect the players selected by
 * the app when a formation is chosen.
 */
export function tacticalFit(club:Club):TacticalFit {
  const opponentProfile={
    formation:{fwd:60,mid:60,def:60,mean:60},
    style:{possession:0,counter:0,press:0},
  };
  const combinations:TacticalFit['combinations']=[];
  for(const formation of FORMATIONS) {
    const candidate={...club,formation,lineup:formation===club.formation&&club.lineup.length===11?
      [...club.lineup]:[] as (number|null)[]};
    if(candidate.lineup.length!==11)candidate.lineup=autoLineup(candidate);
    const profile=tacticalProfile(startingXI(candidate));
    for(const style of STYLES) {
      const own=tacticalEffects(formation,style,profile,'4-4-2','Possession',opponentProfile);
      const opposing=tacticalEffects('4-4-2','Possession',opponentProfile,formation,style,profile);
      const ownGoals=own.impact*own.shapeChanceMultiplier*own.conversionFit*own.chanceConversion;
      const opponentGoals=opposing.impact*opposing.shapeChanceMultiplier*opposing.conversionFit*opposing.chanceConversion;
      combinations.push({formation,style,score:Math.log(ownGoals/opponentGoals)});
    }
  }

  const meanScore=(scores:number[])=>scores.reduce((sum,score)=>sum+score,0)/scores.length;
  const formationMeans=Object.fromEntries(FORMATIONS.map(formation=>{
    const values=combinations.filter(item=>item.formation===formation).map(item=>item.score);
    return [formation,meanScore(values)];
  })) as Record<Formation,number>;
  const styleMeans=Object.fromEntries(STYLES.map(style=>{
    const values=combinations.filter(item=>item.style===style).map(item=>item.score);
    return [style,meanScore(values)];
  })) as Record<PlayStyle,number>;
  const formations=Object.fromEntries(FORMATIONS.map(formation=>[formation,{
    value:formationMeans[formation],label:fitLabel(formationMeans[formation],meanScore(Object.values(formationMeans))),
  }])) as TacticalFit['formations'];
  const styles=Object.fromEntries(STYLES.map(style=>[style,{
    value:styleMeans[style],label:fitLabel(styleMeans[style],meanScore(Object.values(styleMeans))),
  }])) as TacticalFit['styles'];
  const best=[...combinations].sort((a,b)=>b.score-a.score)[0]!;
  return {formations,styles,combinations,best:{formation:best.formation,style:best.style}};
}

export function applyRecommendedTactics(club:Club):void {
  const pick=recommendTactics(club);
  club.formation=pick.formation;club.style=pick.style;club.lineup=autoLineup(club);
}
