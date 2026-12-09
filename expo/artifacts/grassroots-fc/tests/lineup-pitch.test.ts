import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assignSlot, autoLineup, available, FORMATIONS } from '../game/lineup';
import type { Club, Player, Position } from '../game/types';
import colors from '../constants/colors';
import { contrastRatio, lineupPitchHeight, ratingBand, ratingBubbleColor, shirtNumber } from '../components/game/lineupUi';

const player=(id:number,position:Position,overrides:Partial<Player>={}):Player=>({
  id,name:`Player ${id}`,position,subPosition:position,age:24,overall:60+id,potential:70,
  injury:0,ban:0,history:[],passing:60,shooting:60,tackling:60,speed:60,stamina:60,composure:60,
  contract:{weeklyWage:1200,endSeason:3,role:'Squad',attemptsSeason:1,attempts:0},seasonStats:[],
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

test('pitch UI keeps selection states and adapts to short viewports',()=>{
  const pitch=readFileSync(new URL('../components/game/PitchBoard.tsx',import.meta.url),'utf8');
  const lineup=readFileSync(new URL('../components/game/LineupScreen.tsx',import.meta.url),'utf8');
  const halftime=readFileSync(new URL('../components/game/HalfTimePanel.tsx',import.meta.url),'utf8');
  assert.match(pitch,/available\(player\)/);
  assert.match(pitch,/allowPitchSwaps=true/);
  assert.match(pitch,/formatPlayerShortName\(player,duplicateIds\)/);
  assert.match(pitch,/duplicateSurnamePlayerIds\(players\)/);
  assert.match(pitch,/formatPlayerName\(player,duplicateIds\)/);
  assert.match(pitch,/const isSelected=selectedId!==null&&selectedId===id/);
  assert.match(lineup,/positions\[target\]!==positions\[selectedSlot\]/);
  assert.match(lineup,/!available\(player\)/);
  assert.match(pitch,/pitchHeight/);
  assert.match(lineup,/<ScrollView testID="lineup-screen"/);
  assert.match(lineup,/pitchHeight=\{pitchHeight\}/);
  assert.match(pitch,/flexBasis:'24%'/);
  assert.match(halftime,/Math\.max\(0,MAX_MATCH_SUBSTITUTIONS-engine\.substitutionsUsed\[side\]-changes\.length\)/);
  assert.deepEqual([lineupPitchHeight(563),lineupPitchHeight(566),lineupPitchHeight(743)],[360,360,409]);
  assert.equal(lineupPitchHeight(1200),448);
});

test('rating bubbles follow the four OVR bands with readable white text',()=>{
  assert.equal(ratingBand(70),'high');
  assert.equal(ratingBand(63),'olive');
  assert.equal(ratingBand(58),'amber');
  assert.equal(ratingBand(57),'rust');
  for(const rating of [0,57,58,62,63,69,70,90,100]) {
    assert.ok(contrastRatio(colors.light.primaryForeground,ratingBubbleColor(rating))>=4.5);
  }
});

test('shirt numbers remain unique within each formation',()=>{
  for(const formation of Object.keys(FORMATIONS) as (keyof typeof FORMATIONS)[]) {
    const numbers=FORMATIONS[formation].map((_,index)=>shirtNumber(formation,index));
    assert.equal(new Set(numbers).size,11);
  }
});

test('halftime pitch reuses the bench, prevents invalid changes, and keeps the 5-sub limit',()=>{
  const halftime=readFileSync(new URL('../components/game/HalfTimePanel.tsx',import.meta.url),'utf8');
  assert.match(halftime,/Math\.max\(0,MAX_MATCH_SUBSTITUTIONS-engine\.substitutionsUsed\[side\]-changes\.length\)/);
  assert.match(halftime,/if\(selectedOut===null\|\|remaining<=0\)return/);
  assert.match(halftime,/const choices:HalfTimeChoices=\{formation,style,substitutions:changes\}/);
  assert.match(halftime,/onPressBench=\{addChange\}/);
  assert.match(halftime,/allowPitchSwaps=\{false\}/);
  assert.match(halftime,/incoming\.position!==outgoing\.position/);
});
