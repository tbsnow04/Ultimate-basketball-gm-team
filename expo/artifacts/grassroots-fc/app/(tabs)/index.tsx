import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { playRound } from '@/game/game';
import { ClubPanel, FinancesPanel, GroundPanel, LeaguePanel } from '@/components/game/ClubPanels';
import { MatchPlayback } from '@/components/game/MatchPlayback';
import { SquadPanel, TacticsPanel, TransfersPanel } from '@/components/game/SquadPanels';
import { DebugPanel } from '@/components/game/DebugPanel';
import { Button, money, Note, Panel, s } from '@/components/game/UI';
const sections=['Club','Squad','Tactics','Transfers','League','Finances','Ground','Debug'] as const;
type Section=typeof sections[number];
export default function GameScreen() {
  const {game,ready,error,saveStatus,act,retryLoad,retrySave,newGame,restoreBackup,clearError}=useGame();
  const [section,setSection]=useState<Section>('Club'),[confirmReset,setConfirmReset]=useState(false),[showPlayback,setShowPlayback]=useState(false),[playbackAtFullTime,setPlaybackAtFullTime]=useState(false);
  const insets=useSafeAreaInsets();
  if(ready&&game&&showPlayback&&game.lastMatch) return <View style={[styles.playbackPage,{paddingTop:Platform.OS==='web'?67:insets.top,paddingBottom:Platform.OS==='web'?34:insets.bottom}]}>
    <View style={styles.playbackContainer}><MatchPlayback game={game} match={game.lastMatch} onClose={()=>setShowPlayback(false)} startAtFullTime={playbackAtFullTime}/></View>
  </View>;
  return <View style={[styles.page,{paddingTop:Platform.OS==='web'?67:insets.top,paddingBottom:Platform.OS==='web'?34:insets.bottom}]}>
    <View style={styles.container}>
      <View style={styles.header}>
        <View><Text style={styles.title}>Grassroots FC</Text><Note>Football management prototype</Note></View>
        {game&&<Text style={s.value}>{money(game.cash)}</Text>}
      </View>
      {ready&&<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navigation} contentContainerStyle={styles.navContent}>
        {sections.map(name=><Button key={name} title={name} secondary={section!==name} id={`nav-${name.toLowerCase()}`} onPress={()=>setSection(name)}/>)}
      </ScrollView>}
      {ready&&game&&(game.cash<0||game.debtWarning)&&<View style={styles.debtNotice} accessibilityRole="alert">
        <Text style={styles.debtText}>{game.cash<0
          ?`Board warning: club is ${money(Math.abs(game.cash))} in debt. Player purchases and development are frozen until cash is positive.`
          :'Board warning: the club fell below £0 this season. Purchases and development are available again while cash is positive.'}</Text>
      </View>}
      <ScrollView key={section} style={styles.content} contentContainerStyle={styles.contentInner}>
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
           {section==='Club'&&<ClubPanel onPlayMatch={()=>{if(act(playRound)){setPlaybackAtFullTime(false);setSection('Club');setShowPlayback(true);}}} onViewLatestMatch={()=>{setPlaybackAtFullTime(true);setShowPlayback(true);}}/>}
          {section==='Squad'&&<SquadPanel/>}
          {section==='Tactics'&&<TacticsPanel/>}
          {section==='Transfers'&&<TransfersPanel/>}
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
      </ScrollView>
    </View>
  </View>;
}
const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:colors.light.background},
  playbackPage:{flex:1,backgroundColor:colors.light.background},
  playbackContainer:{flex:1,width:'100%',maxWidth:900,alignSelf:'center'},
  container:{flex:1,width:'100%',maxWidth:900,alignSelf:'center'},
  header:{paddingHorizontal:20,paddingVertical:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
  title:{fontSize:26,fontWeight:'700',color:colors.light.foreground},
  navigation:{flexGrow:0,maxHeight:64,borderBottomWidth:1,borderColor:colors.light.border},
  navContent:{paddingHorizontal:20,paddingBottom:12,gap:7},
  debtNotice:{marginHorizontal:16,marginTop:8,padding:12,borderRadius:6,backgroundColor:colors.light.warning},
  debtText:{color:colors.light.warningForeground,fontSize:14,fontWeight:'600'},
  content:{flex:1},contentInner:{padding:16,gap:14,paddingBottom:32},
  footer:{paddingVertical:16,gap:12},
});
