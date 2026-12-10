import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '@/constants/colors';
import { playerValue, ATTRIBUTES } from '@/game/players';
import { isRenewalOfferTooLow, PLAYER_ROLES, renewalDemand, renewalOfferChance, seasonalWageCost,
  setPlayerLeavingAtExpiry, submitRenewalOffer } from '@/game/contracts';
import { createLoanOffers } from '@/game/academy';
import { gameRandom } from '@/game/random';
import { canSell, listPlayer, quickSellPlayer, toggleShortlist, withdrawListing } from '@/game/transfers';
import { canSubmitTransferOffer, marketAskingPrice, signFreeAgent, submitPreContract,
  submitTransferOffer } from '@/game/transferMarket';
import type { GameState, Player, PlayerRole } from '@/game/types';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import { academyScoutCost, scoutTransferPlayer } from '@/game/academy';
import { duplicateSurnamePlayerIds, formatPlayerName, playerBadgeExplanations } from './playerBadges';
import { Button, Line, money, Note, PillChip, SegmentedControl, s } from './UI';
import { ratingBubbleColor } from './lineupUi';

const c=colors.light;
type ViewMode='profile'|'renewal'|'market';
export function PlayerScreens({game,playerId,mode,onModeChange,onClose,act}:{
  game:GameState;playerId:number;mode:ViewMode;onModeChange:(mode:ViewMode)=>void;onClose:()=>void;
  act:(change:(game:GameState)=>void)=>boolean;
}) {
  const insets=useSafeAreaInsets();
  const safeInsets=Platform.OS==='web'
    ?{paddingTop:'env(safe-area-inset-top, 0px)',paddingBottom:'env(safe-area-inset-bottom, 0px)'}
    :{paddingTop:insets.top,paddingBottom:insets.bottom};
  const marketItem=game.market.find(item=>item.player.id===playerId);
  const player=game.clubs.flatMap(club=>club.squad).find(item=>item.id===playerId)
    ??game.market.find(item=>item.player.id===playerId)?.player
    ??game.freeAgents.find(item=>item.id===playerId)
    ??game.academy.players.find(item=>item.id===playerId)
    ??game.academy.candidates.find(item=>item.id===playerId);
  const [tab,setTab]=useState<'This season'|'At the club'|'Career'>('This season');
  const [more,setMore]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [wage,setWage]=useState(0),[length,setLength]=useState(3),[role,setRole]=useState<PlayerRole>('Squad');
  const counterOffer=game.transferBids.find(item=>item.playerId===playerId&&item.status==='countered');
  const [offerFee,setOfferFee]=useState(counterOffer?.counterAmount??marketItem?.price??0);
  const club=game.clubs.find(item=>item.squad.some(squadPlayer=>squadPlayer.id===playerId));
  const duplicateIds=useMemo(()=>duplicateSurnamePlayerIds([
    ...game.clubs.flatMap(item=>item.squad),...game.market.map(item=>item.player),...game.freeAgents,
  ]),[game.clubs,game.market,game.freeAgents]);
  const demand=player?renewalDemand(player,game.division):null;
  useEffect(()=>{
    if(player&&demand) {
      setWage(mode==='renewal'||mode==='market'?demand.weeklyWage:player.contract.weeklyWage);
      setLength(demand.length);setRole(demand.role);setFeedback('');
    }
  },[mode,player?.id]);
  useEffect(()=>{
    if(counterOffer?.counterAmount)setOfferFee(counterOffer.counterAmount);
  },[counterOffer?.id,counterOffer?.counterAmount]);
  if(!player)return null;
  const name=formatPlayerName(player,duplicateIds);
  const existing=player.seasonStats;
  const atClubId=club?.id;
  const selectedStats=tab==='This season'
    ?existing.filter(item=>item.season===game.season)
    :tab==='At the club'&&atClubId
      ?existing.filter(item=>item.clubId===atClubId)
      :existing;
  const aggregate=selectedStats.reduce((sum,item)=>({
    appearances:sum.appearances+item.appearances,goals:sum.goals+item.goals,assists:sum.assists+item.assists,
    ratingTotal:sum.ratingTotal+item.ratingTotal,yellowCards:sum.yellowCards+item.yellowCards,
    redCards:sum.redCards+item.redCards,playerOfMatch:sum.playerOfMatch+item.playerOfMatch,
    cleanSheets:sum.cleanSheets+item.cleanSheets,
  }),{appearances:0,goals:0,assists:0,ratingTotal:0,yellowCards:0,redCards:0,playerOfMatch:0,cleanSheets:0});
  const averageRating=aggregate.appearances?Math.round(aggregate.ratingTotal/aggregate.appearances*10)/10:0;
  const tenureStats=club?existing.filter(item=>item.clubId===club.id).map(item=>item.season):[];
  const joinedSeason=club?(player.joinedSeason??(tenureStats.length?Math.min(...tenureStats):1)):undefined;
  const listed=game.listings.find(item=>item.playerId===player.id);
  const canOfferRenewal=Boolean(club?.id===game.ownClubId);
  const targetClub=marketItem?.clubId?game.clubs.find(item=>item.id===marketItem.clubId):undefined;
  const marketPrice=marketItem?.price??(player?marketAskingPrice(player,game.season):0);
  const freeAgent=Boolean(marketItem&&!marketItem.clubId);
  const shortlistContains=game.shortlist.includes(playerId);
  const ownSquadSize=game.clubs.find(item=>item.id===game.ownClubId)?.squad.length??0;
  const scoutCost=academyScoutCost(game);
  const existingPreContract=game.preContracts.find(item=>item.playerId===playerId);
  const renewalOffer={weeklyWage:wage,length,role};
  const offerChance=demand&&player.contract&&isRenewalOfferTooLow(player,renewalOffer,game.division)
    ?0:demand?renewalOfferChance(player,renewalOffer,game.division):0;
  const attempts=player.contract.attemptsSeason===game.season?player.contract.attempts:0;
  const talksClosed=(player.contract.talksClosedUntilSeason??0)>game.season;
  const finishOffer=()=>{
    const outcome:{result?:{accepted:boolean;chance:number;talksClosed:boolean}}={};
    const ok=act(state=>{outcome.result=submitRenewalOffer(state,player.id,renewalOffer);});
    const result=outcome.result;
    if(!ok||!result)return;
    setFeedback(result.accepted
      ?`${player.name} accepted the new deal.`
      :result.talksClosed?'The offer was too low. Talks are closed until next season.':`The offer was rejected. ${Math.min(3,attempts+1)} of 3 attempts used.`);
  };
  const listedAction=()=>{
    if(listed)act(state=>withdrawListing(state,player.id));
    else act(state=>listPlayer(state,player.id,gameRandom(state)));
  };
  const quickSell=()=>{
    if(!club||club.id!==game.ownClubId)return;
    act(state=>{quickSellPlayer(state,player.id);});onClose();
  };
  const leaveAtExpiry=()=>{
    act(state=>setPlayerLeavingAtExpiry(state,player.id,true));
    setFeedback(`${player.name} will leave when this contract expires.`);
  };
  const sendMarketOffer=()=>{
    if(!marketItem)return;
    const ok=act(state=>{
      if(freeAgent)signFreeAgent(state,player.id);
      else submitTransferOffer(state,player.id,offerFee);
    });
    if(ok) {
      if(freeAgent)onClose();
      else setFeedback(`£${offerFee.toLocaleString('en-GB')} offer sent. The club replies after the next round.`);
    }
  };
  const submitPreContractOffer=()=>{
    const outcome:{value?:{accepted:boolean;chance:number}}={};
    const ok=act(state=>{outcome.value=submitPreContract(state,player.id,game.ownClubId,renewalOffer);});
    if(ok&&outcome.value)setFeedback(outcome.value.accepted
      ?'Pre-contract agreed. The player joins next season.'
      :`Pre-contract declined · ${outcome.value.chance}% chance.`);
  };

  const screenContent=<View style={[styles.screen,safeInsets]}>
      {mode==='market'
        ?<View style={styles.header}>
          <Button title="‹ Back" secondary id="player-screen-back" onPress={onClose}/>
          <View style={{flex:1}}/>
          <Button title={shortlistContains?'★ Shortlisted':'☆ Shortlist'} secondary id="market-shortlist"
            onPress={()=>act(state=>toggleShortlist(state,player.id))}/>
        </View>
        :<View style={styles.header}>
          <Button title="‹ Back" secondary id="player-screen-back" onPress={mode==='renewal'?()=>onModeChange('profile'):onClose}/>
          <Text style={styles.title}>{mode==='renewal'?'Contract renewal':'Squad Hub'}</Text>
        </View>}
      {mode==='market'&&marketItem&&
        <ScrollView contentContainerStyle={styles.content}>
          <View style={s.panel}>
            <View style={styles.profileHeader}>
              <Text style={[styles.overall,{backgroundColor:ratingBubbleColor(player.overall)}]}>{player.overall}</Text>
              <View style={{flex:1}}>
                <Text style={styles.playerName}>{name}</Text>
                <Text style={s.note}>{player.position} · {player.age} · {targetClub?.name??'Free agent'}</Text>
                {player.potentialRange&&
                  <Text style={styles.form}>Potential {player.potentialRange.min}–{player.potentialRange.max} (scouted)</Text>}
              </View>
            </View>
            {!player.potentialRange&&<Button title={`Scout potential · ${money(scoutCost)}`}
              secondary id="market-scout-potential" disabled={game.cash<0||game.cash<scoutCost}
              onPress={()=>act(state=>scoutTransferPlayer(state,player.id))}/>}
          </View>
          <View style={s.panel}>
            <View style={styles.attributeGrid}>{ATTRIBUTES.map(attribute=>{
              const value=Math.round(player[attribute]);
              return <View key={attribute} style={styles.attribute}>
                <Line label={attribute[0]!.toUpperCase()+attribute.slice(1)} value={value}/>
                <View style={styles.attributeTrack}><View style={[styles.attributeFill,{width:`${value}%`}]}/></View>
              </View>;
            })}</View>
          </View>
          <View style={s.panel}>
            <Line label="Value" value={money(playerValue(player))}/>
            {!freeAgent&&<Line label="Asking price" value={`about ${money(marketPrice)}`}/>}
            <Line label="Contract" value={freeAgent?'Free agent':`Until ${player.contract.endSeason} · ${money(player.contract.weeklyWage)}/wk`}/>
            <Line label="Wants" value={`${player.contract.role} · ${renewalDemand(player,game.division).length} years`}/>
            <Note>25% relegation clause</Note>
          </View>
          {freeAgent
            ?<View style={styles.marketOffer}>
              <Text style={styles.sectionLabel}>FREE AGENT</Text>
              <Text style={s.note}>No transfer fee. Agree a new contract when signing.</Text>
              {!!feedback&&<Text accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</Text>}
              <Button title="Sign free agent" id="market-sign-free-agent"
                disabled={ownSquadSize>=MAX_SQUAD_SIZE||game.cash<0} onPress={sendMarketOffer}/>
            </View>
            :<View style={styles.marketOffer}>
              <Text style={styles.sectionLabel}>YOUR OFFER TO {targetClub?.name.toUpperCase()??'THE CLUB'}</Text>
              <View style={styles.offerRow}>
                <Button title="−" secondary id="market-fee-minus" onPress={()=>setOfferFee(Math.max(500,offerFee-5_000))}/>
                <Text style={styles.wageValue}>{money(offerFee)}</Text>
                <Button title="+" secondary id="market-fee-plus" onPress={()=>setOfferFee(offerFee+5_000)}/>
              </View>
              <View style={styles.marketQuickOffers}>
                <Button title="Value" secondary id="market-offer-value" onPress={()=>setOfferFee(playerValue(player))}/>
                <Button title="Value +10%" secondary id="market-offer-value-plus" onPress={()=>
                  setOfferFee(Math.round(playerValue(player)*1.1/500)*500)}/>
                <Button title="Asking price" secondary id="market-offer-asking" onPress={()=>setOfferFee(marketPrice)}/>
              </View>
              <Text style={[s.note,offerFee<marketPrice&&offerFee>=marketPrice*.8&&styles.counterHint]}>
                {offerFee>=marketPrice?'At or above asking price · likely accepted.'
                  :offerFee>=marketPrice*.8?'Below asking price · likely to be countered.'
                    :'Too far below asking price · likely rejected.'}
              </Text>
              {!!feedback&&<Text accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</Text>}
              <Button title="Submit offer" id="market-submit-offer"
                disabled={!canSubmitTransferOffer(game,player.id)||game.cash<0}
                onPress={sendMarketOffer}/>
              <Note>The club replies after the next round. If accepted, you then agree wages and contract length.</Note>
            </View>}
          {targetClub&&game.round>=8&&player.contract.endSeason===game.season&&!existingPreContract&&
            <View style={styles.marketOffer}>
              <Text style={styles.sectionLabel}>FREE TRANSFER NEXT SEASON</Text>
              <Text style={s.note}>The contract ends this season. Offer wages and terms now; no fee is paid.</Text>
              <View style={styles.offerRow}>
                <Button title="−" secondary onPress={()=>setWage(Math.max(0,wage-100))}/>
                <Text style={styles.wageValue}>{money(wage)}/wk</Text>
                <Button title="+" secondary onPress={()=>setWage(wage+100)}/>
              </View>
              <View style={s.row}>{[1,2,3,4,5].map(years=><PillChip key={years} title={`${years} yr`}
                selected={length===years} id={`precontract-length-${years}`} onPress={()=>setLength(years)}/>)}</View>
              <View style={s.row}>{PLAYER_ROLES.map(item=><PillChip key={item} title={item}
                selected={role===item} id={`precontract-role-${item.toLowerCase().replaceAll(' ','-')}`}
                onPress={()=>setRole(item)}/>)}</View>
              <Button title="Offer pre-contract" id="market-precontract-submit" onPress={submitPreContractOffer}/>
            </View>}
          {existingPreContract&&
            <Note>Agreed to join {game.clubs.find(item=>item.id===existingPreContract.toClubId)?.name??'another club'} next season for free.</Note>}
        </ScrollView>}
      {mode==='renewal'&&demand
        ?<ScrollView contentContainerStyle={styles.content}>
          <View style={s.panel}>
            <View style={styles.profileHeader}>
              <Text style={[styles.overall,{backgroundColor:ratingBubbleColor(player.overall)}]}>{player.overall}</Text>
              <View style={{flex:1}}>
                <Text style={styles.playerName}>{name}</Text>
                <Text style={s.note}>{player.position} · {player.age} · {player.contract.role.toLowerCase()}</Text>
                <Text style={player.contract.endSeason===game.season?styles.renewalWarning:s.note}>Contract ends {player.contract.endSeason===game.season
                  ?'this season':`in season ${player.contract.endSeason}`}</Text>
              </View>
            </View>
            <View style={s.row}>
              <View style={styles.summaryCell}><Text style={s.note}>NOW</Text><Text style={s.value}>{money(player.contract.weeklyWage)}/wk</Text></View>
              <View style={styles.summaryCell}><Text style={s.note}>HE WANTS</Text><Text style={s.value}>{money(demand.weeklyWage)}/wk</Text></View>
              <View style={styles.summaryCell}><Text style={s.note}>FOR</Text><Text style={s.value}>{demand.length} yrs · {demand.role}</Text></View>
            </View>
            <Note>25% relegation clause</Note>
          </View>
          <View style={s.panel}>
            <Text style={styles.sectionLabel}>YOUR OFFER</Text>
            <View style={styles.offerRow}>
              <Text style={s.text}>Wage</Text>
              <Button title="−" secondary id="contract-wage-minus" onPress={()=>setWage(Math.max(0,wage-100))}/>
              <Text style={styles.wageValue}>{money(wage)}/wk</Text>
              <Button title="+" secondary id="contract-wage-plus" onPress={()=>setWage(wage+100)}/>
            </View>
            <Text style={s.note}>Length</Text>
            <View style={s.row}>{[1,2,3,4,5].map(years=><Button key={years} title={String(years)}
              secondary={length!==years} id={`contract-length-${years}`} onPress={()=>setLength(years)}/>)}</View>
            <Text style={s.note}>Role</Text>
            <View style={s.row}>{PLAYER_ROLES.map(playerRole=><Button key={playerRole} title={playerRole}
              secondary={role!==playerRole} id={`contract-role-${playerRole.toLowerCase().replaceAll(' ','-')}`}
              onPress={()=>setRole(playerRole)}/>)}</View>
            <Line label="Chance he signs" value={`${offerChance}% · ${offerChance>=75?'Good':offerChance>=50?'Fair':'Low'}`}/>
            <View style={styles.meter}><View style={[styles.meterFill,{width:`${offerChance}%`}]}/></View>
            <Note>Wage bill {wage-player.contract.weeklyWage>=0?'+':''}{money(wage-player.contract.weeklyWage)}/wk · about {
              money(seasonalWageCost(wage-player.contract.weeklyWage))
            } a season</Note>
            <Note>Attempts this season: {attempts}/3. Wage matters most; role and contract length also affect acceptance.</Note>
            {talksClosed&&<Note>Contract talks are closed until next season.</Note>}
            {!!feedback&&<Text accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</Text>}
            <Button title="Offer contract" id="offer-contract" disabled={attempts>=3||talksClosed}
              onPress={finishOffer}/>
            <View style={s.row}>
              <Button title={`Sell now · ${money(Math.round(playerValue(player)*.6))}`} secondary
                disabled={!canSell(game,player)} id="renewal-sell-now" onPress={quickSell}/>
              <Button title="Let him leave" secondary id="renewal-let-leave" onPress={leaveAtExpiry}/>
            </View>
            <Note>Without a renewal, he leaves for free at the end of season {player.contract.endSeason}.</Note>
          </View>
        </ScrollView>
        :mode==='profile'?<ScrollView contentContainerStyle={styles.content} testID="player-profile-scroll">
          <View style={s.panel}>
            <View style={styles.profileHeader}>
              <Text style={[styles.overall,{backgroundColor:ratingBubbleColor(player.overall)}]}>{player.overall}</Text>
              <View style={{flex:1}}>
                <Text style={styles.playerName}>{name}</Text>
                <Text style={s.note}>{player.position} · {player.age} · {club
                  ?`at the club since season ${joinedSeason}`:'free agent'}</Text>
                <Text style={styles.form}>Form: {player.history.length
                  ?(player.history.reduce((sum,value)=>sum+value,0)/player.history.length).toFixed(1)+' avg in last '+player.history.length
                  :'No recent appearances'}</Text>
              </View>
            </View>
            {playerBadgeExplanations(player).map(item=><Note key={item}>{item}</Note>)}
          </View>
          <View style={s.panel}>
            <View style={styles.attributeGrid}>{ATTRIBUTES.map(attribute=>{
              const value=Math.round(player[attribute]);
              return <View key={attribute} style={styles.attribute}>
                <Line label={attribute[0]!.toUpperCase()+attribute.slice(1)} value={value}/>
                <View style={styles.attributeTrack}><View style={[styles.attributeFill,{width:`${value}%`}]}/></View>
              </View>;
            })}</View>
          </View>
          <View style={s.panel}>
            <SegmentedControl id="player-stats" options={[
              {value:'This season',label:'This season'},
              {value:'At the club',label:'At the club'},
              {value:'Career',label:'Career'},
            ]} value={tab} onChange={value=>setTab(value as typeof tab)}/>
            <View style={styles.statGrid}>
              <Stat label="Apps" value={aggregate.appearances}/><Stat label="Goals" value={aggregate.goals}/>
              <Stat label="Assists" value={aggregate.assists}/><Stat label="Avg rating" value={aggregate.appearances?averageRating.toFixed(1):'–'}/>
              <Stat label="Yellow cards" value={aggregate.yellowCards}/><Stat label="Red cards" value={aggregate.redCards}/>
              <Stat label="Player of match" value={aggregate.playerOfMatch}/>
              {(player.position==='GK'||player.position==='DEF')&&<Stat label="Clean sheets" value={aggregate.cleanSheets}/>}
            </View>
          </View>
          <View style={s.panel}>
            <Text style={styles.sectionLabel}>SEASON BY SEASON</Text>
            {!existing.length?<Note>No match history yet.</Note>:existing.slice().sort((a,b)=>b.season-a.season||b.clubName.localeCompare(a.clubName)).map((line,index)=>
              <View key={`${line.season}-${line.clubId}-${index}`} style={styles.historyRow}>
                <Text style={styles.historySeason}>S{line.season}</Text><Text numberOfLines={1} style={styles.historyClub}>{line.clubName}</Text>
                <Text style={styles.historyValue}>{line.appearances}</Text><Text style={styles.historyValue}>{line.goals}</Text>
                <Text style={styles.historyValue}>{line.assists}</Text><Text style={styles.historyValue}>{line.averageRating.toFixed(1)}</Text>
              </View>)}
            {!!existing.length&&<Text style={s.note}>Season · Club · Apps · Goals · Assists · Rating</Text>}
          </View>
          <View style={s.panel}>
            <Text style={styles.contractSummary}>
              {money(player.contract.weeklyWage)}/wk · <Text style={player.contract.endSeason===game.season
                ?styles.contractEnding:styles.contractRegular}>ends {player.contract.endSeason===game.season
                  ?'this season':`S${player.contract.endSeason}`}</Text> · value {money(playerValue(player))}
            </Text>
            <Note>25% relegation clause</Note>
            {!!player.contract.leaveAtExpiry&&<Note>Leaving at the end of this season.</Note>}
            <View style={styles.contractActions}>
              <View style={styles.contractActionSlot}>
              <Button title="New contract" id="player-new-contract" disabled={!canOfferRenewal}
                onPress={()=>onModeChange('renewal')}/>
              </View>
              <View style={styles.contractActionSlot}>
              <Button title={listed?'Take off list':'List'} secondary id="player-list-toggle"
                disabled={!club||club.id!==game.ownClubId||(!listed&&!canSell(game,player))}
                onPress={listedAction}/>
              </View>
              <View style={styles.contractActionSlot}>
              <Button title="More" secondary id="player-more-actions" onPress={()=>setMore(!more)}/>
              </View>
            </View>
            {more&&<View style={styles.moreActions}>
              {canOfferRenewal&&<Button title="Quick sale" secondary id="player-more-quick-sale"
                disabled={!canSell(game,player)} onPress={quickSell}/>}
              {canOfferRenewal&&player.age<=21&&!player.onLoan&&<Button title="Create loan offers" secondary
                id="player-more-loan" onPress={()=>{
                  const ok=act(state=>{createLoanOffers(state,player.id,'first_team');});
                  setFeedback(ok?'Loan offers created. Review them in the Academy screen.':'Could not create loan offers.');
                }}/>}
              {canOfferRenewal&&<Button title="Mark to leave at expiry" secondary id="player-more-leave"
                onPress={leaveAtExpiry}/>}
            </View>}
            {!!feedback&&<Text accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</Text>}
          </View>
        </ScrollView>:null}
    </View>;
  return Platform.OS==='web'
    ?<View testID="player-screen-overlay" style={styles.webOverlay}>{screenContent}</View>
    :<Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>{screenContent}</Modal>;
}

function Stat({label,value}:{label:string;value:string|number}) {
  return <View style={styles.statCell}><Text style={styles.statValue}>{value}</Text><Text style={s.note}>{label}</Text></View>;
}

const styles=StyleSheet.create({
  webOverlay:{position:'absolute',top:0,right:0,bottom:0,left:0,zIndex:10000,backgroundColor:c.background},
  screen:{flex:1,width:'100%',backgroundColor:c.background},
  header:{minHeight:56,paddingHorizontal:colors.space[2],flexDirection:'row',alignItems:'center',gap:colors.space[2],
    borderBottomWidth:1,borderColor:c.border},
  title:{fontSize:colors.text.lg,fontWeight:'700',color:c.foreground},
  content:{padding:colors.space[2],gap:colors.space[2],paddingBottom:colors.space[5]},
  summaryCell:{flex:1,minWidth:86,padding:colors.space[1],backgroundColor:c.secondary,borderRadius:colors.radius,gap:4},
  offerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[1]},
  wageValue:{flex:1,textAlign:'center',fontSize:colors.text.lg,fontWeight:'800',color:c.foreground},
  meter:{height:8,borderRadius:colors.radiusPill,backgroundColor:c.secondary,overflow:'hidden'},
  meterFill:{height:'100%',backgroundColor:c.primary,borderRadius:colors.radiusPill},
  feedback:{fontSize:colors.text.sm,fontWeight:'600',color:c.primary},
  counterHint:{color:c.yellow,fontWeight:'600'},
  marketOffer:{padding:colors.space[2],gap:colors.space[1],borderWidth:2,borderColor:c.primary,
    borderRadius:colors.radiusLarge,backgroundColor:c.card},
  marketQuickOffers:{flexDirection:'row',flexWrap:'wrap',gap:colors.space[1]},
  profileHeader:{flexDirection:'row',alignItems:'center',gap:colors.space[2]},
  overall:{width:64,height:64,textAlign:'center',textAlignVertical:'center',overflow:'hidden',borderRadius:colors.radius,
    backgroundColor:c.primary,color:c.primaryForeground,fontSize:colors.text.xl,fontWeight:'800',paddingTop:14},
  playerName:{fontSize:colors.text.lg,fontWeight:'800',color:c.foreground},
  form:{fontSize:colors.text.sm,fontWeight:'600',color:c.primary,paddingTop:4},
  attributeGrid:{flexDirection:'row',flexWrap:'wrap',gap:colors.space[2]},
  attribute:{width:'47%',gap:2},
  attributeTrack:{height:6,backgroundColor:c.secondary,borderRadius:colors.radiusPill,overflow:'hidden'},
  attributeFill:{height:'100%',backgroundColor:c.primary,borderRadius:colors.radiusPill},
  statGrid:{flexDirection:'row',flexWrap:'wrap',gap:colors.space[1]},
  statCell:{width:'32%',minHeight:58,justifyContent:'center',padding:colors.space[1],backgroundColor:c.secondary,borderRadius:colors.radius},
  statValue:{fontSize:colors.text.lg,fontWeight:'800',color:c.foreground},
  historyRow:{minHeight:34,flexDirection:'row',alignItems:'center',gap:colors.space[1],borderBottomWidth:1,borderColor:c.border},
  historySeason:{width:30,fontWeight:'700',color:c.foreground},
  historyClub:{flex:1,color:c.foreground},
  historyValue:{width:30,textAlign:'right',fontVariant:['tabular-nums'],color:c.foreground},
  sectionLabel:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:colors.tracking.compact,color:c.mutedForeground},
  renewalWarning:{fontSize:colors.text.sm,fontWeight:'700',color:c.destructive,paddingTop:2},
  contractSummary:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  contractEnding:{color:c.yellow},
  contractRegular:{color:c.mutedForeground},
  contractActions:{flexDirection:'row',alignItems:'stretch',gap:colors.space[1]},
  contractActionSlot:{flex:1,minWidth:0},
  moreActions:{gap:colors.space[1],borderTopWidth:1,borderColor:c.border,paddingTop:colors.space[1]},
});
