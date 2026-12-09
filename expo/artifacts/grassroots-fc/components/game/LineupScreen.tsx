import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { assignSlot, autoLineup, available, FORMATIONS } from '@/game/lineup';
import { divisionState } from '@/game/league';
import { tacticalFit } from '@/game/tactics';
import type { Formation } from '@/game/types';
import { LineupControls } from './LineupControls';
import { PitchBoard } from './PitchBoard';
import { currentTacticalFitLabel, lineupPitchHeight } from './lineupUi';
import { duplicateSurnamePlayerIds } from './playerBadges';

const c=colors.light;
export function LineupScreen({onBack,onOpenPlayer}:{onBack:()=>void;onOpenPlayer:(id:number)=>void}) {
  const {game,act}=useGame();
  const {height:windowHeight}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const [selectedSlot,setSelectedSlot]=useState<number|null>(null);
  if(!game)return null;
  const club=ownClub(game);
  const usableHeight=windowHeight-insets.top-insets.bottom;
  const pitchHeight=lineupPitchHeight(usableHeight);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const slots=club.lineup.length===11?club.lineup:autoLineup(club);
  const fit=tacticalFit(club);
  const fitLabel=currentTacticalFitLabel(fit,club.formation,club.style);
  const fixture=divisionState(game).schedule[game.round]?.find(item=>item.homeId===club.id||item.awayId===club.id);
  const atHome=fixture?.homeId===club.id;
  const opponentId=fixture?(atHome?fixture.awayId:fixture.homeId):undefined;
  const opponent=game.clubs.find(item=>item.id===opponentId);
  const selectedId=selectedSlot===null?null:slots[selectedSlot]??null;
  const selectedPlayer=selectedId===null?undefined:club.squad.find(player=>player.id===selectedId);
  const starters=slots.filter((id):id is number=>id!==null);
  const reserves=club.squad.filter(player=>!starters.includes(player.id)).map(player=>player.id);
  const positions=FORMATIONS[club.formation];

  const setFormation=(formation:Formation)=>{
    act(state=>{
      const current=ownClub(state);
      current.formation=formation;
      current.lineup=autoLineup(current);
    });
    setSelectedSlot(null);
  };
  const selectPitchPlayer=(id:number)=>{
    const target=slots.indexOf(id);
    const player=club.squad.find(item=>item.id===id);
    if(target<0||!player||!available(player))return;
    if(selectedSlot===null){setSelectedSlot(target);return;}
    if(target===selectedSlot){setSelectedSlot(null);return;}
    if(positions[target]!==positions[selectedSlot])return;
    act(state=>assignSlot(ownClub(state),selectedSlot,id));
    setSelectedSlot(null);
  };
  const chooseReserve=(id:number)=>{
    if(selectedSlot===null) {onOpenPlayer(id);return;}
    const player=club.squad.find(item=>item.id===id);
    if(!player||!available(player)||player.position!==positions[selectedSlot])return;
    act(state=>assignSlot(ownClub(state),selectedSlot,id));
    setSelectedSlot(null);
  };
  const autoPick=()=>{
    act(state=>{
      const current=ownClub(state);
      current.lineup=autoLineup(current);
    });
    setSelectedSlot(null);
  };

  return <ScrollView testID="lineup-screen" style={styles.root} contentContainerStyle={styles.content}
    showsVerticalScrollIndicator={false} scrollEventThrottle={16} keyboardShouldPersistTaps="handled">
    <View style={styles.header}>
      <Pressable testID="lineup-back" accessibilityRole="button" accessibilityLabel="Back to previous section"
        onPress={onBack} style={({pressed})=>[styles.back,pressed&&styles.pressed]}>
        <Feather name="arrow-left" size={20} color={c.foreground}/>
      </Pressable>
      <Text style={styles.title}>Lineup</Text>
      <Text numberOfLines={1} style={styles.nextMatch}>
        Next: {opponent?.name??'No fixture'} ({fixture?(atHome?'H':'A'):'—'})
      </Text>
    </View>
    <LineupControls formation={club.formation} style={club.style} fitLabel={fitLabel}
      onFormationChange={setFormation}
      onStyleChange={style=>act(state=>{ownClub(state).style=style;})}
      onAutoPick={autoPick}/>
    <PitchBoard formation={club.formation} players={club.squad} playerIds={slots} pitchHeight={pitchHeight}
      duplicateIds={duplicateIds} selectedId={selectedId} onPressPlayer={selectPitchPlayer}
      benchIds={reserves} onPressBench={chooseReserve}/>
  </ScrollView>;
}

const styles=StyleSheet.create({
  root:{flex:1,width:'100%'},
  content:{flexGrow:1,width:'100%',maxWidth:560,alignSelf:'center',paddingHorizontal:colors.space[3],
    paddingTop:0,paddingBottom:colors.space[1],gap:colors.space[2]},
  header:{height:40,flexDirection:'row',alignItems:'center',gap:colors.space[2]},
  back:{width:40,height:40,justifyContent:'center',alignItems:'flex-start'},
  title:{fontSize:colors.text.lineup,fontWeight:'700',color:c.foreground},
  nextMatch:{flex:1,textAlign:'right',fontSize:colors.text.sm,color:c.mutedForeground},
  pressed:{opacity:.65},
});
