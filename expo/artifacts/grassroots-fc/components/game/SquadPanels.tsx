import React, { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import colors from '@/constants/colors';
import { ownClub } from '@/game/game';
import { startingXI } from '@/game/lineup';
import { ATTRIBUTES, playerValue } from '@/game/players';
import { hasFacility } from '@/game/progression';
import { gameRandom } from '@/game/random';
import { acceptOffer, buyPlayer, canSell, changeAskingPrice, listPlayer, quickSellPlayer, toggleShortlist, withdrawListing } from '@/game/transfers';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import { createLoanOffers } from '@/game/academy';
import {
  Button, CompactActionSheet, CompactPlayerRow, money, Note, Panel, PillChip, SegmentedControl, s,
} from './UI';
import type { CompactAction, CompactDetail } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, playerBadgeExplanations } from './playerBadges';
import { ratingBubbleColor } from './lineupUi';
type SquadAvailabilityView='squad'|'injuries';
export function SquadPanel({view,onViewChange,onOpenPlayer}:{
  view:SquadAvailabilityView;onViewChange:(view:SquadAvailabilityView)=>void;onOpenPlayer:(id:number)=>void;
}) {
  const {game,act}=useGame();const [selectedPlayerId,setSelectedPlayerId]=useState<number|null>(null);
  if(!game) return null;
  const club=ownClub(game),starters=startingXI(club).map(p=>p.id);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const unavailable=club.squad.filter(player=>player.injury>0||player.ban>0);
  const selected=club.squad.find(player=>player.id===selectedPlayerId);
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
        {id:`action-profile-${selected.id}`,title:'View profile and stats',onPress:()=>onOpenPlayer(selected.id)},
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
export function TransfersPanel({onOpenPlayer,onOpenContract}:{
  onOpenPlayer:(id:number)=>void;onOpenContract:(id:number)=>void;
}) {
  const {game,act}=useGame();
  const [sheet,setSheet]=useState<{
    title:string;description?:string;details:CompactDetail[];actions:CompactAction[];
    actionStyle?:'buttons'|'list';ratingOverall?:number;
  }|null>(null);
  const [tab,setTab]=useState<'Market'|'Shortlist'|'Offers'|'Squad Hub'>('Market');
  const [filter,setFilter]=useState<'All'|'Listed'|'Ending'|'On loan'>('All');
  const [pricePlayerId,setPricePlayerId]=useState<number|null>(null),[priceDraft,setPriceDraft]=useState(0);
  if(!game) return null;
  const club=ownClub(game);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const marketDuplicateIds=duplicateSurnamePlayerIds([
    ...club.squad,...game.academy.players,...game.academy.candidates,...game.market.map(item=>item.player),
  ]);
  const totalWages=club.squad.filter(player=>!player.onLoan).reduce((sum,player)=>sum+player.contract.weeklyWage,0);
  const ending=club.squad.filter(player=>player.contract.endSeason<=game.season).length;
  const openSquadSheet=(player:typeof club.squad[number])=>{
    const listing=game.listings.find(item=>item.playerId===player.id);
    const actions:CompactAction[]=[
      {id:`hub-profile-${player.id}`,title:'View profile and stats',onPress:()=>onOpenPlayer(player.id)},
      listing
        ?{id:`hub-change-price-${player.id}`,title:'Change asking price',
          hint:`Listed at ${money(listing.askingPrice??playerValue(player))}`,
          secondary:true,onPress:()=>{
            setPriceDraft(listing.askingPrice??playerValue(player));setPricePlayerId(player.id);
          }}
        :{id:`hub-list-${player.id}`,title:'List for transfer',hint:'Add to transfer list',
          secondary:true,disabled:!canSell(game,player),
          onPress:()=>act(state=>listPlayer(state,player.id,gameRandom(state)))},
      ...(listing?[{id:`hub-unlist-${player.id}`,title:'Take off the transfer list',secondary:true,
        onPress:()=>act(state=>withdrawListing(state,player.id))}]:[]),
      {id:`hub-contract-${player.id}`,title:'Offer new contract',secondary:true,
        onPress:()=>onOpenContract(player.id)},
      ...(player.age<=21&&!player.onLoan?[{id:`hub-loan-${player.id}`,title:'Loan out',secondary:true,
        onPress:()=>act(state=>createLoanOffers(state,player.id,'first_team'))}]:[]),
      {id:`hub-quick-sale-${player.id}`,title:'Quick sale',
        hint:`60% · ${money(Math.round(playerValue(player)*.6))} now`,danger:true,
        disabled:club.squad.length<=11||player.onLoan,onPress:()=>act(state=>quickSellPlayer(state,player.id))},
    ];
    setSheet({title:formatPlayerName(player,duplicateIds),
      description:`${player.position} · ${player.age} · ${money(player.contract.weeklyWage)}/wk · ${
        player.contract.endSeason===game.season?'until this season':`until S${player.contract.endSeason}`
      } · value ${money(playerValue(player))}`,
      details:[],actions,actionStyle:'list',ratingOverall:player.overall});
  };
  const listings=game.listings.flatMap(listing=>{
    const player=club.squad.find(item=>item.id===listing.playerId);
    return player?[{listing,player}]:[];
  });
  const hubPlayers=club.squad.filter(player=>filter==='All'
    ||(filter==='Listed'&&game.listings.some(item=>item.playerId===player.id))
    ||(filter==='Ending'&&player.contract.endSeason<=game.season)
    ||(filter==='On loan'&&player.onLoan));
  const openListing=(player:typeof club.squad[number],listing:typeof game.listings[number])=>{
    setSheet({
      title:formatPlayerName(player,duplicateIds),description:'Transfer offer',
      details:[
        {label:'Asking price',value:money(listing.askingPrice??playerValue(player))},
        {label:'Offers received',value:`${listing.offers.length}/${listing.maxOffers}`},
        ...(!listing.offers.length?[{label:'Next step',value:'Play a match to advance interest.'}]:[]),
      ],
      actions:[
        {id:`offers-profile-${player.id}`,title:'View profile and stats',onPress:()=>onOpenPlayer(player.id)},
        {id:`offers-price-${player.id}`,title:'Change asking price',secondary:true,onPress:()=>{
          setPriceDraft(listing.askingPrice??playerValue(player));setPricePlayerId(player.id);
        }},
        {id:`offers-withdraw-${player.id}`,title:'Take off the transfer list',secondary:true,
          onPress:()=>act(state=>withdrawListing(state,player.id))},
        ...listing.offers.map(offer=>({
          id:`action-accept-offer-${offer.id}`,
          title:`Accept ${game.clubs.find(c=>c.id===offer.clubId)?.name??'Club'} · ${money(offer.amount)}`,
          disabled:!canSell(game,player),onPress:()=>act(state=>acceptOffer(state,player.id,offer.id)),
        })),
      ],
    });
  };
  const marketRows=tab==='Shortlist'?game.market.filter(item=>game.shortlist.includes(item.player.id)):game.market;
  return <>
    <View style={styles.transfersHeader}>
      <Text testID="transfers-title" style={styles.transfersTitle}>Transfers</Text>
      <Text style={styles.cashLabel}>Cash <Text style={styles.cashValue}>{money(game.cash)}</Text></Text>
    </View>
    <SegmentedControl id="transfers-tab" options={[
      {value:'Market',label:'Market'},
      {value:'Shortlist',label:'Shortlist'},
      {value:'Offers',label:`Offers (${listings.reduce((sum,item)=>sum+item.listing.offers.length,0)})`},
      {value:'Squad Hub',label:'Squad Hub'},
    ]} value={tab} onChange={value=>setTab(value as typeof tab)}/>
    {tab==='Market'||tab==='Shortlist'?<Panel title={tab==='Market'?'Players available':'Shortlist'}>
      <Note>{money(game.cash)} available · market players receive a default contract when signed.</Note>
      {!marketRows.length&&<Note>{tab==='Shortlist'?'Your shortlist is empty.':'No players available.'}</Note>}
      {marketRows.map(({player,price})=><CompactPlayerRow key={player.id} id={`compact-market-player-${player.id}`}
        name={formatPlayerName(player,marketDuplicateIds)} position={player.position} age={player.age} overall={player.overall}
        status={`${money(price)} · ${money(player.contract.weeklyWage)}/wk`}
        onPress={()=>setSheet({
          title:formatPlayerName(player,marketDuplicateIds),description:`${player.position} · age ${player.age} · ${player.overall} OVR`,
          details:[{label:'Price',value:money(price)},{label:'Weekly wage',value:money(player.contract.weeklyWage)},
            {label:'Estimated value',value:money(playerValue(player))}],
          actions:[
            {id:`action-market-profile-${player.id}`,title:'View profile and stats',onPress:()=>onOpenPlayer(player.id)},
            {id:`action-market-shortlist-${player.id}`,title:game.shortlist.includes(player.id)?'Remove from shortlist':'Add to shortlist',
              secondary:true,onPress:()=>act(state=>toggleShortlist(state,player.id))},
            {id:`action-market-buy-${player.id}`,title:`Sign · ${money(price)}`,
              disabled:game.cash<price||club.squad.length>=MAX_SQUAD_SIZE,
              onPress:()=>act(state=>buyPlayer(state,player.id))},
          ],
        })}/>)}
    </Panel>:null}
    {tab==='Offers'?<Panel title="Your transfer offers">
      {!listings.length&&<Note>No players listed. Use Squad Hub to list a player.</Note>}
      {listings.map(({player,listing})=><CompactPlayerRow key={player.id} id={`compact-listed-player-${player.id}`}
        name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
        status={`Listed · ${money(listing.askingPrice??playerValue(player))} · ${listing.offers.length}/${listing.maxOffers} offers`}
        onPress={()=>openListing(player,listing)}/>)}
    </Panel>:null}
    {tab==='Squad Hub'?<>
      <View style={s.panel}>
        <View style={styles.summaryStrip}>
          <HubMetric label="Squad" value={`${club.squad.length} / ${MAX_SQUAD_SIZE}`}/>
          <HubMetric label="Wages" value={`${money(totalWages)}/wk`}/>
          <HubMetric label="Ending" value={String(ending)}/>
        </View>
        <View style={styles.filterRow}>{(['All','Listed','Ending','On loan'] as const).map(value=><PillChip key={value}
          title={value} selected={filter===value} id={`hub-filter-${value.toLowerCase().replaceAll(' ','-')}`}
          onPress={()=>setFilter(value)}/>)}</View>
        {!hubPlayers.length&&<Note>No players match this filter.</Note>}
        {hubPlayers.map(player=>{
          const listing=game.listings.find(item=>item.playerId===player.id);
          const status=player.injury>0?`Injured · ${player.injury} ${player.injury===1?'game':'games'}`
            :listing?`Listed · ${money(listing.askingPrice??playerValue(player))}`
              :player.contract.endSeason<=game.season?'Ends this season'
                :player.onLoan?'On loan':`Ends S${player.contract.endSeason}`;
          const statusTone=player.injury>0?'red':listing||player.onLoan?'blue'
            :player.contract.endSeason<=game.season?'amber':'muted';
          return <CompactPlayerRow key={player.id} id={`compact-hub-player-${player.id}`}
            name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
            status={status} statusTone={statusTone} presentation="hub"
            weeklyWage={player.contract.weeklyWage} value={playerValue(player)}
            onPress={()=>openSquadSheet(player)}/>;
        })}
      </View>
    </>:null}
    <CompactActionSheet visible={!!sheet} title={sheet?.title??'Player'}
      description={sheet?.description} details={sheet?.details} actions={sheet?.actions??[]}
      actionStyle={sheet?.actionStyle} ratingOverall={sheet?.ratingOverall}
      onClose={()=>setSheet(null)}/>
    <Modal transparent visible={pricePlayerId!==null} animationType="fade" onRequestClose={()=>setPricePlayerId(null)}>
      <View style={styles.priceBackdrop}>
        <View style={styles.priceCard}>
          <Text style={s.heading}>Change asking price</Text>
          <Text style={styles.priceValue}>{money(priceDraft)}</Text>
          <View style={s.row}>
            <Button title="− £5k" secondary onPress={()=>setPriceDraft(Math.max(500,priceDraft-5000))}/>
            <Button title="+ £5k" secondary onPress={()=>setPriceDraft(priceDraft+5000)}/>
          </View>
          <Button title="Save asking price" id="save-asking-price" onPress={()=>{
            if(pricePlayerId!==null)act(state=>changeAskingPrice(state,pricePlayerId,priceDraft));
            setPricePlayerId(null);
          }}/>
          <Button title="Cancel" secondary onPress={()=>setPricePlayerId(null)}/>
        </View>
      </View>
    </Modal>
  </>;
}
function HubMetric({label,value}:{label:string;value:string}) {
  return <View style={styles.hubMetric}><Text style={s.note}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}
const styles=StyleSheet.create({
  transfersHeader:{minHeight:36,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  transfersTitle:{fontSize:colors.text.lg,fontWeight:'800',color:colors.light.foreground},
  cashLabel:{fontSize:colors.text.sm,color:colors.light.mutedForeground},
  cashValue:{fontWeight:'700',color:colors.light.foreground},
  filterRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:colors.space[1]},
  summaryStrip:{flexDirection:'row',gap:colors.space[1]},
  hubMetric:{flex:1,minWidth:0,padding:colors.space[1],borderRadius:colors.radius,backgroundColor:colors.light.secondary},
  metricValue:{fontWeight:'800',fontSize:colors.text.md,color:colors.light.foreground},
  priceBackdrop:{position:'absolute',top:0,right:0,bottom:0,left:0,flex:1,justifyContent:'center',padding:colors.space[3],backgroundColor:colors.light.shadow},
  priceCard:{width:'100%',maxWidth:420,alignSelf:'center',backgroundColor:colors.light.card,borderRadius:colors.radiusLarge,
    padding:colors.space[3],gap:colors.space[2]},
  priceValue:{fontSize:colors.text.xl,fontWeight:'800',textAlign:'center',color:colors.light.foreground},
});
