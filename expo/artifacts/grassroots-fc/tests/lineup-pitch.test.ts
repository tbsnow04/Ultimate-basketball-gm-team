import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assignSlot, autoLineup, available, FORMATIONS } from '../game/lineup';
import type { Club, Player, Position } from '../game/types';

const player=(id:number,position:Position,overrides:Partial<Player>={}):Player=>({
  id,name:`Player ${id}`,position,subPosition:position,age:24,overall:60+id,potential:70,
  injury:0,ban:0,history:[],passing:60,shooting:60,tackling:60,speed:60,stamina:60,composure:60,
  ...overrides,
});
const squad=[
  player(1,'GK'),player(2,'DEF'),player(3,'DEF'),player(4,'DEF'),player(5,'DEF'),player(6,'DEF'),
  player(7,'MID'),player(8,'MID'),player(9,'MID'),player(10,'MID'),
  player(11,'FWD'),player(12,'FWD'),player(13,'FWD'),
];
const club=():Club=>({id:'local',name:'Snowfield FC',squad:squad.map(item=>({...item})),
  formation:'4-4-2',style:'Possession',lineup:[],fanInterest:50,division:0});

test('lineup swaps preserve eleven ordered slot values and formation changes rebuild a valid shape',()=>{
  const team=club();
  team.lineup=autoLineup(team);
  const original=[...team.lineup];
  const defenderSlots=FORMATIONS[team.formation].flatMap((role,index)=>role==='DEF'?[index]:[]);
  assignSlot(team,defenderSlots[0]!,team.lineup[defenderSlots[1]!]!);
  assert.equal(team.lineup.length,11);
  assert.equal(team.lineup[defenderSlots[0]!],original[defenderSlots[1]!]);
  assert.equal(team.lineup[defenderSlots[1]!],original[defenderSlots[0]!]);
  team.formation='5-3-2';
  team.lineup=autoLineup(team);
  assert.equal(team.lineup.length,FORMATIONS['5-3-2'].length);
  assert.equal(new Set(team.lineup.filter((id):id is number=>id!==null)).size,team.lineup.filter(id=>id!==null).length);
  team.lineup.forEach((id,index)=>{
    if(id!==null)assert.equal(team.squad.find(item=>item.id===id)?.position,FORMATIONS['5-3-2'][index]);
  });
});

test('unavailable players cannot be assigned to a pitch slot',()=>{
  const team=club();
  team.lineup=autoLineup(team);
  const slot=FORMATIONS[team.formation].indexOf('DEF');
  const injured=player(90,'DEF',{injury:1});
  team.squad.push(injured);
  assert.equal(available(injured),false);
  assert.throws(()=>assignSlot(team,slot,injured.id),/available player/);
});

test('pitch UI only offers available reserves and halftime keeps the 3-sub limit and choices payload',()=>{
  const pitch=readFileSync(new URL('../components/game/PitchBoard.tsx',import.meta.url),'utf8');
  const tactics=readFileSync(new URL('../components/game/SquadPanels.tsx',import.meta.url),'utf8');
  const halftime=readFileSync(new URL('../components/game/HalfTimePanel.tsx',import.meta.url),'utf8');
  assert.match(pitch,/disabled=!available\(player\)/);
  assert.match(pitch,/playerBadgePrefix\(player\)/);
  assert.match(pitch,/Academy graduate · ⭐ Wonderkid/);
  assert.match(pitch,/selectedId!==null&&selectedId===id/);
  assert.match(tactics,/!available\(player\)\|\|player\.position!==positions\[selectedSlot\]/);
  assert.match(tactics,/<FitNote label=\{fit\.formations\[club\.formation\]\.label\}\/>\s*<FitNote label=\{fit\.styles\[club\.style\]\.label\}\/>/);
  assert.match(halftime,/Math\.max\(0,3-engine\.substitutionsUsed\[side\]-changes\.length\)/);
  assert.match(halftime,/if\(selectedOut===null\|\|remaining<=0\)return/);
  assert.match(halftime,/const choices:HalfTimeChoices=\{formation,style,substitutions:changes\}/);
  assert.match(halftime,/onPressBench=\{addChange\}/);
});
