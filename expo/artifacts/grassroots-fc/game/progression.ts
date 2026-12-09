import type { GameState } from './types';
import { gameRandom } from './random';
import { narrowPotentialRange, potentialRangeWidth } from './players';
export interface Checkpoint { id: string; label: string; kind:'stadium'|'facility'; cost?:number; effect:string }
export const PROGRESSION: Checkpoint[] = [
  {id:'stadium0',label:'Original Ground',kind:'stadium',effect:'3,000 capacity; basic access admits 60%.'},
  {id:'stadium1',label:'Grass Banking',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium2',label:'Terracing',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium3',label:'Covered Stand',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium4',label:'Full Roof',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium5',label:'Modern Bowl',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium6',label:'Big Screen',kind:'stadium',effect:'Increase capacity; fan interest +10 once.'},
  {id:'stadium7',label:'Premium Pitch',kind:'stadium',effect:'Increase capacity; stronger home advantage.'},
  {id:'stadium8',label:'Team Dugouts',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium9',label:'Second Tier',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium10',label:'Grand Entrance',kind:'stadium',effect:'Full access to ground capacity.'},
  {id:'stadium11',label:'Perimeter Upgrade',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium12',label:'Pitch Advertising',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium13',label:'Executive Boxes',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium14',label:'Club Monument',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium15',label:'Third Tier',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium16',label:"Women's Stadium",kind:'stadium',effect:'Final club development checkpoint.'},
];
export const FACILITIES:Checkpoint[]=[
  {id:'trainingPitch',label:'Training Pitch',kind:'facility',cost:20000,effect:'Young-player annual growth +20%.'},
  {id:'medical',label:'Medical & Sports Science',kind:'facility',cost:30000,effect:'Injury risk falls 66%; injuries last one match.'},
  {id:'academy',label:'Youth Academy',kind:'facility',cost:35000,effect:'Immediate first intake, then annual intakes, training and promotion.'},
  {id:'scouting',label:'Scouting & Video Analysis',kind:'facility',cost:26000,effect:'Narrow estimated potential ranges.'},
  {id:'megastore',label:'Club Store',kind:'facility',cost:25000,effect:'£2,400 income per matchday, before division multiplier.'},
  {id:'clubOffices',label:'Club Offices',kind:'facility',cost:28000,effect:'Tickets +9%, sponsorship +15%, fan interest builds.'},
  {id:'indoorTraining',label:'Indoor Training Facility',kind:'facility',cost:60000,effect:'Adds another +20% young-player growth.'},
];
export const LEGACY_PROGRESSION:Checkpoint[]=[
  PROGRESSION[0]!,PROGRESSION[1]!,PROGRESSION[2]!,PROGRESSION[3]!,PROGRESSION[4]!,PROGRESSION[5]!,
  FACILITIES[0]!,PROGRESSION[6]!,FACILITIES[1]!,PROGRESSION[7]!,FACILITIES[2]!,PROGRESSION[8]!,
  FACILITIES[3]!,PROGRESSION[9]!,PROGRESSION[10]!,FACILITIES[4]!,PROGRESSION[11]!,FACILITIES[5]!,
  PROGRESSION[12]!,PROGRESSION[13]!,PROGRESSION[14]!,PROGRESSION[15]!,FACILITIES[6]!,PROGRESSION[16]!,
];
export const STADIUM_COSTS=[
  0,100000,150000,200000,250000,300000,350000,400000,450000,500000,550000,
  850000,1000000,1200000,1400000,1650000,1900000,
] as const;
export const hasFacility=(game:GameState,id:string) => game.facilities.includes(id);
export const stadiumTier=(game:GameState) => Math.max(0,Math.min(PROGRESSION.length-1,game.progressIndex));
export const stadiumCapacity=(game:GameState) => 3000+stadiumTier(game)*3500;
const FULL_ACCESS_TIER=PROGRESSION.findIndex(item=>item.id==='stadium10');
export const accessCapacity=(game:GameState) => Math.round(stadiumCapacity(game)*(game.progressIndex>=FULL_ACCESS_TIER?1:.6));
export const desiredAttendance=(fans:number) => 1800+Math.round(fans*55);
/** fill is occupied/capacity. Returns the existing 0..2 ground-bonus units. */
export const stadiumHomeBonus=(fill:number,tier:number)=>(fill>=.95?1:fill>=.5?.5:0)+(tier>=7?1:0);
export function progressionCost(index:number):number {
  return STADIUM_COSTS[index]??0;
}
export function facilityCost(id:string):number {
  return FACILITIES.find(item=>item.id===id)?.cost??0;
}
export function advanceProgression(game:GameState):void {
  if(game.cash<0) throw new Error('The board has frozen development spending while the club is in debt.');
  const index=game.progressIndex+1, entry=PROGRESSION[index];
  if(!entry) throw new Error('All stadium steps are complete.');
  const cost=progressionCost(index);
  if(game.cash<cost) throw new Error('Not enough cash for this stadium step.');
  game.cash-=cost; game.progressIndex=index;
  if(entry.id==='stadium6') game.clubs.find(c=>c.id===game.ownClubId)!.fanInterest=Math.min(100,game.clubs.find(c=>c.id===game.ownClubId)!.fanInterest+10);
  game.ledger.push({season:game.season,round:game.round+1,description:`Built stadium: ${entry.label}`,amount:-cost});
}
export function buildFacility(game:GameState,id:string):number {
  if(game.cash<0)throw new Error('The board has frozen development spending while the club is in debt.');
  const facility=FACILITIES.find(item=>item.id===id);
  if(!facility)throw new Error('That facility is not available.');
  if(hasFacility(game,id))throw new Error(`${facility.label} has already been built.`);
  const cost=facility.cost??0;
  if(game.cash<cost)throw new Error('Not enough cash for this facility.');
  game.cash-=cost;game.facilities.push(id);
  if(id==='academy')game.academy.level=Math.max(1,game.academy.level);
  if(id==='scouting') {
    const rng=gameRandom(game);
    for(const player of [...game.academy.candidates,...game.academy.players]) {
      player.potentialRange=narrowPotentialRange(
        player.potential,player.potentialRange,potentialRangeWidth(player.age,true,player.scouted),rng,
      );
    }
  }
  game.ledger.push({season:game.season,round:game.round+1,description:`Built facility: ${facility.label}`,amount:-cost});
  return cost;
}
export function migrateLegacyDevelopment(progressIndex:number):{progressIndex:number;facilities:string[]} {
  const built=LEGACY_PROGRESSION.slice(0,Math.max(0,Math.min(LEGACY_PROGRESSION.length-1,Math.floor(progressIndex)))+1);
  const stadiumSteps=built.filter(item=>item.kind==='stadium');
  return {progressIndex:Math.max(0,stadiumSteps.length-1),facilities:built.filter(item=>item.kind==='facility').map(item=>item.id)};
}
