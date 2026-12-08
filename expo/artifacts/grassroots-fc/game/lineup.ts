import type { Club, Formation, Player, Position } from './types';
export const FORMATIONS: Record<Formation, Position[]> = {
  '4-4-2':['GK',...Array<Position>(4).fill('DEF'),...Array<Position>(4).fill('MID'),'FWD','FWD'],
  '4-3-3':['GK',...Array<Position>(4).fill('DEF'),...Array<Position>(3).fill('MID'),'FWD','FWD','FWD'],
  '5-3-2':['GK',...Array<Position>(5).fill('DEF'),...Array<Position>(3).fill('MID'),'FWD','FWD'],
};
export const available = (p: Player) => p.injury === 0 && p.ban === 0 && !p.onLoan;
export function autoLineup(club: Club): (number | null)[] {
  const used = new Set<number>();
  return FORMATIONS[club.formation].map(position => {
    const p = club.squad.filter(p => available(p) && p.position===position && !used.has(p.id)).sort((a,b)=>b.overall-a.overall)[0];
    if (p) used.add(p.id);
    return p?.id ?? null;
  });
}
export function startingXI(club: Club): Player[] {
  const slots = FORMATIONS[club.formation];
  const selected = club.lineup.map(id => club.squad.find(p=>p.id===id));
  const valid = selected.length===11 && new Set(club.lineup).size===11 &&
    selected.every((p,i)=>p && available(p) && p.position===slots[i]);
  if (valid) return selected as Player[];
  return autoLineup(club).flatMap(id => {
    const p = club.squad.find(p=>p.id===id);
    return p ? [p] : [];
  });
}
/** A short side plays short; injured/suspended players are never silently restored. */
export function teamStrength(club: Club): number {
  const xi = startingXI(club);
  return xi.reduce((sum,p)=>sum+p.overall,0)/11;
}
export function assignSlot(club: Club, slot: number, id: number | null): void {
  if (slot<0 || slot>=11) throw new Error('Invalid lineup slot.');
  if (club.lineup.length!==11) club.lineup=autoLineup(club);
  if (id===null) { club.lineup[slot]=null; return; }
  const player=club.squad.find(p=>p.id===id);
  if (!player || !available(player) || player.position!==FORMATIONS[club.formation][slot]) throw new Error('Choose an available player in the matching position.');
  const previous=club.lineup.indexOf(id);
  const occupant=club.lineup[slot] ?? null;
  club.lineup[slot]=id;
  if (previous>=0 && previous!==slot) club.lineup[previous]=occupant;
}
