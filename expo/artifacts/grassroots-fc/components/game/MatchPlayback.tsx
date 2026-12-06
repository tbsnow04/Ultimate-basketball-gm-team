import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { getPlaybackSummary, playbackEventPauses, skipPlaybackToFullTime } from '@/game/playback';
import type { GameState, MatchEvent, MatchResult, Player, PlayerMatchStats } from '@/game/types';
import { Button, Line, Note, s } from './UI';

type Speed=1|2;
type Phase='advance'|'build'|'reveal'|'fulltime';
const c=colors.light;

const momentLabel=(event:MatchEvent)=>{
  if(event.type==='goal')return 'GOAL';
  if(event.type==='yellow')return 'YELLOW CARD';
  if(event.type==='red')return 'RED CARD';
  if(event.type==='injury')return 'INJURY REPORT';
  if(event.type==='save')return 'SAVE';
  if(event.type==='wide')return 'SHOT WIDE';
  if(event.type==='blocked')return 'SHOT BLOCKED';
  return 'SUBSTITUTION';
};

function playerName(players:Player[],id:number|undefined):string {
  if(id===undefined)return '';
  return players.find(player=>player.id===id)?.name??`Player ${id}`;
}

function buildUpText(event:MatchEvent,homeId:string,home:Player[],away:Player[],homeName:string,awayName:string):string {
  const isHome=event.clubId===homeId;
  const roster=isHome?home:away;
  const side=isHome?homeName:awayName;
  const chanceType=event.chance?.type.replaceAll('_',' ');
  if(event.type==='goal'||event.type==='save'||event.type==='wide'||event.type==='blocked') {
    const shooter=playerName(roster,event.chance?.attackerId??event.playerId);
    const goalkeeper=event.chance?.goalkeeperId===undefined?'':playerName(
      isHome?away:home,event.chance.goalkeeperId,
    );
    if(event.type==='save'&&goalkeeper)return `${shooter} takes a ${chanceType} chance. ${goalkeeper} is set.`;
    return `${shooter} is involved in a ${chanceType??'attacking'} chance for ${side}.`;
  }
  return `${playerName(roster,event.playerId)} · ${side}`;
}

function ToneEvent({event,homePlayers,awayPlayers,homeClubId}:{
  event:MatchEvent;homePlayers:Player[];awayPlayers:Player[];homeClubId:string;
}) {
  const tone=event.type==='goal'?styles.goal:event.type==='yellow'||event.type==='red'?styles.card:
    event.type==='injury'?styles.injury:event.type==='save'?styles.save:styles.neutralMoment;
  return <View accessibilityLiveRegion="polite" style={[styles.eventCard,tone]}>
    <View style={styles.eventHeader}>
      <Text style={styles.eventTitle}>{momentLabel(event)}</Text>
      <Text style={styles.eventMinute}>{event.minute}′</Text>
    </View>
    <Text style={styles.eventText}>{event.text}</Text>
    {event.chance?.goalkeeperId!==undefined&&event.type==='save'&&
      <Note>Saved by {playerName(event.clubId===homeClubId?awayPlayers:homePlayers,event.chance.goalkeeperId)}.</Note>}
  </View>;
}

function PlayerRatings({stats,players,title}:{stats:PlayerMatchStats[];players:Player[];title:string}) {
  return <View style={styles.ratingGroup}>
    <Text style={s.heading}>{title}</Text>
    {stats.map(stat=>{
      const player=players.find(item=>item.id===stat.playerId);
      return <Line key={stat.playerId}
        label={`${player?.name??`Player ${stat.playerId}`} · ${stat.goals}G ${stat.assists}A${stat.red?' · Red':''}${stat.yellow?' · Yellow':''}`}
        value={stat.rating.toFixed(1)}/>;
    })}
  </View>;
}

export function MatchPlayback({game,match,onClose,startAtFullTime=false}:{game:GameState;match:MatchResult;onClose:()=>void;startAtFullTime?:boolean}) {
  const [speed,setSpeed]=useState<Speed>(1);
  const [clock,setClock]=useState(startAtFullTime?90:0);
  const [phase,setPhase]=useState<Phase>(startAtFullTime?'fulltime':'advance');
  const [eventIndex,setEventIndex]=useState(startAtFullTime?match.events.length:0);
  const timer=React.useRef<{key:string;remainingMs:number;startedAt:number;speed:Speed}|null>(null);
  const homeClub=game.clubs.find(club=>club.id===match.homeId)!;
  const awayClub=game.clubs.find(club=>club.id===match.awayId)!;
  const homePlayers=homeClub.squad,awayPlayers=awayClub.squad;
  const eventPauses=useMemo(()=>playbackEventPauses(match),[match]);
  const summary=useMemo(()=>getPlaybackSummary(match),[match]);
  const currentEvent=phase==='reveal'?match.events[eventIndex]:null;
  const previousEvent=eventIndex>0?match.events[eventIndex-1]:null;
  const buildupEvent=phase==='build'?match.events[eventIndex]:null;
  useEffect(()=>{
    if(phase==='fulltime')return;
    let timeout:ReturnType<typeof setTimeout>;
    let finishStep=()=>{};
    const key=`${phase}:${clock}:${eventIndex}`;
    let durationMs=0;
    if(phase==='advance') {
      const event=match.events[eventIndex];
      const targetMinute=event?.minute??90;
      durationMs=Math.max(0,((targetMinute-clock)/90)*60_000);
      finishStep=()=>{
        setClock(targetMinute);
        if(!event&&targetMinute===90)setPhase('fulltime');
        else setPhase(event&&event.type!=='sub'?'build':'reveal');
      };
    } else if(phase==='build') {
      const pause=eventPauses[eventIndex]??0;
      durationMs=(match.events[eventIndex]?.type==='sub'?0:pause*.64);
      finishStep=()=>setPhase('reveal');
    } else {
      const pause=eventPauses[eventIndex]??0;
      durationMs=(match.events[eventIndex]?.type==='sub'?pause:pause*.36);
      finishStep=()=>{
        const next=eventIndex+1;
        setEventIndex(next);
        setPhase(next>=match.events.length&&clock>=90?'fulltime':'advance');
      };
    }
    const previous=timer.current;
    const remainingMs=previous?.key===key
      ?Math.max(0,previous.remainingMs-(Date.now()-previous.startedAt)*previous.speed)
      :durationMs;
    const startedAt=Date.now();
    timer.current={key,remainingMs,startedAt,speed};
    timeout=setTimeout(()=>{
      timer.current={key,remainingMs:0,startedAt:Date.now(),speed:1};
      finishStep();
    },remainingMs/speed);
    return ()=>{
      clearTimeout(timeout);
      if(timer.current?.key===key) {
        timer.current={key,remainingMs:Math.max(0,remainingMs-(Date.now()-startedAt)*speed),startedAt:Date.now(),speed:1};
      }
    };
  },[clock,eventIndex,eventPauses,match,phase,speed]);

  const returnToClub=()=>onClose();
  const skip=()=>{
    const end=skipPlaybackToFullTime(match.events.length);
    setClock(end.minute);setEventIndex(end.eventIndex);setPhase(end.phase);
  };

  return <View style={styles.screen}>
    {phase!=='fulltime'?<>
      <View style={styles.topRow}>
        <View><Text style={styles.kicker}>MATCHDAY · {match.homeId===game.ownClubId?'HOME':'AWAY'}</Text><Text style={styles.subtitle}>{homeClub.name} vs {awayClub.name}</Text></View>
        <Text style={styles.clock}>{clock}′</Text>
      </View>
      <View style={styles.scoreboard} accessibilityLabel={`${homeClub.name} ${match.homeGoals}, ${awayClub.name} ${match.awayGoals}`}>
        <Text style={styles.teamName} numberOfLines={2}>{homeClub.name}</Text>
        <Text style={styles.score}>{match.homeGoals} – {match.awayGoals}</Text>
        <Text style={styles.teamName} numberOfLines={2}>{awayClub.name}</Text>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${Math.min(100,clock/90*100)}%`}]}/></View>
      <View style={styles.liveArea}>
        {buildupEvent&&<View style={styles.buildup}>
          <Text style={styles.buildupLabel}>BUILD-UP</Text>
          <Text style={styles.buildupText}>{buildUpText(buildupEvent,match.homeId,homePlayers,awayPlayers,homeClub.name,awayClub.name)}</Text>
          {buildupEvent.chance?.type&&<Note>Chance: {buildupEvent.chance.type.replaceAll('_',' ')}</Note>}
        </View>}
        {currentEvent&&<ToneEvent event={currentEvent} homePlayers={homePlayers} awayPlayers={awayPlayers} homeClubId={match.homeId}/>}
        {!currentEvent&&!buildupEvent&&previousEvent&&<ToneEvent event={previousEvent} homePlayers={homePlayers} awayPlayers={awayPlayers} homeClubId={match.homeId}/>}
        {!currentEvent&&!buildupEvent&&!previousEvent&&<Text style={styles.waiting}>The teams are settling into the match.</Text>}
      </View>
      <View style={styles.controls}>
        <View style={styles.speedControls}>
          <Button title="1×" secondary={speed!==1} id="playback-speed-1" onPress={()=>setSpeed(1)}/>
          <Button title="2×" secondary={speed!==2} id="playback-speed-2" onPress={()=>setSpeed(2)}/>
        </View>
        <Button title="Skip to full time" secondary id="skip-playback" onPress={skip}/>
      </View>
    </>:<>
      <View style={styles.fullTimeHeader}>
        <Text style={styles.kicker}>FULL TIME</Text>
        <Text style={styles.finalScore}>{match.homeGoals} – {match.awayGoals}</Text>
        <Text style={styles.subtitle}>{homeClub.name} · {awayClub.name}</Text>
      </View>
      <ScrollView style={styles.summaryScroll} contentContainerStyle={styles.summaryContent}>
        <View style={styles.summaryBlock}>
          <Text style={s.heading}>Match statistics</Text>
          <Line label="Shots" value={`${summary.homeShots} — ${summary.awayShots}`}/>
          <Line label="On target" value={`${summary.homeSOT} — ${summary.awaySOT}`}/>
          <Line label="Possession" value={`${summary.homePossession}% — ${summary.awayPossession}%`}/>
        </View>
        <View style={styles.summaryBlock}>
          <Text style={s.heading}>Scorers</Text>
          <Line label={homeClub.name} value={scorerLine(summary.homePlayers,homePlayers)||'No goals'}/>
          <Line label={awayClub.name} value={scorerLine(summary.awayPlayers,awayPlayers)||'No goals'}/>
        </View>
        <PlayerRatings title={homeClub.name} stats={summary.homePlayers} players={homePlayers}/>
        <PlayerRatings title={awayClub.name} stats={summary.awayPlayers} players={awayPlayers}/>
        <View style={styles.eventLog}>
          <Text style={s.heading}>Match events</Text>
          {match.events.length?match.events.map((event,index)=><View key={`${event.minute}-${index}`} style={styles.eventLogItem}>
            <Text style={styles.eventLogLabel}>{event.minute}′ · {momentLabel(event)}</Text>
            <Text style={styles.eventLogText}>{event.text}</Text>
          </View>):<Note>No events were recorded.</Note>}
        </View>
      </ScrollView>
      <View style={styles.returnButton}><Button title="Return to club" id="return-to-club" onPress={returnToClub}/></View>
    </>}
  </View>;
}

function scorerLine(stats:PlayerMatchStats[],players:Player[]):string {
  return stats.filter(stat=>stat.goals>0)
    .flatMap(stat=>Array.from({length:stat.goals},()=>playerName(players,stat.playerId)))
    .join(', ');
}

const styles=StyleSheet.create({
  screen:{flex:1,backgroundColor:c.background,paddingHorizontal:18,paddingTop:12,gap:12},
  topRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
  kicker:{fontSize:12,fontWeight:'700',letterSpacing:1.1,color:c.mutedForeground},
  subtitle:{fontSize:14,color:c.mutedForeground,marginTop:3},
  clock:{fontSize:32,fontWeight:'700',color:c.primary,minWidth:64,textAlign:'right'},
  scoreboard:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:18,alignItems:'center',gap:6},
  teamName:{fontSize:18,fontWeight:'600',color:c.foreground,textAlign:'center',maxWidth:'100%'},
  score:{fontSize:44,fontWeight:'700',color:c.primary,fontVariant:['tabular-nums']},
  progressTrack:{height:5,backgroundColor:c.border},
  progressFill:{height:5,backgroundColor:c.primary},
  liveArea:{flex:1,justifyContent:'center',gap:12},
  waiting:{fontSize:16,color:c.mutedForeground,textAlign:'center',padding:20},
  buildup:{borderWidth:1,borderColor:c.border,backgroundColor:c.card,padding:16,gap:7},
  buildupLabel:{fontSize:11,fontWeight:'700',letterSpacing:1,color:c.mutedForeground},
  buildupText:{fontSize:18,lineHeight:26,fontWeight:'600',color:c.foreground},
  eventCard:{borderWidth:1,padding:16,gap:7},
  eventHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
  eventTitle:{fontSize:13,fontWeight:'700',letterSpacing:.8,color:c.foreground},
  eventMinute:{fontSize:14,fontWeight:'700',color:c.mutedForeground},
  eventText:{fontSize:17,lineHeight:24,color:c.foreground},
  goal:{borderColor:c.primary,backgroundColor:c.accent},
  card:{borderColor:c.warning,backgroundColor:c.card},
  injury:{borderColor:c.destructive,backgroundColor:c.card},
  save:{borderColor:c.primary,backgroundColor:c.card},
  neutralMoment:{borderColor:c.border,backgroundColor:c.card},
  controls:{gap:8,paddingBottom:8},
  speedControls:{flexDirection:'row',gap:8},
  fullTimeHeader:{alignItems:'center',paddingTop:8,gap:4},
  finalScore:{fontSize:48,fontWeight:'700',color:c.primary,fontVariant:['tabular-nums']},
  summaryScroll:{flex:1},
  summaryContent:{gap:14,paddingVertical:8,paddingBottom:20},
  summaryBlock:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:14,gap:5},
  eventLog:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:14,gap:10},
  eventLogItem:{borderTopWidth:1,borderTopColor:c.border,paddingTop:8,gap:3},
  eventLogLabel:{fontSize:12,fontWeight:'700',letterSpacing:.5,color:c.mutedForeground},
  eventLogText:{fontSize:14,lineHeight:20,color:c.foreground},
  ratingGroup:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:14,gap:4},
  returnButton:{paddingBottom:8},
});
