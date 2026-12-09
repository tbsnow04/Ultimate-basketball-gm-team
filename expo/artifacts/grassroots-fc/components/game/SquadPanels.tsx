import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { startingXI } from '@/game/lineup';
import { ATTRIBUTES, playerValue } from '@/game/players';
import { hasFacility } from '@/game/progression';
import { gameRandom } from '@/game/random';
import { acceptOffer, buyPlayer, canSell, listPlayer, quickSellPlayer, withdrawListing } from '@/game/transfers';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import { Button, Line, money, Note, Panel, s } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, playerBadgeExplanations } from './playerBadges';
export function SquadPanel() {
  const {game,act}=useGame();const [expanded,setExpanded]=useState<number|null>(null);
  if(!game) return null;
  const club=ownClub(game),starters=startingXI(club).map(p=>p.id);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  return <Panel title={`Your squad · ${club.squad.length}/${MAX_SQUAD_SIZE}`}>
    <Note>Tap details to inspect attributes. Potential stays hidden until Scouting is built.</Note>
    {club.squad.map(p=><View key={p.id} style={s.separator}>
      <Line label={`${formatPlayerName(p,duplicateIds)} · ${p.subPosition}`} value={`${p.overall} OVR`}/>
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
export function TransfersPanel() {
  const {game,act}=useGame();if(!game) return null;
  const club=ownClub(game);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const marketDuplicateIds=duplicateSurnamePlayerIds([
    ...club.squad,...game.academy.players,...game.academy.candidates,...game.market.map(item=>item.player),
  ]);
  return <>
    <Panel title="Your transfer listings">
      <Note>{money(game.cash)} available · {club.squad.length}/{MAX_SQUAD_SIZE} players. Offers arrive after matches.</Note>
      {!game.listings.length&&<Note>No players listed. List a player from Squad to invite offers.</Note>}
      {game.listings.map(l=>{
        const p=club.squad.find(p=>p.id===l.playerId);if(!p) return null;
        return <View key={l.playerId} style={s.separator}>
           <Text style={s.heading}>{formatPlayerName(p,duplicateIds)}</Text>
          <Note>{l.offers.length}/{l.maxOffers} offers received · estimated value {money(playerValue(p))}</Note>
          <Button title="Withdraw listing" secondary onPress={()=>act(g=>withdrawListing(g,p.id))}/>
          {!l.offers.length&&<Note>No offers yet. Play a match to advance interest.</Note>}
          {l.offers.map(o=><View key={o.id} style={s.separator}>
            <Line label={game.clubs.find(c=>c.id===o.clubId)!.name} value={money(o.amount)}/>
             <Button title={`Accept offer for ${formatPlayerName(p,duplicateIds)}`} disabled={!canSell(game,p)} onPress={()=>act(g=>acceptOffer(g,p.id,o.id))} id={`accept-${o.id}`}/>
          </View>)}
        </View>;
      })}
    </Panel>
    <Panel title="Players available">
      <Note>Market partially refreshes each matchday. Sales preserve minimum positional cover. Purchases and accepted offers save immediately.</Note>
      {game.market.map(({player:p,price})=><View key={p.id} style={s.separator}>
         <Line label={`${formatPlayerName(p,marketDuplicateIds)} · ${p.subPosition}`} value={`${p.overall} OVR`}/>
        <Note>Age {p.age} · Shooting {Math.round(p.shooting)} · Passing {Math.round(p.passing)} · Tackling {Math.round(p.tackling)}</Note>
        <Button title={`Sign · ${money(price)}`} disabled={game.cash<price||club.squad.length>=MAX_SQUAD_SIZE} onPress={()=>act(g=>buyPlayer(g,p.id))} id={`buy-${p.id}`}/>
      </View>)}
    </Panel>
  </>;
}
