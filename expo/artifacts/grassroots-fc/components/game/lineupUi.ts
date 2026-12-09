import colors from '../../constants/colors';
import type { TacticalFit, FitLabel } from '../../game/tactics';
import type { Formation, PlayStyle } from '../../game/types';

const shirtNumbers:Record<Formation,number[]>={
  '4-4-2':[1,2,4,5,3,6,8,7,11,9,10],
  '4-3-3':[1,2,4,5,3,6,8,10,7,9,11],
  '5-3-2':[1,2,3,4,5,6,7,8,10,9,11],
};

export function shirtNumber(formation:Formation,slot:number):number {
  return shirtNumbers[formation][slot]??slot+1;
}

export function lineupPitchHeight(usableViewportHeight:number):number {
  return Math.max(360,Math.min(448,Math.round(usableViewportHeight*.55)));
}

export function currentTacticalFitLabel(
  fit:TacticalFit,
  formation:Formation,
  style:PlayStyle,
):FitLabel {
  const selected=fit.combinations.find(item=>item.formation===formation&&item.style===style);
  if(!selected)return 'OK';
  const average=fit.combinations.reduce((sum,item)=>sum+item.score,0)/fit.combinations.length;
  const relative=selected.score-average;
  if(relative<-.06)return 'Poor';
  if(relative<.02)return 'OK';
  if(relative<.10)return 'Good';
  return 'Great';
}

export type RatingBand='high'|'olive'|'amber'|'rust';

export function ratingBand(overall:number):RatingBand {
  if(overall>=70)return 'high';
  if(overall>=63)return 'olive';
  if(overall>=58)return 'amber';
  return 'rust';
}

export function ratingBubbleColor(overall:number):string {
  const band=ratingBand(overall);
  const palette=colors.light;
  return band==='high'?palette.ratingHigh:
    band==='olive'?palette.ratingOlive:
    band==='amber'?palette.ratingAmber:palette.ratingRust;
}

export function contrastRatio(foreground:string,background:string):number {
  const luminance=(hex:string)=>{
    const channels=hex.replace('#','').match(/.{2}/g);
    if(!channels||channels.length!==3)throw new Error(`Expected a six-digit hex color: ${hex}`);
    const linear=channels.map(channel=>{
      const value=parseInt(channel,16)/255;
      return value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4;
    });
    return .2126*linear[0]!+.7152*linear[1]!+.0722*linear[2]!;
  };
  const a=luminance(foreground),b=luminance(background);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
