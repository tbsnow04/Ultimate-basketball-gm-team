import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { available } from '@/game/lineup';
import { FORMATIONS as FORMATION_SLOTS } from '@/game/lineup';
import { getPlaybackSummary } from '@/game/playback';
import { ownClub } from '@/game/game';
import { tacticalFit } from '@/game/tactics';
import type { Formation, GameState, HalfTimeChoices, MatchEngineState, MatchResult, PlayStyle, PendingRoundState } from '@/game/types';
import { Button, Line, Note, Panel, s } from './UI';
import { MatchTimeline } from './MatchPlaybackTimeline';
import { duplicateSurnamePlayerIds, formatPlayerName } from './playerBadges';
import { PitchBoard } from './PitchBoard';
import { LineupControls } from './LineupControls';
import { currentTacticalFitLabel } from './lineupUi';

export function HalfTimePanel({game,match,pending,onContinue}:{
  game:GameState;match:MatchResult;pending:PendingRoundState;
  onContinue:(choices:HalfTimeChoices,skipToFullTime:boolean)=>void;
}) {
  const club=ownClub(game),home=game.clubs.find(item=>item.id===match.homeId)!;
  const away=game.clubs.find(item=>item.id===match.awayId)!;
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const side=club.id===match.homeId?'home':'away';
  const engine:MatchEngineState=pending.match;
  const [formation,setFormation]=useState<Formation>(club.formation);
  const [style,setStyle]=useState<PlayStyle>(club.style);
  const [changes,setChanges]=useState<{outId:number;inId:number}[]>([]);
  const [selectedOut,setSelectedOut]=useState<number|null>(null);
  const [showDetails,setShowDetails]=useState(false);
  const active=engine.activePlayerIds[side];
  const used=new Set([...engine.usedPlayerIds[side],...changes.map(change=>change.inId)]);
  const projectedActive=active.map(id=>id);
  for(const change of changes) {
    const index=projectedActive.indexOf(change.outId);
    if(index>=0)projectedActive[index]=change.inId;
  }
  const lineupClub=useMemo(()=>{
    const activeIds=new Set(active);
    return {
      ...club,
      squad:club.squad.map(player=>activeIds.has(player.id)?player:{...player,ban:Math.max(1,player.ban)}),
      lineup:active.length===11?[...active]:[],
    };
  },[active,club]);
  const fit=useMemo(()=>tacticalFit(lineupClub),[lineupClub]);
  const fitLabel=currentTacticalFitLabel(fit,formation,style);
  const summary=getPlaybackSummary(match);
  const remaining=Math.max(0,3-engine.substitutionsUsed[side]-changes.length);
  const pitchIds:(number|null)[]=FORMATION_SLOTS[formation].map(()=>null);
  const assignedByPosition:Record<string,number[]>={GK:[],DEF:[],MID:[],FWD:[]};
  projectedActive.forEach(id=>{
    const player=club.squad.find(candidate=>candidate.id===id);
    if(player)assignedByPosition[player.position]!.push(id);
  });
  (['GK','DEF','MID','FWD'] as const).forEach(position=>{
    const slots=FORMATION_SLOTS[formation].map((role,index)=>role===position?index:-1).filter(index=>index>=0);
    slots.forEach((slot,index)=>{pitchIds[slot]=assignedByPosition[position]![index]??null;});
  });
  const unplaced=projectedActive.filter(id=>!pitchIds.includes(id));
  for(const id of unplaced) {
    const openSlot=pitchIds.findIndex(value=>value===null);
    if(openSlot>=0)pitchIds[openSlot]=id;
  }
  const reserveIds=club.squad.filter(player=>!projectedActive.includes(player.id)&&!used.has(player.id)).map(player=>player.id);
  const addChange=(inId:number)=>{
    if(selectedOut===null||remaining<=0)return;
    const outgoing=club.squad.find(player=>player.id===selectedOut);
    const incoming=club.squad.find(player=>player.id===inId);
    if(!outgoing||!incoming||!available(incoming)||incoming.position!==outgoing.position||used.has(inId))return;
    setChanges(previous=>[...previous,{outId:selectedOut,inId}]);
    setSelectedOut(null);
  };
  const choices:HalfTimeChoices={formation,style,substitutions:changes};
  return <ScrollView testID="halftime-scroll" style={styles.scroll} contentContainerStyle={styles.content}>
    <View style={styles.scoreHeader}>
      <Text numberOfLines={1} style={styles.kicker}>HALF-TIME · {home.name} vs {away.name}</Text>
      <Text style={styles.score}>{match.homeGoals} – {match.awayGoals}</Text>
    </View>
    <LineupControls prefix="halftime" formation={formation} style={style} fitLabel={fitLabel}
      onFormationChange={setFormation} onStyleChange={setStyle}/>
    <View style={styles.substitutionHeader}>
      <Text style={styles.substitutionTitle}>SUBSTITUTIONS</Text>
      <Text style={styles.injuryRule}>Injury replacements count</Text>
      <Text style={styles.substitutionCount}>{engine.substitutionsUsed[side]+changes.length}/3 used</Text>
    </View>
    <PitchBoard formation={formation} players={club.squad} playerIds={pitchIds} selectedId={selectedOut}
      duplicateIds={duplicateIds}
      onPressPlayer={id=>{
        if(remaining<=0)return;
        const player=club.squad.find(item=>item.id===id);
        if(!player||!available(player))return;
        setSelectedOut(selectedOut===id?null:id);
      }}
      benchIds={reserveIds} onPressBench={addChange}
      benchDisabled={player=>remaining<=0||selectedOut===null||used.has(player.id)}
      allowPitchSwaps={false}/>
    {!!changes.length&&<View style={styles.plannedChanges}>
      <Text style={s.text}>Planned changes</Text>
      {changes.map((change,index)=>{
        const outgoing=club.squad.find(player=>player.id===change.outId);
        const incoming=club.squad.find(player=>player.id===change.inId);
        return <View key={`${change.outId}-${change.inId}`} style={s.line}>
            <Text style={[s.text,{flex:1}]}>{outgoing?formatPlayerName(outgoing,duplicateIds):'Player'} off · {incoming?formatPlayerName(incoming,duplicateIds):'Player'} on</Text>
          <Button title="Remove" secondary id={`halftime-sub-remove-${index}`}
            onPress={()=>{setChanges(previous=>previous.filter((_,i)=>i!==index));setSelectedOut(null);}}/>
        </View>;
      })}
    </View>}
    {!remaining&&<Note>All three substitutions have been used.</Note>}
    <View style={styles.actions}>
      <Button title="Start second half" id="start-second-half" onPress={()=>onContinue(choices,false)}/>
      <Button title="Skip to full time" secondary id="skip-second-half" onPress={()=>onContinue(choices,true)}/>
    </View>
    <Button title={showDetails?'Hide first-half details':'First-half match details'} secondary
      id="halftime-details-toggle" onPress={()=>setShowDetails(open=>!open)}/>
    {showDetails&&<>
      <Panel title="First-half statistics">
        <Line label="Shots" value={`${summary.homeShots} — ${summary.awayShots}`}/>
        <Line label="On target" value={`${summary.homeSOT} — ${summary.awaySOT}`}/>
        <Line label="Possession" value={`${summary.homePossession}% — ${100-summary.homePossession}%`}/>
        <Line label="Current formation and style" value={`${club.formation} · ${club.style}`}/>
      </Panel>
      <MatchTimeline match={match} homePlayers={home.squad} awayPlayers={away.squad} halfTimeOnly/>
    </>}
  </ScrollView>;
}

const c=colors.light;
const styles=StyleSheet.create({
  scroll:{flex:1,minHeight:0},
  content:{paddingHorizontal:colors.space[3],paddingTop:colors.space[2],paddingBottom:colors.space[4],gap:colors.space[2]},
  scoreHeader:{height:32,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  kicker:{flex:1,fontSize:colors.text.sm,fontWeight:'700',letterSpacing:colors.tracking.normal,color:c.mutedForeground},
  score:{fontSize:colors.text.lg,fontWeight:'800',color:c.primary,fontVariant:['tabular-nums']},
  substitutionHeader:{minHeight:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[1]},
  substitutionTitle:{fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.normal,color:c.mutedForeground},
  injuryRule:{flex:1,fontSize:colors.text.xs,color:c.mutedForeground,textAlign:'center'},
  substitutionCount:{fontSize:colors.text.sm,fontWeight:'700',color:c.primary},
  plannedChanges:{gap:colors.space[1],paddingTop:colors.space[2]},
  actions:{gap:colors.space[2],paddingBottom:colors.space[2]},
});
