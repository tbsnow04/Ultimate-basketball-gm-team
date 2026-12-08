import type { Attributes, Player, Position, PotentialRange, Random } from './types';
import { choose, clamp, integer } from './random';

const FIRST = ['Aiden','Marcus','Theo','Jonas','Rafael','Kwame','Erik','Diego','Lars','Malik','Owen','Nico','Sami','Tobias','Rhys','Kian','Ivo','Dante','Emil','Bruno','Cole','Anders','Zane','Idris','Milo','Felix','Hugo','Mateo','Ronan','Kofi','Axel','Leon','Julius','Amir','Callum','Noel','Sven','Tariq','Elias','Reece','Finn','Yusuf','Bastian','Gideon','Oscar','Pedro','Silas','Wesley','Adrian','Kaito'];
const LAST = ['Voss','Whitfield','Okafor','Rennik','Solberg','Marchetti','Dunmore','Castellan','Novak','Ferreira','Ashcombe','Baptiste','Halvorsen','Rourke','Delacroix','Brannigan','Osei','Kowalski','Thornbury','Adeyemi','Larkspur','Moreau','Vasquez','Lindqvist','Abara','Petrov','Callahan','Nakamura','Winslow','Duarte','Kessler','Obiora','Fitzgerald','Nystrom','Carvalho','Bergmann','Odom','Salgado','Krause','Mensah'];
export const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'FWD'];
export const ATTRIBUTES: (keyof Attributes)[] = ['passing','shooting','tackling','speed','stamina','composure'];
const SUB: Record<Position, string[]> = {
  GK:['GK'], DEF:['CB','CB','LB','RB'], MID:['CM','CM','CDM','CAM','LM','RM'], FWD:['ST','ST','LW','RW'],
};
export const SQUAD_COUNTS: Record<Position, number> = { GK:2, DEF:6, MID:6, FWD:4 };
export function overallRating(p: Attributes & {position: Position}): number {
  const weights: Record<Position, Partial<Attributes>> = {
    GK:{tackling:.4,composure:.4,speed:.2},
    DEF:{tackling:.4,speed:.2,passing:.2,composure:.2},
    MID:{passing:.35,stamina:.25,tackling:.2,composure:.2},
    FWD:{shooting:.45,speed:.25,composure:.3},
  };
  return Math.round(ATTRIBUTES.reduce((sum, key) => sum + p[key] * (weights[p.position][key] ?? 0), 0));
}
export function potentialRangeWidth(age:number,scouting:boolean,paidScout=false):number {
  const ageWidth=age>=18?3:age===17?8:12;
  return paidScout?Math.min(3,ageWidth):Math.min(scouting?7:12,ageWidth);
}
export function potentialRangeFor(potential:number,halfWidth:number,rng:Random):PotentialRange {
  const maxRadiusAtCeiling=Math.floor((99-Math.ceil(potential))/2);
  const radius=Math.max(0,Math.min(Math.floor(halfWidth),Math.floor(potential)-1,maxRadiusAtCeiling));
  const center=Math.floor(potential)+integer(rng,-radius,radius);
  return {min:center-radius,max:center+radius};
}
export function applyWonderkidPotentialBonus(potential:number,isGem:boolean):number {
  return isGem?Math.min(90,potential+10):potential;
}
export function narrowPotentialRange(
  potential:number,previous:PotentialRange,halfWidth:number,rng:Random,
):PotentialRange {
  if(potential<previous.min||potential>previous.max)throw new Error('Potential must remain inside its stored range.');
  const previousSpan=previous.max-previous.min;
  const targetSpan=Math.max(0,Math.floor(halfWidth)*2);
  if(previousSpan<=targetSpan)return {...previous};
  const radius=Math.floor(targetSpan/2);
  const centerMin=Math.max(Math.floor(potential)-radius,previous.min+radius);
  const centerMax=Math.min(Math.floor(potential)+radius,previous.max-radius);
  const center=integer(rng,centerMin,centerMax);
  return {min:center-radius,max:center+radius};
}
export function createPlayer(rng: Random, id: number, position: Position, youth = false): Player {
  const base = integer(rng, 45, 65);
  const attributes = Object.fromEntries(ATTRIBUTES.map(key => [key, clamp(base + integer(rng,-10,10),20,85)])) as Attributes;
  if (position === 'GK') { attributes.tackling += 10; attributes.composure += 10; }
  if (position === 'DEF') attributes.tackling += 15;
  if (position === 'MID') { attributes.passing += 12; attributes.stamina += 8; }
  if (position === 'FWD') { attributes.shooting += 12; attributes.composure += 6; }
  if (youth) ATTRIBUTES.forEach(key => { attributes[key] *= .82; });
  const overall = overallRating({...attributes,position});
  return {
    ...attributes, id, name:`${choose(rng,FIRST)} ${choose(rng,LAST)}`, position,
    subPosition:choose(rng,SUB[position]), age: youth ? integer(rng,16,19) : integer(rng,18,33),
    overall, potential:clamp(overall + integer(rng,youth ? 15 : 3,youth ? 30 : 20),overall,96),
    injury:0, ban:0, history:[],
  };
}
export function retirementProbability(age: number): number {
  return age < 35 ? 0 : clamp(.12 + (age - 35) * .12, 0, 1);
}
/** One annual step. Attributes and derived overall always change together. */
export function agePlayer(
  player: Player,rng:Random,training=0,development:'normal'|'none'='normal',potentialHalfWidth?:number,
): boolean {
  player.age++;
  if (rng() < retirementProbability(player.age)) return true;
  if(player.potentialRange&&potentialHalfWidth!==undefined) {
    player.potentialRange=narrowPotentialRange(player.potential,player.potentialRange,potentialHalfWidth,rng);
  }
  const gap = Math.max(0, player.potential - player.overall);
  let delta = 0;
  if(development==='normal') {
    if (player.age <= 22) delta = Math.min(gap, (1.8 + rng() * 2.2) * (1 + training * .2));
    else if (player.age <= 26) delta = Math.min(gap, .4 + rng() * 1.1);
    else if (player.age > 30) delta = -(1 + (player.age - 30) * .45 + rng());
  }
  ATTRIBUTES.forEach(key => { player[key] = clamp(player[key] + delta, 1, 99); });
  player.overall = overallRating(player);
  player.injury = 0; player.ban = 0;
  return false;
}
export const playerValue = (p: Player) => Math.round(Math.pow(Math.max(p.overall-25,5),2.15)*35/500)*500;
export const averageAge = (squad: Player[]) => squad.reduce((sum,p) => sum+p.age,0)/squad.length;
