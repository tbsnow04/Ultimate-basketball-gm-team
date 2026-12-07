import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { chanceBuildUpLines } from '@/game/commentary';
import {
  buildMatchTimeline, getLastPlaybackSpeed, getPlaybackSummary, liveScore,
  playbackClockStep, playbackSchedule, rememberPlaybackSpeed, skipPlaybackToFullTime,
} from '@/game/playback';
import type { GameState, MatchEvent, MatchResult, Player, PlayerMatchStats } from '@/game/types';
import type { MatchTimelineEntry, PlaybackSpeed } from '@/game/playback';
import { Button, Line, Note, s } from './UI';

type Phase='advance'|'halftime'|'build'|'reveal'|'fulltime';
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
  return <View testID="player-rating-group" style={styles.ratingGroup}>
    <Text style={s.heading}>{title}</Text>
    {stats.map(stat=>{
      const player=players.find(item=>item.id===stat.playerId);
      return <Line key={stat.playerId}
        label={`${player?.name??`Player ${stat.playerId}`} · ${stat.goals}G ${stat.assists}A${stat.red?' · Red':''}${stat.yellow?' · Yellow':''}`}
        value={stat.rating.toFixed(1)}/>;
    })}
  </View>;
}

function TimelineEvent({entry,homePlayers,awayPlayers}:{
  entry:MatchTimelineEntry;homePlayers:Player[];awayPlayers:Player[];
}) {
  const event=entry.event;
  const players=entry.side==='home'?homePlayers:awayPlayers;
  const name=event.type==='goal'
    ?playerName(players,event.chance?.attackerId??event.playerId)
    :playerName(players,event.playerId);
  let icon='🩹',detail='';
  if(event.type==='goal') {
    icon='⚽';
    const assisterId=event.chance?.assisterId??event.assistId;
    detail=assisterId===undefined?'':`Assist: ${playerName(players,assisterId)}`;
  } else if(event.type==='yellow')icon='🟨';
  else if(event.type==='red')icon='🟥';
  else if(event.type==='sub') {
    icon='🔄';
    detail=event.replacedPlayerId===undefined?'':`Off: ${playerName(players,event.replacedPlayerId)}`;
  }
  return <View style={[styles.timelineEvent,entry.side==='home'?styles.timelineHome:styles.timelineAway]}>
    <Text style={styles.timelineEventTitle}>{icon} {name}</Text>
    {!!detail&&<Text style={styles.timelineEventDetail}>{detail}</Text>}
    {!!entry.score&&<Text style={styles.timelineScore}>{entry.score}</Text>}
  </View>;
}

function MatchTimeline({match,homePlayers,awayPlayers}:{
  match:MatchResult;homePlayers:Player[];awayPlayers:Player[];
}) {
  const entries=useMemo(()=>buildMatchTimeline(match.events,match.homeId),[match]);
  const firstHalf=entries.filter(entry=>entry.minute<=45);
  const secondHalf=entries.filter(entry=>entry.minute>45);
  const row=(entry:MatchTimelineEntry)=><View key={entry.eventIndex} style={styles.timelineRow}>
    <View style={styles.timelineSide}>{entry.side==='home'&&<TimelineEvent entry={entry} homePlayers={homePlayers} awayPlayers={awayPlayers}/>}</View>
    <View style={styles.timelineMinute}><View style={styles.timelineDot}/><Text style={styles.timelineMinuteText}>{entry.minute}′</Text></View>
    <View style={styles.timelineSide}>{entry.side==='away'&&<TimelineEvent entry={entry} homePlayers={homePlayers} awayPlayers={awayPlayers}/>}</View>
  </View>;
  return <View style={styles.timelineBlock}>
    <Text style={s.heading}>Match timeline</Text>
    <View style={styles.timeline}>
      <View pointerEvents="none" style={styles.timelineCenterLine}/>
      <View style={styles.timelineRow}>
        <View style={styles.timelineSide}/>
        <View style={styles.timelineEndpoint}><Text style={styles.timelineEndpointTitle}>KICK-OFF</Text><Text style={styles.timelineMinuteText}>0′</Text></View>
        <View style={styles.timelineSide}/>
      </View>
      {firstHalf.map(row)}
      <View style={styles.timelineRow}>
        <View style={styles.timelineSide}/>
        <View style={styles.timelineHalfTime}><Text style={styles.timelineEndpointTitle}>HT</Text><Text style={styles.timelineMinuteText}>45′</Text></View>
        <View style={styles.timelineSide}/>
      </View>
      {secondHalf.map(row)}
      <View style={styles.timelineRow}>
        <View style={styles.timelineSide}/>
        <View style={styles.timelineEndpoint}><Text style={styles.timelineEndpointTitle}>FT</Text><Text style={styles.timelineMinuteText}>90′</Text></View>
        <View style={styles.timelineSide}/>
      </View>
    </View>
  </View>;
}

export function MatchPlayback({game,match,onClose,startAtFullTime=false}:{game:GameState;match:MatchResult;onClose:()=>void;startAtFullTime?:boolean}) {
  const [speed,setSpeed]=useState<PlaybackSpeed>(()=>getLastPlaybackSpeed());
  const [clock,setClock]=useState(startAtFullTime?90:0);
  const [phase,setPhase]=useState<Phase>(startAtFullTime?'fulltime':'advance');
  const [eventIndex,setEventIndex]=useState(startAtFullTime?match.events.length:0);
  const [buildStep,setBuildStep]=useState(0);
  const timer=React.useRef<{key:string;remainingMs:number;startedAt:number;speed:PlaybackSpeed}|null>(null);
  const halftimeShown=React.useRef(startAtFullTime);
  const homeClub=game.clubs.find(club=>club.id===match.homeId)!;
  const awayClub=game.clubs.find(club=>club.id===match.awayId)!;
  const homePlayers=homeClub.squad,awayPlayers=awayClub.squad;
  const schedule=useMemo(()=>playbackSchedule(match.events),[match]);
  const summary=useMemo(()=>getPlaybackSummary(match),[match]);
  const currentEvent=phase==='reveal'?match.events[eventIndex]:null;
  const previousEvent=eventIndex>0?match.events[eventIndex-1]:null;
  const buildupEvent=phase==='build'?match.events[eventIndex]:null;
  const buildupLines=useMemo(()=>buildupEvent?
    chanceBuildUpLines(buildupEvent,match.homeId,homePlayers,awayPlayers,eventIndex):[],
  [awayPlayers,buildupEvent,eventIndex,homePlayers,match.homeId]);
  const visibleEventCount=Math.min(match.events.length,eventIndex+(phase==='reveal'?1:0));
  const visibleEvents=match.events.slice(0,visibleEventCount);
  const score=liveScore(match.events,match.homeId,visibleEventCount);
  useEffect(()=>{
    if(phase==='fulltime')return;
    let timeout:ReturnType<typeof setTimeout>;
    let finishStep=()=>{};
    const key=`${phase}:${clock}:${eventIndex}:${buildStep}`;
    let durationMs=0;
    if(phase==='halftime') {
      durationMs=schedule.halftimeMs;
      finishStep=()=>setPhase('advance');
    } else if(phase==='advance') {
      const event=match.events[eventIndex];
      const targetMinute=event?.minute??90;
      const showHalfTime=!halftimeShown.current&&clock>=45&&(!event||event.minute>45);
      if(showHalfTime) {
        durationMs=0;
        finishStep=()=>{halftimeShown.current=true;setPhase('halftime');};
      } else if(event&&event.minute<=clock) {
        durationMs=0;
        finishStep=()=>{
          if(schedule.events[eventIndex]?.buildStepMs.length) {
            setBuildStep(0);setPhase('build');
          } else setPhase('reveal');
        };
      } else if(!event&&clock>=90) {
        durationMs=0;finishStep=()=>setPhase('fulltime');
      } else {
        const nextMinute=playbackClockStep(clock,targetMinute);
        durationMs=schedule.quietTimeMs/90;
        finishStep=()=>{
          setClock(nextMinute);
          if(event&&nextMinute>=targetMinute) {
            if(schedule.events[eventIndex]?.buildStepMs.length) {
              setBuildStep(0);setPhase('build');
            } else setPhase('reveal');
          } else if(nextMinute===45&&!halftimeShown.current) {
            halftimeShown.current=true;setPhase('halftime');
          } else if(nextMinute>=90&&!event)setPhase('fulltime');
          else setPhase('advance');
        };
      }
    } else if(phase==='build') {
      const steps=schedule.events[eventIndex]?.buildStepMs??[];
      durationMs=steps[buildStep]??0;
      finishStep=()=>{
        if(buildStep+1<steps.length)setBuildStep(buildStep+1);
        else setPhase('reveal');
      };
    } else {
      durationMs=schedule.events[eventIndex]?.revealMs??0;
      finishStep=()=>{
        const next=eventIndex+1;
        setBuildStep(0);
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
  },[buildStep,clock,eventIndex,match,phase,schedule,speed]);

  const returnToClub=()=>onClose();
  const changeSpeed=(next:PlaybackSpeed)=>{rememberPlaybackSpeed(next);setSpeed(next);};
  const skip=()=>{
    const end=skipPlaybackToFullTime(match.events.length);
    halftimeShown.current=true;
    setClock(end.minute);setEventIndex(end.eventIndex);setPhase(end.phase);
  };

  return <View style={styles.screen}>
    {phase!=='fulltime'?<>
      <View style={styles.topRow}>
        <View><Text style={styles.kicker}>MATCHDAY · {match.homeId===game.ownClubId?'HOME':'AWAY'}</Text><Text style={styles.subtitle}>{homeClub.name} vs {awayClub.name}</Text></View>
        <Text
          testID="playback-clock"
          accessibilityLabel={phase==='halftime'?'Half-time at 45 minutes':`Match clock ${clock} minutes`}
          style={styles.clock}
        >{phase==='halftime'?'HT · 45′':`${clock}′`}</Text>
      </View>
      <View style={styles.scoreboard} accessibilityLabel={`${homeClub.name} ${score.homeGoals}, ${awayClub.name} ${score.awayGoals}`}>
        <Text style={styles.teamName} numberOfLines={2}>{homeClub.name}</Text>
        <Text testID="live-score" style={styles.score}>{score.homeGoals} – {score.awayGoals}</Text>
        <Text style={styles.teamName} numberOfLines={2}>{awayClub.name}</Text>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${Math.min(100,clock/90*100)}%`}]}/></View>
      <View style={styles.liveArea}>
        {phase==='halftime'&&<View style={styles.buildup}>
          <Text style={styles.buildupLabel}>HALF TIME</Text>
          <Text style={styles.buildupText}>The teams reset before the second half.</Text>
        </View>}
        {buildupEvent&&<View style={styles.buildup}>
          <Text style={styles.buildupLabel}>CHANCE · STEP {buildStep+1} OF {buildupLines.length}</Text>
          <Text accessibilityLiveRegion="polite" style={styles.buildupText}>{buildupLines[buildStep]??''}</Text>
        </View>}
        {currentEvent&&<ToneEvent event={currentEvent} homePlayers={homePlayers} awayPlayers={awayPlayers} homeClubId={match.homeId}/>}
        {phase!=='halftime'&&!currentEvent&&!buildupEvent&&previousEvent&&<ToneEvent event={previousEvent} homePlayers={homePlayers} awayPlayers={awayPlayers} homeClubId={match.homeId}/>}
        {phase!=='halftime'&&!currentEvent&&!buildupEvent&&!previousEvent&&<Text style={styles.waiting}>The teams are settling into the match.</Text>}
        <View style={styles.liveEventLog}>
          <Text style={s.heading}>Match events · {visibleEvents.length}</Text>
          <ScrollView style={styles.liveEventScroll} contentContainerStyle={styles.liveEventContent} scrollEnabled={visibleEvents.length>3}>
            {visibleEvents.length?visibleEvents.map((event,index)=><View testID="live-event-item" key={`${event.minute}-${index}`} style={styles.liveEventItem}>
              <Text style={styles.liveEventLabel}>{event.minute}′ · {momentLabel(event)}</Text>
              <Text style={styles.liveEventText}>{event.text}</Text>
            </View>):<Note>Match events will appear here.</Note>}
          </ScrollView>
        </View>
      </View>
      <View style={styles.controls}>
        <View style={styles.speedControls}>
          <Button title="1×" secondary={speed!==1} id="playback-speed-1" onPress={()=>changeSpeed(1)}/>
          <Button title="2×" secondary={speed!==2} id="playback-speed-2" onPress={()=>changeSpeed(2)}/>
        </View>
        <Button title="Skip to full time" secondary id="skip-playback" onPress={skip}/>
      </View>
    </>:<>
      <View style={styles.fullTimeHeader}>
        <Text style={styles.kicker}>FULL TIME · 90′</Text>
        <Text style={styles.finalScore}>{match.homeGoals} – {match.awayGoals}</Text>
        <Text style={styles.subtitle}>{homeClub.name} · {awayClub.name}</Text>
      </View>
      <ScrollView testID="match-summary-scroll" style={styles.summaryScroll} contentContainerStyle={styles.summaryContent}>
        <MatchTimeline match={match} homePlayers={homePlayers} awayPlayers={awayPlayers}/>
        <View style={styles.summaryBlock}>
          <Text style={s.heading}>Match statistics</Text>
          <Line label="Shots" value={`${summary.homeShots} — ${summary.awayShots}`}/>
          <Line label="On target" value={`${summary.homeSOT} — ${summary.awaySOT}`}/>
          <Line label="Possession" value={`${summary.homePossession}% — ${summary.awayPossession}%`}/>
        </View>
        <PlayerRatings title={homeClub.name} stats={summary.homePlayers} players={homePlayers}/>
        <PlayerRatings title={awayClub.name} stats={summary.awayPlayers} players={awayPlayers}/>
      </ScrollView>
      <View style={styles.returnButton}><Button title="Return to club" id="return-to-club" onPress={returnToClub}/></View>
    </>}
  </View>;
}

const styles=StyleSheet.create({
  screen:{flex:1,minHeight:0,backgroundColor:c.background,paddingHorizontal:18,paddingTop:12,gap:12},
  topRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
  kicker:{fontSize:12,fontWeight:'700',letterSpacing:1.1,color:c.mutedForeground},
  subtitle:{fontSize:14,color:c.mutedForeground,marginTop:3},
  clock:{fontSize:32,fontWeight:'700',color:c.primary,minWidth:64,textAlign:'right'},
  scoreboard:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:18,alignItems:'center',gap:6},
  teamName:{fontSize:18,fontWeight:'600',color:c.foreground,textAlign:'center',maxWidth:'100%'},
  score:{fontSize:44,fontWeight:'700',color:c.primary,fontVariant:['tabular-nums']},
  progressTrack:{height:5,backgroundColor:c.border},
  progressFill:{height:5,backgroundColor:c.primary},
  liveArea:{flex:1,gap:8,minHeight:0},
  waiting:{fontSize:16,color:c.mutedForeground,textAlign:'center',padding:20},
  buildup:{borderWidth:1,borderColor:c.border,backgroundColor:c.card,padding:16,gap:7},
  buildupLabel:{fontSize:11,fontWeight:'700',letterSpacing:1,color:c.mutedForeground},
  buildupText:{fontSize:18,lineHeight:26,fontWeight:'600',color:c.foreground},
  liveEventLog:{flex:1,minHeight:70,borderWidth:1,borderColor:c.border,backgroundColor:c.card,padding:10,gap:4},
  liveEventScroll:{flex:1},
  liveEventContent:{gap:7,paddingBottom:4},
  liveEventItem:{borderTopWidth:1,borderTopColor:c.border,paddingTop:7,gap:2},
  liveEventText:{fontSize:13,lineHeight:18,color:c.foreground},
  liveEventLabel:{fontSize:12,fontWeight:'700',letterSpacing:.5,color:c.mutedForeground},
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
  summaryScroll:{flex:1,minHeight:0,alignSelf:'stretch'},
  summaryContent:{gap:14,paddingVertical:8,paddingBottom:20},
  summaryBlock:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:14,gap:5},
  timelineBlock:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:12,gap:10},
  timeline:{position:'relative',gap:4},
  timelineCenterLine:{position:'absolute',top:6,bottom:6,left:'50%',width:1,backgroundColor:c.border},
  timelineRow:{flexDirection:'row',alignItems:'center',minHeight:44,gap:5},
  timelineSide:{flex:1,minWidth:0},
  timelineMinute:{width:46,alignItems:'center',justifyContent:'center',gap:2,zIndex:1},
  timelineDot:{width:8,height:8,borderRadius:4,backgroundColor:c.primary},
  timelineMinuteText:{fontSize:11,fontWeight:'700',color:c.mutedForeground,backgroundColor:c.card,textAlign:'center'},
  timelineEndpoint:{width:46,alignItems:'center',justifyContent:'center',gap:2,zIndex:1,backgroundColor:c.card},
  timelineEndpointTitle:{fontSize:9,fontWeight:'700',letterSpacing:.3,color:c.mutedForeground,textAlign:'center',backgroundColor:c.card},
  timelineHalfTime:{width:46,alignItems:'center',justifyContent:'center',gap:2,zIndex:1,backgroundColor:c.card,borderTopWidth:1,borderBottomWidth:1,borderColor:c.border,paddingVertical:3},
  timelineEvent:{borderColor:c.border,borderWidth:1,padding:6,gap:2,minHeight:36,justifyContent:'center'},
  timelineHome:{alignItems:'flex-end'},
  timelineAway:{alignItems:'flex-start'},
  timelineEventTitle:{fontSize:12,lineHeight:16,fontWeight:'600',color:c.foreground},
  timelineEventDetail:{fontSize:10,lineHeight:14,color:c.mutedForeground},
  timelineScore:{fontSize:11,fontWeight:'700',color:c.primary},
  ratingGroup:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:14,gap:4},
  returnButton:{paddingBottom:8},
});
