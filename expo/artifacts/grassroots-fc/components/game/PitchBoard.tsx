import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { FORMATIONS, available } from '@/game/lineup';
import type { Formation, Player, Position } from '@/game/types';
import { formatPlayerName, playerBadgePrefix } from './playerBadges';
import { ratingBubbleColor, shirtNumber } from './lineupUi';

const c=colors.light;
const rowOrder:Position[]=['FWD','MID','DEF','GK'];
const surname=(player:Player)=>player.name.trim().split(/\s+/).at(-1)??player.name;

function unavailableLabel(player:Player):string {
  return [
    player.injury>0?'INJ':null,
    player.ban>0?'SUS':null,
    player.onLoan?'LOAN':null,
  ].filter(Boolean).join(' · ');
}

function positionName(position:Position):string {
  return position==='FWD'?'forward':
    position==='MID'?'midfielder':
    position==='DEF'?'defender':'goalkeeper';
}

export function PitchBoard({
  formation,players,playerIds,selectedId,onPressPlayer,benchIds,onPressBench,benchDisabled,
  allowPitchSwaps=true,
}:{
  formation:Formation;players:Player[];playerIds:(number|null)[];
  selectedId:number|null;onPressPlayer:(id:number)=>void;
  benchIds:number[];onPressBench:(id:number)=>void;benchDisabled?:(player:Player)=>boolean;
  allowPitchSwaps?:boolean;
}) {
  const positions=FORMATIONS[formation];
  const selectedPlayer=selectedId===null?undefined:players.find(player=>player.id===selectedId);
  const stripeCount=Math.ceil(colors.layout.pitchHeight/colors.layout.pitchStripeHeight);
  return <View style={styles.board}>
    <View style={styles.pitch} testID="pitch-board" accessibilityLabel={`${formation} football pitch`}>
      <View pointerEvents="none" style={styles.stripes}>
        {Array.from({length:stripeCount},(_,index)=><View key={index}
          style={[styles.stripe,{backgroundColor:index%2===0?c.pitchStripeA:c.pitchStripeB}]}/>)}
      </View>
      <View pointerEvents="none" style={styles.boundary}/>
      <View pointerEvents="none" style={styles.halfLine}/>
      <View pointerEvents="none" style={styles.centerCircle}/>
      <View pointerEvents="none" style={styles.topPenalty}/>
      <View pointerEvents="none" style={styles.bottomPenalty}/>
      <View pointerEvents="none" style={styles.topGoal}/>
      <View pointerEvents="none" style={styles.bottomGoal}/>
      {rowOrder.map(position=>{
        const slots=positions.map((role,index)=>role===position?index:-1).filter(index=>index>=0);
        if(!slots.length)return null;
        return <View key={position} style={styles.row}>
          {slots.map(index=>{
            const id=playerIds[index]??null;
            const player=id===null?undefined:players.find(item=>item.id===id);
            const isUnavailable=Boolean(player&&!available(player));
            const isSelected=selectedId!==null&&selectedId===id;
            const isEligible=Boolean(player&&selectedPlayer&&selectedId!==null&&!isSelected&&allowPitchSwaps&&
              available(player)&&player.position===selectedPlayer.position);
            const blockedBySelection=Boolean(player&&selectedId!==null&&!isSelected&&allowPitchSwaps&&!isEligible);
            const disabled=!player||isUnavailable||blockedBySelection;
            const badgePrefix=player?playerBadgePrefix(player):'';
            const status=player?unavailableLabel(player):'';
            const label=player
              ?`${formatPlayerName(player)}, shirt ${shirtNumber(formation,index)}, ${player.overall} overall${status?`, ${status}`:''}`
              :`Empty ${position} slot`;
            return <Pressable key={`${position}-${index}`} testID={`pitch-player-${id??`empty-${index}`}`}
              accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected:isSelected}}
              disabled={disabled} onPress={()=>player&&onPressPlayer(player.id)}
              style={({pressed})=>[
                styles.playerCell,
                (isUnavailable||blockedBySelection)&&styles.dimmed,
                pressed&&!disabled&&styles.pressed,
              ]}>
              {player?<>
                <View style={[styles.marker,isSelected&&styles.selectedMarker,isEligible&&styles.eligibleMarker]}>
                  <Text style={styles.shirtNumber}>{shirtNumber(formation,index)}</Text>
                  {player.wonderkidGem&&player.wonderkidDiscovered&&
                    <Text testID={`wonderkid-star-${player.id}`} style={styles.wonderkidStar}>⭐</Text>}
                  <View style={[styles.ratingBubble,{backgroundColor:ratingBubbleColor(player.overall)}]}>
                    <Text style={styles.ratingText}>{player.overall}</Text>
                  </View>
                </View>
                <Text numberOfLines={1} style={styles.playerName}>
                  {player.academyGraduate?'🎓 ':''}{surname(player)}
                </Text>
                {!!status&&<Text style={styles.unavailable}>{status}</Text>}
              </>:<View style={[styles.marker,styles.emptyMarker]}>
                <Text style={styles.emptyText}>{position}</Text>
              </View>}
            </Pressable>;
          })}
        </View>;
      })}
    </View>
    <View style={styles.bench}>
      <View style={styles.benchHeader}>
        <Text style={styles.benchTitle}>BENCH</Text>
        {selectedPlayer&&<Text numberOfLines={1} style={styles.swapHint}>
          Tap a {positionName(selectedPlayer.position)} to swap with {playerBadgePrefix(selectedPlayer)}{surname(selectedPlayer)}
        </Text>}
      </View>
      {!benchIds.length&&<Text style={styles.emptyBench}>No other squad players.</Text>}
      {!!benchIds.length&&<ScrollView style={styles.benchScroll} contentContainerStyle={styles.benchGrid}
        showsVerticalScrollIndicator={false} nestedScrollEnabled>
        {benchIds.map(id=>{
          const player=players.find(item=>item.id===id);
          if(!player)return null;
          const unavailable=!available(player);
          const eligible=Boolean(selectedPlayer&&selectedId!==null&&player.position===selectedPlayer.position&&
            !unavailable&&!(benchDisabled?.(player)??false));
          const disabled=unavailable||(selectedId!==null&&!eligible)||(benchDisabled?.(player)??false);
          const status=unavailableLabel(player);
          return <Pressable key={id} testID={`pitch-bench-${id}`} accessibilityRole="button"
            accessibilityLabel={`${formatPlayerName(player)}, ${player.overall} overall, ${player.position}${status?`, ${status}`:''}`}
            accessibilityState={{disabled}}
            disabled={disabled} onPress={()=>onPressBench(id)}
            style={({pressed})=>[
              styles.benchItem,
              eligible&&styles.eligible,
              disabled&&styles.dimmed,
              pressed&&!disabled&&styles.pressed,
            ]}>
            <View style={styles.benchTopLine}>
              <Text style={styles.benchOverall}>{player.overall}</Text>
              <Text style={styles.benchPosition}>{player.position}</Text>
            </View>
            <View style={styles.benchNameLine}>
              <Text numberOfLines={1} style={styles.benchName}>{playerBadgePrefix(player)}{surname(player)}</Text>
              {!!status&&<Text style={styles.benchStatus}>{status}</Text>}
            </View>
          </Pressable>;
        })}
      </ScrollView>}
    </View>
  </View>;
}

const styles=StyleSheet.create({
  board:{gap:colors.space[2]},
  pitch:{height:colors.layout.pitchHeight,borderWidth:1,borderColor:c.pitchBorder,
    borderRadius:colors.radiusLarge,backgroundColor:c.pitch,justifyContent:'space-around',
    paddingVertical:colors.space[4],overflow:'hidden',position:'relative'},
  stripes:{position:'absolute',top:0,right:0,bottom:0,left:0,overflow:'hidden'},
  stripe:{height:colors.layout.pitchStripeHeight,width:'100%'},
  boundary:{position:'absolute',top:colors.space[2],bottom:colors.space[2],left:colors.space[2],right:colors.space[2],
    borderWidth:1,borderColor:c.pitchLine,borderRadius:colors.radius},
  halfLine:{position:'absolute',left:colors.space[2],right:colors.space[2],top:'50%',borderTopWidth:1,borderColor:c.pitchLine},
  centerCircle:{position:'absolute',width:96,height:96,borderWidth:1,borderRadius:48,borderColor:c.pitchLine,
    left:'50%',top:'50%',transform:[{translateX:-48},{translateY:-48}]},
  topPenalty:{position:'absolute',top:colors.space[2],left:'24%',width:'52%',height:68,borderWidth:1,borderTopWidth:0,borderColor:c.pitchLine},
  bottomPenalty:{position:'absolute',bottom:colors.space[2],left:'24%',width:'52%',height:68,borderWidth:1,borderBottomWidth:0,borderColor:c.pitchLine},
  topGoal:{position:'absolute',top:colors.space[2],left:'38%',width:'24%',height:24,borderWidth:1,borderTopWidth:0,borderColor:c.pitchLine},
  bottomGoal:{position:'absolute',bottom:colors.space[2],left:'38%',width:'24%',height:24,borderWidth:1,borderBottomWidth:0,borderColor:c.pitchLine},
  row:{flexDirection:'row',justifyContent:'space-around',alignItems:'center',zIndex:1},
  playerCell:{minWidth:56,maxWidth:78,flex:1,minHeight:60,alignItems:'center',justifyContent:'flex-start'},
  marker:{width:colors.layout.playerMarkerSize,height:colors.layout.playerMarkerSize,alignItems:'center',justifyContent:'center',
    backgroundColor:c.pitchMarker,borderColor:c.pitchMarker,borderWidth:1,borderRadius:colors.radiusPill,position:'relative'},
  selectedMarker:{borderColor:c.lineupSelected,borderWidth:4},
  eligibleMarker:{borderColor:c.lineupSelected,borderWidth:2},
  shirtNumber:{fontSize:colors.text.md,fontWeight:'800',color:c.primary,lineHeight:colors.lineHeight.body},
  ratingBubble:{position:'absolute',top:-6,right:-8,width:colors.layout.ratingBubbleWidth,
    minHeight:colors.layout.ratingBubbleHeight,borderRadius:colors.radiusPill,justifyContent:'center',alignItems:'center'},
  ratingText:{fontSize:colors.text.xs,fontWeight:'800',lineHeight:colors.lineHeight.tight,color:c.primaryForeground},
  wonderkidStar:{position:'absolute',top:-8,left:-7,fontSize:colors.text.sm,lineHeight:colors.lineHeight.small,
    textShadowColor:c.shadow,textShadowOffset:{width:0,height:1},textShadowRadius:2},
  playerName:{maxWidth:78,marginTop:colors.space[1],fontSize:colors.text.sm,fontWeight:'700',color:c.primaryForeground,
    textAlign:'center',textShadowColor:c.pitchTextShadow,textShadowOffset:{width:0,height:1},textShadowRadius:2},
  unavailable:{maxWidth:78,fontSize:colors.text.xs,fontWeight:'800',color:c.primaryForeground,
    textAlign:'center',textShadowColor:c.pitchTextShadowStrong,textShadowOffset:{width:0,height:1},textShadowRadius:2},
  emptyMarker:{backgroundColor:c.pitchEmpty,borderColor:c.pitchLine,borderStyle:'dashed'},
  emptyText:{fontSize:colors.text.xs,color:c.primaryForeground,fontWeight:'700'},
  eligible:{borderColor:c.lineupSelected,borderWidth:2},
  dimmed:{opacity:.5},
  pressed:{opacity:.72},
  bench:{gap:colors.space[1]},
  benchHeader:{minHeight:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  benchTitle:{fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.normal,color:c.mutedForeground},
  swapHint:{flex:1,fontSize:colors.text.xs,fontWeight:'700',color:colors.fit.OK,textAlign:'right'},
  benchScroll:{maxHeight:112},
  benchGrid:{flexDirection:'row',flexWrap:'wrap',alignContent:'flex-start',gap:colors.space[1]},
  benchItem:{flexGrow:1,flexBasis:'23.5%',minWidth:74,maxWidth:120,height:50,
    borderWidth:1,borderColor:c.border,borderRadius:9,backgroundColor:c.card,paddingHorizontal:colors.space[1],
    justifyContent:'center',gap:1},
  benchTopLine:{flexDirection:'row',alignItems:'baseline',gap:colors.space[1]},
  benchOverall:{fontSize:colors.text.sm,fontWeight:'800',color:c.primary},
  benchPosition:{fontSize:colors.text.xs,fontWeight:'600',color:c.mutedForeground},
  benchNameLine:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:2},
  benchName:{flex:1,fontSize:colors.text.xs,fontWeight:'700',color:c.foreground},
  benchStatus:{fontSize:colors.text.xs,fontWeight:'800',color:c.destructive},
  emptyBench:{fontSize:colors.text.sm,color:c.mutedForeground},
});
