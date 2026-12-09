import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { buildMatchTimeline } from '@/game/playback';
import type { MatchResult, Player } from '@/game/types';
import type { MatchTimelineEntry } from '@/game/playback';
import { s } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName } from './playerBadges';

const c=colors.light;
function playerName(players:Player[],id:number|undefined,duplicateIds:ReadonlySet<number>):string {
  if(id===undefined)return '';
  const player=players.find(item=>item.id===id);
  return player?formatPlayerName(player,duplicateIds):`Player ${id}`;
}
function TimelineEvent({entry,homePlayers,awayPlayers}:{
  entry:MatchTimelineEntry;homePlayers:Player[];awayPlayers:Player[];
}) {
  const event=entry.event;
  const players=entry.side==='home'?homePlayers:awayPlayers;
  const duplicateIds=duplicateSurnamePlayerIds(players);
  const involved=players.find(player=>player.id===(event.type==='goal'?event.chance?.attackerId??event.playerId:event.playerId));
  const name=involved?formatPlayerName(involved,duplicateIds):event.playerName??playerName(players,event.playerId,duplicateIds);
  let icon='🩹',detail='';
  if(event.type==='goal') {
    icon='⚽';
    const assisterId=event.chance?.assisterId??event.assistId;
    detail=assisterId===undefined?'':`Assist: ${playerName(players,assisterId,duplicateIds)||event.assistName||''}`;
  } else if(event.type==='yellow')icon='🟨';
  else if(event.type==='red')icon='🟥';
  else if(event.type==='sub') {
    icon='🔄';
    detail=event.replacedPlayerId===undefined?'':`Off: ${playerName(players,event.replacedPlayerId,duplicateIds)||event.replacedPlayerName||''}`;
  }
  return <View style={[
    styles.event,entry.side==='home'?styles.home:styles.away,
    event.type==='yellow'&&styles.yellowCard,event.type==='red'&&styles.redCard,
  ]}>
    <Text style={styles.eventTitle}>{icon} {name}</Text>
    {!!detail&&<Text style={styles.eventDetail}>{detail}</Text>}
    {!!entry.score&&<Text style={styles.score}>{entry.score}</Text>}
  </View>;
}

export function MatchTimeline({match,homePlayers,awayPlayers,halfTimeOnly=false}:{
  match:MatchResult;homePlayers:Player[];awayPlayers:Player[];halfTimeOnly?:boolean;
}) {
  const entries=useMemo(()=>buildMatchTimeline(match.events,match.homeId),[match]);
  const firstHalf=entries.filter(entry=>entry.minute<=45);
  const secondHalf=entries.filter(entry=>entry.minute>45);
  const row=(entry:MatchTimelineEntry)=><View key={entry.eventIndex} style={styles.row}>
    <View style={styles.side}>{entry.side==='home'&&<TimelineEvent entry={entry} homePlayers={homePlayers} awayPlayers={awayPlayers}/>}</View>
    <View style={styles.minute}><View style={styles.dot}/><Text style={styles.minuteText}>{entry.minute}′</Text></View>
    <View style={styles.side}>{entry.side==='away'&&<TimelineEvent entry={entry} homePlayers={homePlayers} awayPlayers={awayPlayers}/>}</View>
  </View>;
  return <View style={styles.block}>
    <Text style={s.heading}>Match timeline</Text>
    <View style={styles.timeline}>
      <View pointerEvents="none" style={styles.centerLine}/>
      <View style={styles.row}>
        <View style={styles.side}/><View style={styles.endpoint}><Text style={styles.endpointTitle}>KICK-OFF</Text><Text style={styles.minuteText}>0′</Text></View><View style={styles.side}/>
      </View>
      {firstHalf.map(row)}
      <View style={styles.row}>
        <View style={styles.side}/><View style={styles.halfTime}><Text style={styles.endpointTitle}>HT</Text><Text style={styles.minuteText}>45′</Text></View><View style={styles.side}/>
      </View>
      {!halfTimeOnly&&secondHalf.map(row)}
      {!halfTimeOnly&&<View style={styles.row}>
        <View style={styles.side}/><View style={styles.endpoint}><Text style={styles.endpointTitle}>FT</Text><Text style={styles.minuteText}>90′</Text></View><View style={styles.side}/>
      </View>}
    </View>
  </View>;
}

const styles=StyleSheet.create({
  block:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:colors.space[2],gap:colors.space[2]},
  timeline:{position:'relative',gap:colors.space[1]},
  centerLine:{position:'absolute',top:6,bottom:6,left:'50%',width:1,backgroundColor:c.border},
  row:{flexDirection:'row',alignItems:'center',minHeight:44,gap:colors.space[1]},
  side:{flex:1,minWidth:0},
  minute:{width:46,alignItems:'center',justifyContent:'center',gap:colors.space[1],zIndex:1},
  dot:{width:8,height:8,borderRadius:4,backgroundColor:c.primary},
  minuteText:{fontSize:colors.text.xs,fontWeight:'700',color:c.mutedForeground,backgroundColor:c.card,textAlign:'center'},
  endpoint:{width:46,alignItems:'center',justifyContent:'center',gap:colors.space[1],zIndex:1,backgroundColor:c.card},
  endpointTitle:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:colors.tracking.compact,color:c.mutedForeground,textAlign:'center',backgroundColor:c.card},
  halfTime:{width:46,alignItems:'center',justifyContent:'center',gap:colors.space[1],zIndex:1,backgroundColor:c.card,borderTopWidth:1,borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1]},
  event:{borderColor:c.border,borderWidth:1,padding:colors.space[1],gap:colors.space[1],minHeight:36,justifyContent:'center'},
  home:{alignItems:'flex-end'},away:{alignItems:'flex-start'},
  yellowCard:{borderColor:c.yellow},redCard:{borderColor:c.warning},
  eventTitle:{fontSize:colors.text.sm,lineHeight:colors.lineHeight.compact,fontWeight:'600',color:c.foreground},
  eventDetail:{fontSize:colors.text.xs,lineHeight:colors.lineHeight.small,color:c.mutedForeground},
  score:{fontSize:colors.text.xs,fontWeight:'700',color:c.primary},
});
