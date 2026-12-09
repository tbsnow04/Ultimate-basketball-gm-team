import React, { useState } from 'react';
import { View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { startingXI } from '@/game/lineup';
import { ATTRIBUTES, playerValue } from '@/game/players';
import { hasFacility } from '@/game/progression';
import { gameRandom } from '@/game/random';
import { acceptOffer, buyPlayer, canSell, listPlayer, quickSellPlayer, withdrawListing } from '@/game/transfers';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import {
  Button, CompactActionSheet, CompactPlayerRow, money, Note, Panel, s,
} from './UI';
import type { CompactAction, CompactDetail } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, playerBadgeExplanations } from './playerBadges';
type SquadAvailabilityView='squad'|'injuries';
export function SquadPanel({view,onViewChange}:{
  view:SquadAvailabilityView;onViewChange:(view:SquadAvailabilityView)=>void;
}) {
  const {game,act}=useGame();const [selectedPlayerId,setSelectedPlayerId]=useState<number|null>(null);
  if(!game) return null;
  const club=ownClub(game),starters=startingXI(club).map(p=>p.id);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const unavailable=club.squad.filter(player=>player.injury>0||player.ban>0);
  const selected=club.squad.find(player=>player.id===selectedPlayerId);
  const selectedListed=selected&&game.listings.some(listing=>listing.playerId===selected.id);
  const details:CompactDetail[]=selected?[
    ...playerBadgeExplanations(selected).map((explanation,index)=>({label:`Badge ${index+1}`,value:explanation})),
    ...(selected.injury>0?[{label:'Injury',value:`${selected.injury} ${selected.injury===1?'match':'matches'} remaining`}]:[]),
    ...(selected.ban>0?[{label:'Suspension',value:`${selected.ban} ${selected.ban===1?'match':'matches'} remaining`}]:[]),
    ...ATTRIBUTES.map(attr=>({label:attr[0]!.toUpperCase()+attr.slice(1),value:String(Math.round(selected[attr]))})),
    {label:'Potential',value:hasFacility(game,'scouting')?selected.potential:'Hidden'},
    {label:'Estimated value',value:money(playerValue(selected))},
    {label:'Last five match ratings',value:selected.history.length?selected.history.map(n=>n.toFixed(1)).join(' · '):'No appearances'},
  ]:[];
  const actions:CompactAction[]=selected
    ?view==='injuries'
      ?[{id:'action-back-to-squad',title:'Back to Squad',onPress:()=>onViewChange('squad')}]
      :[
        {id:`action-quick-sell-${selected.id}`,title:`Quick sell · ${money(Math.round(playerValue(selected)*.6))}`,
          disabled:club.squad.length<=11||selected.onLoan,onPress:()=>act(g=>quickSellPlayer(g,selected.id))},
        selectedListed
          ?{id:`action-withdraw-${selected.id}`,title:'Withdraw listing',secondary:true,onPress:()=>act(g=>withdrawListing(g,selected.id))}
          :{id:`action-list-${selected.id}`,title:'Transfer list',secondary:true,disabled:!canSell(game,selected),
            onPress:()=>act(g=>listPlayer(g,selected.id,gameRandom(g)))},
      ]
    :[];
  return <Panel title={view==='injuries'?'Injuries & suspensions':`Your squad · ${club.squad.length}/${MAX_SQUAD_SIZE}`}>
    <View style={s.row}>
      <Button title="Squad" secondary={view!=='squad'} id="squad-view-roster" onPress={()=>onViewChange('squad')}/>
      <Button title={`Injuries & suspensions${unavailable.length?` · ${unavailable.length}`:''}`}
        secondary={view!=='injuries'} id="squad-view-injuries" onPress={()=>onViewChange('injuries')}/>
    </View>
    {view==='injuries'
      ?unavailable.length
        ?unavailable.map(player=><CompactPlayerRow key={player.id} id={`compact-injury-player-${player.id}`}
          name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
          status={[player.injury>0?`injury ${player.injury}`:null,player.ban>0?`ban ${player.ban}`:null].filter(Boolean).join(' · ')}
          onPress={()=>setSelectedPlayerId(player.id)}/>)
        :<Note>No injuries or suspensions.</Note>
      :<>
        <Note>Tap a player for details and actions. Potential stays hidden until Scouting is built.</Note>
        {club.squad.map(player=><CompactPlayerRow key={player.id} id={`compact-squad-player-${player.id}`}
          name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
          status={`${starters.includes(player.id)?'Starting XI':'Reserve'}${player.injury?` · injured ${player.injury}`:''}${player.ban?` · suspended ${player.ban}`:''}`}
          onPress={()=>setSelectedPlayerId(player.id)}/>)}
      </>}
    <CompactActionSheet visible={!!selected} title={selected?formatPlayerName(selected,duplicateIds):'Player'}
      description={selected?`${selected.position} · age ${selected.age} · ${selected.overall} OVR${selected.injury?` · injury ${selected.injury} match(es)`:''}${selected.ban?` · suspension ${selected.ban} match(es)`:''}`:undefined}
      details={details} actions={actions} onClose={()=>setSelectedPlayerId(null)}/>
  </Panel>;
}
export function TransfersPanel() {
  const {game,act}=useGame();
  const [sheet,setSheet]=useState<{title:string;description?:string;details:CompactDetail[];actions:CompactAction[]}|null>(null);
  if(!game) return null;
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
        return <CompactPlayerRow key={l.playerId} id={`compact-listed-player-${p.id}`}
          name={formatPlayerName(p,duplicateIds)} position={p.position} age={p.age} overall={p.overall}
          status={`Listed · ${l.offers.length}/${l.maxOffers} offers`}
          onPress={()=>setSheet({
            title:formatPlayerName(p,duplicateIds),
            description:'Transfer listing',
            details:[
              {label:'Estimated value',value:money(playerValue(p))},
              {label:'Offers received',value:`${l.offers.length}/${l.maxOffers}`},
              ...(!l.offers.length?[{label:'Next step',value:'Play a match to advance interest.'}]:[]),
            ],
            actions:[
              {id:`action-withdraw-listing-${p.id}`,title:'Withdraw listing',secondary:true,onPress:()=>act(g=>withdrawListing(g,p.id))},
              ...l.offers.map(offer=>({
                id:`action-accept-offer-${offer.id}`,
                title:`Accept ${game.clubs.find(c=>c.id===offer.clubId)!.name} · ${money(offer.amount)}`,
                disabled:!canSell(game,p),
                onPress:()=>act(g=>acceptOffer(g,p.id,offer.id)),
              })),
            ],
          })}/>;
      })}
    </Panel>
    <Panel title="Players available">
      <Note>Market partially refreshes each matchday. Sales preserve minimum positional cover. Purchases and accepted offers save immediately.</Note>
      {game.market.map(({player,price})=><CompactPlayerRow key={player.id} id={`compact-market-player-${player.id}`}
        name={formatPlayerName(player,marketDuplicateIds)} position={player.position} age={player.age} overall={player.overall}
        status={money(price)}
        onPress={()=>setSheet({
          title:formatPlayerName(player,marketDuplicateIds),
          description:`${player.position} · age ${player.age} · ${player.overall} OVR`,
          details:[
            {label:'Price',value:money(price)},
            {label:'Shooting',value:Math.round(player.shooting)},
            {label:'Passing',value:Math.round(player.passing)},
            {label:'Tackling',value:Math.round(player.tackling)},
          ],
          actions:[{
            id:`action-market-buy-${player.id}`,
            title:`Sign · ${money(price)}`,
            disabled:game.cash<price||club.squad.length>=MAX_SQUAD_SIZE,
            onPress:()=>act(g=>buyPlayer(g,player.id)),
          }],
        })}/>)}
    </Panel>
    <CompactActionSheet visible={!!sheet} title={sheet?.title??'Player'}
      description={sheet?.description} details={sheet?.details} actions={sheet?.actions??[]}
      onClose={()=>setSheet(null)}/>
  </>;
}
