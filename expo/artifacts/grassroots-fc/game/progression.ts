import type { GameState } from './types';
import { potentialRangeFor } from './players';
export interface Checkpoint { id: string; label: string; kind:'stadium'|'facility'; cost?:number; effect:string }
export const PROGRESSION: Checkpoint[] = [
  {id:'stadium0',label:'Original Ground',kind:'stadium',effect:'3,000 capacity; basic access admits 60%.'},
  {id:'stadium1',label:'Grass Banking',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium2',label:'Terracing',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium3',label:'Covered Stand',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium4',label:'Full Roof',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium5',label:'Modern Bowl',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'trainingPitch',label:'Training Pitch',kind:'facility',cost:20000,effect:'Young-player annual growth +20%.'},
  {id:'stadium6',label:'Big Screen',kind:'stadium',effect:'Increase capacity; fan interest +10 once.'},
  {id:'medical',label:'Medical & Sports Science',kind:'facility',cost:30000,effect:'Injury risk falls 66%; injuries last one match.'},
  {id:'stadium7',label:'Premium Pitch',kind:'stadium',effect:'Increase capacity; stronger home advantage.'},
  {id:'academy',label:'Youth Academy',kind:'facility',cost:35000,effect:'Annual youth intake, training and promotion.'},
  {id:'stadium8',label:'Team Dugouts',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'scouting',label:'Scouting & Video Analysis',kind:'facility',cost:26000,effect:'Reveal your players’ hidden potential.'},
  {id:'stadium9',label:'Second Tier',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium10',label:'Grand Entrance',kind:'stadium',effect:'Full access to ground capacity.'},
  {id:'megastore',label:'Club Store',kind:'facility',cost:25000,effect:'£2,400 income per matchday, before division multiplier.'},
  {id:'stadium11',label:'Perimeter Upgrade',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'clubOffices',label:'Club Offices',kind:'facility',cost:28000,effect:'Tickets +9%, sponsorship +15%, fan interest builds.'},
  {id:'stadium12',label:'Pitch Advertising',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium13',label:'Executive Boxes',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium14',label:'Club Monument',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'stadium15',label:'Third Tier',kind:'stadium',effect:'Increase capacity by 3,500.'},
  {id:'indoorTraining',label:'Indoor Training Facility',kind:'facility',cost:60000,effect:'Adds another +20% young-player growth.'},
  {id:'stadium16',label:"Women's Stadium",kind:'stadium',effect:'Final club development checkpoint.'},
];
export const hasFacility=(game:GameState,id:string) => {
  const index=PROGRESSION.findIndex(p=>p.id===id);
  return index>=0 && game.progressIndex>=index;
};
export const stadiumTier=(game:GameState) => PROGRESSION.slice(0,game.progressIndex+1).filter(p=>p.kind==='stadium').length-1;
export const stadiumCapacity=(game:GameState) => 3000+stadiumTier(game)*3500;
export const accessCapacity=(game:GameState) => Math.round(stadiumCapacity(game)*(hasFacility(game,'stadium10')?1:.6));
export const desiredAttendance=(fans:number) => 1800+Math.round(fans*55);
/** fill is occupied/capacity. Returns the existing 0..2 ground-bonus units. */
export const stadiumHomeBonus=(fill:number,tier:number)=>(fill>=.95?1:fill>=.5?.5:0)+(tier>=7?1:0);
export function progressionCost(index:number):number {
  const entry=PROGRESSION[index];
  if (!entry) return 0;
  const tier=PROGRESSION.slice(0,index+1).filter(p=>p.kind==='stadium').length-1;
  return entry.cost ?? Math.round(45000*Math.pow(1.6,tier)/500)*500;
}
export function advanceProgression(game:GameState):void {
  if(game.cash<0) throw new Error('The board has frozen development spending while the club is in debt.');
  const index=game.progressIndex+1, entry=PROGRESSION[index];
  if(!entry) throw new Error('All club developments are complete.');
  const cost=progressionCost(index);
  if(game.cash<cost) throw new Error('Not enough cash for this development.');
  game.cash-=cost; game.progressIndex=index;
  if(entry.id==='academy')game.academy.level=Math.max(1,game.academy.level);
  if(entry.id==='scouting') {
    for(const player of [...game.academy.candidates,...game.academy.players]) {
      const width=player.scouted?3:player.age>=18?3:7;
      player.potentialRange=potentialRangeFor(player.potential,width);
    }
  }
  if(entry.id==='stadium6') game.clubs.find(c=>c.id===game.ownClubId)!.fanInterest=Math.min(100,game.clubs.find(c=>c.id===game.ownClubId)!.fanInterest+10);
  game.ledger.push({season:game.season,round:game.round+1,description:`Built ${entry.label}`,amount:-cost});
}
