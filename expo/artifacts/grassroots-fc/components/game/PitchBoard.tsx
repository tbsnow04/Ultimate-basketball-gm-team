import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { FORMATIONS } from '@/game/lineup';
import type { Formation, Player, Position } from '@/game/types';
import { available } from '@/game/lineup';
import { formatPlayerName, playerBadgePrefix } from './playerBadges';

const c=colors.light;
const rowOrder:Position[]=['FWD','MID','DEF','GK'];
const badgeText=(player:Player)=>playerBadgePrefix(player).trim();
const surname=(player:Player)=>player.name.trim().split(/\s+/).at(-1)??player.name;

export function PitchBoard({
  formation,players,playerIds,selectedId,onPressPlayer,benchIds,onPressBench,benchDisabled,
}:{
  formation:Formation;players:Player[];playerIds:(number|null)[];
  selectedId:number|null;onPressPlayer:(id:number)=>void;
  benchIds:number[];onPressBench:(id:number)=>void;benchDisabled?:(player:Player)=>boolean;
}) {
  const positions=FORMATIONS[formation];
  return <View>
    <View style={styles.pitch} testID="pitch-board">
      <View pointerEvents="none" style={styles.boundary}/>
      <View pointerEvents="none" style={styles.halfLine}/>
      <View pointerEvents="none" style={styles.circle}/>
      <View pointerEvents="none" style={styles.goal}/>
      {rowOrder.map(position=>{
        const slots=positions.map((role,index)=>role===position?index:-1).filter(index=>index>=0);
        if(!slots.length)return null;
        return <View key={position} style={styles.row}>
          {slots.map(index=>{
            const id=playerIds[index]??null;
            const player=id===null?undefined:players.find(item=>item.id===id);
            return <Pressable key={`${position}-${index}`} testID={`pitch-player-${id??`empty-${index}`}`}
              accessibilityRole="button" accessibilityLabel={player?`${formatPlayerName(player)}, ${player.overall} overall${player.injury?' injured':''}${player.ban?' suspended':''}`:`Empty ${position} slot`}
              onPress={()=>player&&onPressPlayer(player.id)}
               style={({pressed})=>[styles.marker,selectedId!==null&&selectedId===id&&styles.selected,!player&&styles.empty,pressed&&player&&styles.pressed]}>
              {player?<>
                 {!!badgeText(player)&&<Text numberOfLines={1} style={styles.badges}>{badgeText(player)}</Text>}
                 <Text numberOfLines={1} style={styles.name}>{surname(player)}</Text>
                <Text style={styles.overall}>{player.overall} OVR</Text>
                 {(player.injury>0||player.ban>0)&&<Text style={styles.unavailable}>
                   {[player.injury>0?'INJ':null,player.ban>0?'SUS':null].filter(Boolean).join(' · ')}
                 </Text>}
              </>:<Text style={styles.emptyText}>{position}</Text>}
            </Pressable>;
          })}
        </View>;
      })}
    </View>
    <View style={styles.bench}>
      <Text style={styles.benchTitle}>BENCH / REST OF SQUAD</Text>
      {!benchIds.length&&<Text style={styles.emptyBench}>No other squad players.</Text>}
      <View style={styles.benchRow}>
        {benchIds.map(id=>{
          const player=players.find(item=>item.id===id);
          if(!player)return null;
          const disabled=!available(player)||(benchDisabled?.(player)??false);
          return <Pressable key={id} testID={`pitch-bench-${id}`} accessibilityRole="button"
            accessibilityState={{disabled}} disabled={disabled} onPress={()=>onPressBench(id)}
            style={({pressed})=>[styles.benchItem,selectedId===id&&styles.selectedBench,disabled&&styles.disabled,pressed&&!disabled&&styles.pressed]}>
            <Text numberOfLines={1} style={styles.benchName}>{surname(player)} · {player.overall}</Text>
            <Text style={styles.benchMeta}>{player.position}{badgeText(player)?` · ${badgeText(player)}`:''}{player.injury>0?' · INJ':player.ban>0?' · SUS':''}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={styles.key}>🎓 Academy graduate · ⭐ Wonderkid · INJ injured · SUS suspended</Text>
    </View>
  </View>;
}

const styles=StyleSheet.create({
  pitch:{height:280,backgroundColor:c.pitch,borderWidth:1,borderColor:c.pitchBorder,justifyContent:'space-around',paddingVertical:colors.space[1],overflow:'hidden',position:'relative'},
  boundary:{position:'absolute',top:colors.space[1],bottom:colors.space[1],left:colors.space[1],right:colors.space[1],borderWidth:1,borderColor:c.pitchLine},
  halfLine:{position:'absolute',left:colors.space[1],right:colors.space[1],top:'50%',borderTopWidth:1,borderColor:c.pitchLine},
  circle:{position:'absolute',width:60,height:60,borderWidth:1,borderRadius:30,borderColor:c.pitchLine,left:'50%',top:'50%',transform:[{translateX:-30},{translateY:-30}]},
  goal:{position:'absolute',bottom:colors.space[1],left:'36%',width:'28%',height:10,borderWidth:1,borderBottomWidth:0,borderColor:c.pitchGoal},
  row:{flexDirection:'row',justifyContent:'space-evenly',alignItems:'center',zIndex:1,minHeight:60},
  marker:{width:60,minWidth:60,maxWidth:60,height:60,minHeight:60,maxHeight:60,alignItems:'center',justifyContent:'center',backgroundColor:c.pitchMarker,borderColor:c.border,borderWidth:1,borderRadius:30,paddingHorizontal:colors.space[1],paddingVertical:colors.space[1]},
  name:{fontSize:colors.text.xs,fontWeight:'700',color:c.foreground,maxWidth:54,textAlign:'center'},
  overall:{fontSize:colors.text.xs,fontWeight:'700',color:c.primary,lineHeight:colors.lineHeight.tight},
  badges:{fontSize:colors.text.xs,fontWeight:'700',lineHeight:colors.lineHeight.tight,color:c.primary},
  unavailable:{fontSize:colors.text.xs,fontWeight:'700',lineHeight:colors.lineHeight.tight,color:c.destructive},
  selected:{borderColor:c.yellow,borderWidth:2,backgroundColor:c.pitchSelected},
  empty:{backgroundColor:c.pitchEmpty,borderColor:c.pitchLine,borderStyle:'dashed'},
  emptyText:{fontSize:colors.text.xs,color:c.primaryForeground,fontWeight:'700'},
  pressed:{opacity:.72},
  bench:{paddingTop:colors.space[2],gap:colors.space[1]},
  benchTitle:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:.5,color:c.mutedForeground},
  benchRow:{flexDirection:'row',flexWrap:'wrap',gap:colors.space[1]},
  benchItem:{minHeight:40,minWidth:88,maxWidth:'48%',borderWidth:1,borderColor:c.border,backgroundColor:c.card,paddingHorizontal:colors.space[2],paddingVertical:colors.space[1],justifyContent:'center'},
  selectedBench:{borderColor:c.primary,backgroundColor:c.accent},
  benchName:{fontSize:colors.text.xs,fontWeight:'700',color:c.foreground},
  benchMeta:{fontSize:colors.text.xs,color:c.mutedForeground},
  disabled:{opacity:.55},
  emptyBench:{fontSize:colors.text.sm,color:c.mutedForeground},
  key:{fontSize:colors.text.xs,color:c.mutedForeground,paddingTop:colors.space[1]},
});
