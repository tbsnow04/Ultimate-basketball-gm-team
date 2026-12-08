import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { assignSlot, autoLineup, available, FORMATIONS, startingXI } from '@/game/lineup';
import { ATTRIBUTES, playerValue } from '@/game/players';
import { hasFacility } from '@/game/progression';
import { gameRandom } from '@/game/random';
import { acceptOffer, buyPlayer, canSell, listPlayer, quickSellPlayer, withdrawListing } from '@/game/transfers';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import type { Formation, PlayStyle } from '@/game/types';
import { tacticalFit } from '@/game/tactics';
import { Button, FitNote, Line, money, Note, Panel, s } from './UI';
import { formatPlayerName, playerBadgeExplanations } from './playerBadges';
import { PitchBoard } from './PitchBoard';
export function SquadPanel() {
  const {game,act}=useGame();const [expanded,setExpanded]=useState<number|null>(null);
  if(!game) return null;
  const club=ownClub(game),starters=startingXI(club).map(p=>p.id);
  return <Panel title={`Your squad · ${club.squad.length}/${MAX_SQUAD_SIZE}`}>
    <Note>Tap details to inspect attributes. Potential stays hidden until Scouting is built.</Note>
    {club.squad.map(p=><View key={p.id} style={s.separator}>
      <Line label={`${formatPlayerName(p)} · ${p.subPosition}`} value={`${p.overall} OVR`}/>
      <Note>Age {p.age} · {starters.includes(p.id)?'Starting XI':'Reserve'}{p.injury?` · Injured: ${p.injury} match(es)`:''}{p.ban?` · Suspended: ${p.ban} match`:''}</Note>
      <View style={s.row}>
        <Button title={expanded===p.id?'Hide details':'Details'} secondary onPress={()=>setExpanded(expanded===p.id?null:p.id)}/>
        <Button title={`Quick sell · ${money(Math.round(playerValue(p)*.6))}`} secondary disabled={club.squad.length<=11||p.onLoan}
          onPress={()=>act(g=>quickSellPlayer(g,p.id))} id={`quick-sell-${p.id}`}/>
        {!game.listings.some(l=>l.playerId===p.id)&&<Button title="Transfer list" secondary disabled={!canSell(game,p)} onPress={()=>act(g=>listPlayer(g,p.id,gameRandom(g)))} id={`list-${p.id}`}/>}
      </View>
      {expanded===p.id&&<>
        {playerBadgeExplanations(p).map(explanation=><Note key={explanation}>{explanation}</Note>)}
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
  const fit=tacticalFit(club);
  const starters=slots.filter((id):id is number=>id!==null);
  const reserves=club.squad.filter(player=>!starters.includes(player.id)).map(player=>player.id);
  const positions=FORMATIONS[club.formation];
  const selectPitchPlayer=(id:number)=>{
    const target=slots.indexOf(id);
    if(selectedSlot!==null&&target>=0&&target!==selectedSlot&&positions[target]===positions[selectedSlot]) {
      act(g=>assignSlot(ownClub(g),selectedSlot,id));setSelectedSlot(null);return;
    }
    setSelectedSlot(target>=0?(selectedSlot===target?null:target):selectedSlot);
  };
  const chooseReserve=(id:number)=>{
    if(selectedSlot===null)return;
    const player=club.squad.find(item=>item.id===id);
    if(!player||!available(player)||player.position!==positions[selectedSlot])return;
    act(g=>assignSlot(ownClub(g),selectedSlot,id));setSelectedSlot(null);
  };
  return <>
    <Panel title="Formation & style">
      <View style={s.row}>{(Object.keys(FORMATIONS) as Formation[]).map(f=><View key={f}>
        <Button title={`${club.formation===f?'Selected: ':''}${f}`} secondary={club.formation!==f} onPress={()=>{act(g=>{const c=ownClub(g);c.formation=f;c.lineup=autoLineup(c);});setSelectedSlot(null);}} id={`formation-${f}`}/>
        <FitNote label={fit.formations[f].label}/>
      </View>)}</View>
      <Note>4-3-3 rewards strong forwards · 5-3-2 rewards strong defenders · 4-4-2 suits strong midfield or a balanced squad.</Note>
      <Note>Best fit for this squad: {fit.best.formation} · {fit.best.style}.</Note>
      {([
        ['Possession','Rewards passing and composure; control the ball for fewer, better chances and restrict the opponent.'],
        ['Counter-attack','Rewards speed and shooting; concede some possession for more dangerous breaks.'],
        ['High press','Rewards stamina and tackling; creates chances at both ends and raises late-match injury risk.'],
      ] as [PlayStyle,string][]).map(([style,description])=><View key={style} style={s.separator}>
        <Button title={`${club.style===style?'Selected: ':''}${style}`} secondary={club.style!==style}
          onPress={()=>act(g=>{ownClub(g).style=style;})} id={`style-${style.toLowerCase().replaceAll(' ','-')}`}/>
        <FitNote label={fit.styles[style].label}/>
        <Note>{description}</Note>
      </View>)}
      <Button title="Pick best available XI" secondary onPress={()=>act(g=>{const c=ownClub(g);c.lineup=autoLineup(c);})}/>
    </Panel>
    <Panel title="Starting XI">
      <FitNote label={fit.formations[club.formation].label}/>
      <FitNote label={fit.styles[club.style].label}/>
      <Note>{selectedSlot===null?'Tap a pitch player, then an eligible reserve or same-position teammate to swap.':'Choose a matching-position reserve or teammate.'} Unavailable players cannot be selected from the bench.</Note>
      <PitchBoard formation={club.formation} players={club.squad} playerIds={slots} selectedId={selectedSlot===null?null:slots[selectedSlot]}
        onPressPlayer={selectPitchPlayer} benchIds={reserves} onPressBench={chooseReserve}/>
    </Panel>
  </>;
}
export function TransfersPanel() {
  const {game,act}=useGame();if(!game) return null;
  const club=ownClub(game);
  return <>
    <Panel title="Your transfer listings">
      <Note>{money(game.cash)} available · {club.squad.length}/{MAX_SQUAD_SIZE} players. Offers arrive after matches.</Note>
      {!game.listings.length&&<Note>No players listed. List a player from Squad to invite offers.</Note>}
      {game.listings.map(l=>{
        const p=club.squad.find(p=>p.id===l.playerId);if(!p) return null;
        return <View key={l.playerId} style={s.separator}>
          <Text style={s.heading}>{formatPlayerName(p)}</Text>
          <Note>{l.offers.length}/{l.maxOffers} offers received · estimated value {money(playerValue(p))}</Note>
          <Button title="Withdraw listing" secondary onPress={()=>act(g=>withdrawListing(g,p.id))}/>
          {!l.offers.length&&<Note>No offers yet. Play a match to advance interest.</Note>}
          {l.offers.map(o=><View key={o.id} style={s.separator}>
            <Line label={game.clubs.find(c=>c.id===o.clubId)!.name} value={money(o.amount)}/>
            <Button title={`Accept offer for ${formatPlayerName(p)}`} disabled={!canSell(game,p)} onPress={()=>act(g=>acceptOffer(g,p.id,o.id))} id={`accept-${o.id}`}/>
          </View>)}
        </View>;
      })}
    </Panel>
    <Panel title="Players available">
      <Note>Market partially refreshes each matchday. Sales preserve minimum positional cover. Purchases and accepted offers save immediately.</Note>
      {game.market.map(({player:p,price})=><View key={p.id} style={s.separator}>
        <Line label={`${formatPlayerName(p)} · ${p.subPosition}`} value={`${p.overall} OVR`}/>
        <Note>Age {p.age} · Shooting {Math.round(p.shooting)} · Passing {Math.round(p.passing)} · Tackling {Math.round(p.tackling)}</Note>
        <Button title={`Sign · ${money(price)}`} disabled={game.cash<price||club.squad.length>=MAX_SQUAD_SIZE} onPress={()=>act(g=>buyPlayer(g,p.id))} id={`buy-${p.id}`}/>
      </View>)}
    </Panel>
  </>;
}
