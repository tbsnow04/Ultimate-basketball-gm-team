import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { assignSlot, autoLineup, available, FORMATIONS, startingXI } from '@/game/lineup';
import { ATTRIBUTES, playerValue } from '@/game/players';
import { hasFacility } from '@/game/progression';
import { gameRandom } from '@/game/random';
import { acceptOffer, buyPlayer, canSell, listPlayer, withdrawListing } from '@/game/transfers';
import type { Formation, Tempo } from '@/game/types';
import { Button, Line, money, Note, Panel, s } from './UI';
export function SquadPanel() {
  const {game,act}=useGame();const [expanded,setExpanded]=useState<number|null>(null);
  if(!game) return null;
  const club=ownClub(game),starters=startingXI(club).map(p=>p.id);
  return <Panel title={`Your squad · ${club.squad.length}/20`}>
    <Note>Tap details to inspect attributes. Potential stays hidden until Scouting is built.</Note>
    {club.squad.map(p=><View key={p.id} style={s.separator}>
      <Line label={`${p.name} · ${p.subPosition}`} value={`${p.overall} OVR`}/>
      <Note>Age {p.age} · {starters.includes(p.id)?'Starting XI':'Reserve'}{p.injury?` · Injured: ${p.injury} match(es)`:''}{p.ban?` · Suspended: ${p.ban} match`:''}</Note>
      <View style={s.row}>
        <Button title={expanded===p.id?'Hide details':'Details'} secondary onPress={()=>setExpanded(expanded===p.id?null:p.id)}/>
        {!game.listings.some(l=>l.playerId===p.id)&&<Button title="Transfer list" secondary disabled={!canSell(game,p)} onPress={()=>act(g=>listPlayer(g,p.id,gameRandom(g)))} id={`list-${p.id}`}/>}
      </View>
      {expanded===p.id&&<>
        {ATTRIBUTES.map(attr=><Line key={attr} label={attr[0]!.toUpperCase()+attr.slice(1)} value={Math.round(p[attr])}/>)}
        <Line label="Potential" value={hasFacility(game,'scouting')?p.potential:'Hidden'}/>
        <Line label="Estimated value" value={money(playerValue(p))}/>
        <Line label="Last five match ratings" value={p.history.length?p.history.map(n=>n.toFixed(1)).join(' · '):'No appearances'}/>
      </>}
    </View>)}
  </Panel>;
}
export function TacticsPanel() {
  const {game,act}=useGame();const [selectedSlot,setSelectedSlot]=useState<number|null>(null);
  if(!game) return null;
  const club=ownClub(game),slots=club.lineup.length===11?club.lineup:autoLineup(club);
  return <>
    <Panel title="Formation & approach">
      <View style={s.row}>{(Object.keys(FORMATIONS) as Formation[]).map(f=><Button key={f} title={`${club.formation===f?'Selected: ':''}${f}`} secondary={club.formation!==f} onPress={()=>{act(g=>{const c=ownClub(g);c.formation=f;c.lineup=autoLineup(c);});setSelectedSlot(null);}} id={`formation-${f}`}/>)}</View>
      <View style={s.row}>{(['Defensive','Balanced','Attacking'] as Tempo[]).map(t=><Button key={t} title={t} secondary={club.tempo!==t} onPress={()=>act(g=>{ownClub(g).tempo=t;})} id={`tempo-${t}`}/>)}</View>
      <Note>Defensive lowers chances at both ends; Attacking increases them. Formations change which players contribute to team strength.</Note>
      <Button title="Pick best available XI" secondary onPress={()=>act(g=>{const c=ownClub(g);c.lineup=autoLineup(c);})}/>
    </Panel>
    <Panel title="Starting lineup">
      <Note>Select a slot, then choose an eligible player. An incomplete or unavailable manual XI uses the best available automatic selection for the match.</Note>
      {FORMATIONS[club.formation].map((position,i)=>{
        const p=club.squad.find(p=>p.id===slots[i]);
        return <View key={i} style={s.separator}>
          <Button title={`${i+1}. ${position} · ${p?.name??'Empty'}${p?` · ${p.overall}`:''}`} secondary={selectedSlot!==i} onPress={()=>setSelectedSlot(selectedSlot===i?null:i)} id={`slot-${i}`}/>
          {selectedSlot===i&&<>
            {club.squad.filter(p=>p.position===position&&available(p)).map(p=><Button key={p.id} title={`${p.name} · ${p.subPosition} · ${p.overall}`} secondary onPress={()=>{act(g=>assignSlot(ownClub(g),i,p.id));setSelectedSlot(null);}}/>)}
            <Button title="Clear slot" secondary onPress={()=>{act(g=>assignSlot(ownClub(g),i,null));setSelectedSlot(null);}}/>
          </>}
        </View>;
      })}
    </Panel>
  </>;
}
export function TransfersPanel() {
  const {game,act}=useGame();if(!game) return null;
  const club=ownClub(game);
  return <>
    <Panel title="Your transfer listings">
      <Note>{money(game.cash)} available · {club.squad.length}/20 players. Offers arrive after matches.</Note>
      {!game.listings.length&&<Note>No players listed. List a player from Squad to invite offers.</Note>}
      {game.listings.map(l=>{
        const p=club.squad.find(p=>p.id===l.playerId);if(!p) return null;
        return <View key={l.playerId} style={s.separator}>
          <Text style={s.heading}>{p.name}</Text>
          <Note>{l.offers.length}/{l.maxOffers} offers received · estimated value {money(playerValue(p))}</Note>
          <Button title="Withdraw listing" secondary onPress={()=>act(g=>withdrawListing(g,p.id))}/>
          {!l.offers.length&&<Note>No offers yet. Play a match to advance interest.</Note>}
          {l.offers.map(o=><View key={o.id} style={s.separator}>
            <Line label={game.clubs.find(c=>c.id===o.clubId)!.name} value={money(o.amount)}/>
            <Button title={`Accept offer for ${p.name}`} disabled={!canSell(game,p)} onPress={()=>act(g=>acceptOffer(g,p.id,o.id))} id={`accept-${o.id}`}/>
          </View>)}
        </View>;
      })}
    </Panel>
    <Panel title="Players available">
      <Note>Market partially refreshes each matchday. Sales preserve minimum positional cover. Purchases and accepted offers save immediately.</Note>
      {game.market.map(({player:p,price})=><View key={p.id} style={s.separator}>
        <Line label={`${p.name} · ${p.subPosition}`} value={`${p.overall} OVR`}/>
        <Note>Age {p.age} · Shooting {Math.round(p.shooting)} · Passing {Math.round(p.passing)} · Tackling {Math.round(p.tackling)}</Note>
        <Button title={`Sign · ${money(price)}`} disabled={game.cash<price||club.squad.length>=20} onPress={()=>act(g=>buyPlayer(g,p.id))} id={`buy-${p.id}`}/>
      </View>)}
    </Panel>
  </>;
}
