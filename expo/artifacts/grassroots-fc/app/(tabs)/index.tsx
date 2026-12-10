import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { beginRoundToHalfTime, finishHalfTimeRound, markHalfTimeReached } from '@/game/game';
import { getPartialMatchResult } from '@/game/sim';
import type { HalfTimeChoices, MatchResult } from '@/game/types';
import { ClubPanel, FinancesPanel, GroundPanel, LeaguePanel } from '@/components/game/ClubPanels';
import { MatchPlayback } from '@/components/game/MatchPlayback';
import { SquadPanel, TransfersPanel } from '@/components/game/SquadPanels';
import { LineupScreen } from '@/components/game/LineupScreen';
import { DebugPanel } from '@/components/game/DebugPanel';
import { AcademyPanel } from '@/components/game/AcademyPanel';
import { PlayerScreens } from '@/components/game/PlayerScreens';
import { Button, money, Note, Panel, s } from '@/components/game/UI';
const sections=['Club','Squad','Tactics','Transfers','Academy','League','Finances','Ground','Debug'] as const;
type Section=typeof sections[number];
export default function GameScreen() {
  const {game,ready,error,saveStatus,act,retryLoad,retrySave,newGame,restoreBackup,clearError}=useGame();
  const [section,setSection]=useState<Section>('Club'),[lineupReturnSection,setLineupReturnSection]=useState<Section>('Club');
  const [squadView,setSquadView]=useState<'squad'|'injuries'>('squad');
  const [transferLanding,setTransferLanding]=useState<'market'|'ending'>('market');
  const [playerScreen,setPlayerScreen]=useState<{playerId:number;mode:'profile'|'renewal'|'market'}|null>(null);
  const [confirmReset,setConfirmReset]=useState(false),[showPlayback,setShowPlayback]=useState(false),[playbackAtFullTime,setPlaybackAtFullTime]=useState(false);
  const insets=useSafeAreaInsets();
  const pageInsets=Platform.OS==='web'
    ?{paddingTop:'env(safe-area-inset-top, 0px)',paddingBottom:'env(safe-area-inset-bottom, 0px)'}
    :{paddingTop:insets.top,paddingBottom:insets.bottom};
  const navigateSection=(name:Section)=>{
    if(name==='Tactics'&&section!=='Tactics')setLineupReturnSection(section);
    if(name==='Squad')setSquadView('squad');
    if(name==='Transfers')setTransferLanding('market');
    setSection(name);
  };
  const openInjuries=()=>{setSquadView('injuries');setSection('Squad');};
  const openEndingContracts=()=>{setTransferLanding('ending');setSection('Transfers');};
  const openPlayer=(playerId:number)=>setPlayerScreen({playerId,mode:'profile'});
  const openMarketPlayer=(playerId:number)=>setPlayerScreen({playerId,mode:'market'});
  const openContract=(playerId:number)=>setPlayerScreen({playerId,mode:'renewal'});
  const playerOverlay=game&&playerScreen
    ?<PlayerScreens key={`${playerScreen.playerId}-${playerScreen.mode}`} game={game} playerId={playerScreen.playerId}
      mode={playerScreen.mode} onModeChange={mode=>setPlayerScreen(current=>current?{...current,mode}:null)}
      onClose={()=>setPlayerScreen(null)} act={act}/>
    :null;
  const pendingRound=game?.pendingRound??null;
  const pendingHome=pendingRound&&game?game.clubs.find(club=>club.id===pendingRound.match.homeId):undefined;
  const pendingAway=pendingRound&&game?game.clubs.find(club=>club.id===pendingRound.match.awayId):undefined;
  const playbackMatch=pendingRound&&pendingHome&&pendingAway
    ?getPartialMatchResult(pendingHome,pendingAway,pendingRound.match)
    :game?.lastMatch??null;
  if(ready&&game&&playbackMatch&&(showPlayback||pendingRound)) return <View style={[styles.playbackPage,pageInsets]}>
     <View style={styles.playbackContainer}><MatchPlayback game={game} match={playbackMatch} pendingRound={pendingRound}
      onClose={()=>setShowPlayback(false)} startAtFullTime={playbackAtFullTime}
       onOpenPlayer={openPlayer}
      initialHalfTime={pendingRound?.stage==='halftime'} onHalfTimeReached={()=>{act(markHalfTimeReached);}}
       onContinueHalfTime={(choices:HalfTimeChoices)=>{
         setShowPlayback(true);
        let result:MatchResult|null=null;
        const ok=act(next=>{finishHalfTimeRound(next,choices);result=next.lastMatch;});
        return ok?result:null;
      }}
     /></View>{playerOverlay}
  </View>;
  if(ready&&game&&section==='Tactics')return <View style={[styles.page,pageInsets]}>
    <LineupScreen onBack={()=>setSection(lineupReturnSection)} onOpenPlayer={openPlayer}/>
    {playerOverlay}
  </View>;
  return <View style={[styles.page,pageInsets]}>
    <ScrollView key={section} testID="whole-screen-scroll" style={styles.screenScroll} contentContainerStyle={styles.screenScrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.container}>
        <View style={styles.header}>
          <View><Text style={styles.title}>Grassroots FC</Text></View>
          {game&&<Text style={s.value}>{money(game.cash)}</Text>}
        </View>
        {ready&&<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navigation} contentContainerStyle={styles.navContent}>
          {sections.map(name=><Button key={name} title={name} secondary={section!==name} id={`nav-${name.toLowerCase()}`} onPress={()=>navigateSection(name)}/>)}
        </ScrollView>}
        {ready&&game&&(game.cash<0||game.debtWarning)&&<View style={styles.debtNotice} accessibilityRole="alert">
          <Text style={styles.debtText}>{game.cash<0
            ?`Board warning: club is ${money(Math.abs(game.cash))} in debt. Player purchases and development are frozen until cash is positive.`
            :'Board warning: the club fell below £0 this season. Purchases and development are available again while cash is positive.'}</Text>
        </View>}
        <View style={styles.content}>
        {!!error&&<Panel title={ready?'Action needs attention':'Could not load your game'}>
          <Text style={[s.text,{color:colors.light.destructive}]}>{error}</Text>
          <View style={s.row}>
            <Button title={ready?'Retry saving':'Retry loading'} onPress={ready?retrySave:retryLoad}/>
            {!ready&&<Button title="Restore recovery save" secondary onPress={restoreBackup}/>}
            {ready&&<Button title="Dismiss" secondary onPress={clearError}/>}
          </View>
          {!ready&&<Note>The existing save is preserved. A new game only replaces it after confirmation below.</Note>}
        </Panel>}
        {!ready&&!error&&<ActivityIndicator size="large" color={colors.light.primary}/>}
        {ready&&game&&<>
            {section==='Club'&&<ClubPanel onPlayMatch={()=>{if(act(beginRoundToHalfTime)){setPlaybackAtFullTime(false);setSection('Club');setShowPlayback(true);}}} onViewLatestMatch={()=>{setPlaybackAtFullTime(true);setShowPlayback(true);}} onOpenAcademy={()=>setSection('Academy')} onOpenInjuries={openInjuries} onOpenEndingContracts={openEndingContracts}/>}
          {section==='Squad'&&<SquadPanel view={squadView} onViewChange={setSquadView} onOpenPlayer={openPlayer}/>}
          {section==='Transfers'&&<TransfersPanel onOpenPlayer={openPlayer} onOpenMarketPlayer={openMarketPlayer}
            onOpenContract={openContract} initialTab={transferLanding==='ending'?'Squad Hub':'Market'}
            initialFilter={transferLanding==='ending'?'Ending':'All'}/>}
            {section==='Academy'&&<AcademyPanel/>}
          {section==='League'&&<LeaguePanel/>}
          {section==='Finances'&&<FinancesPanel/>}
          {section==='Ground'&&<GroundPanel/>}
          {section==='Debug'&&<DebugPanel/>}
        </>}
        <View style={styles.footer}>
          <Note>{saveStatus}. Saves are local to this browser or phone, not synced between devices.</Note>
          {saveStatus.startsWith('Not saved')&&<Button title="Retry save" secondary onPress={retrySave}/>}
          <Button title={confirmReset?'Cancel new game':'New game'} secondary onPress={()=>setConfirmReset(!confirmReset)} id="new-game"/>
          {confirmReset&&<Panel title="Replace this career?">
            <Note>This replaces the active save with a fresh career. The previous valid save is retained as a recovery copy.</Note>
            <Button title="Confirm: start new career" onPress={()=>{newGame();setConfirmReset(false);setSection('Club');}} id="confirm-new-game"/>
          </Panel>}
        </View>
        </View>
      </View>
    </ScrollView>
    {playerOverlay}
  </View>;
}
const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:colors.light.background},
  playbackPage:{flex:1,backgroundColor:colors.light.background},
  playbackContainer:{flex:1,width:'100%',maxWidth:900,alignSelf:'center'},
  screenScroll:{flex:1},screenScrollContent:{flexGrow:1},
  container:{flexGrow:1,width:'100%',maxWidth:900,alignSelf:'center'},
    header:{paddingHorizontal:colors.space[3],paddingVertical:colors.space[2],flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[2]},
    title:{fontSize:colors.text.xl,fontWeight:'700',color:colors.light.foreground},
    navigation:{flexGrow:0,maxHeight:60,borderBottomWidth:1,borderColor:colors.light.border},
    navContent:{paddingHorizontal:colors.space[3],paddingBottom:colors.space[2],gap:colors.space[1]},
    debtNotice:{marginHorizontal:colors.space[3],marginTop:colors.space[1],padding:colors.space[2],borderRadius:colors.radius,backgroundColor:colors.light.warning},
    debtText:{color:colors.light.warningForeground,fontSize:colors.text.md,fontWeight:'600'},
    content:{flexGrow:1,padding:colors.space[2],gap:colors.space[2],paddingBottom:colors.space[3]},
    footer:{paddingHorizontal:colors.space[2],paddingVertical:colors.space[2],gap:colors.space[1]},
});
