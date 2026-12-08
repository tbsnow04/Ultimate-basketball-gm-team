import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { available } from '@/game/lineup';
import { FORMATIONS as FORMATION_SLOTS } from '@/game/lineup';
import { getPlaybackSummary } from '@/game/playback';
import { ownClub } from '@/game/game';
import { tacticalFit } from '@/game/tactics';
import type { Formation, GameState, HalfTimeChoices, MatchEngineState, MatchResult, PlayStyle, PendingRoundState } from '@/game/types';
import { Button, FitNote, Line, Note, Panel, s } from './UI';
import { MatchTimeline } from './MatchPlaybackTimeline';
import { formatPlayerName } from './playerBadges';
import { PitchBoard } from './PitchBoard';

const FORMATION_OPTIONS:Formation[]=['4-4-2','4-3-3','5-3-2'];
const STYLES:PlayStyle[]=['Possession','Counter-attack','High press'];

export function HalfTimePanel({game,match,pending,onContinue}:{
  game:GameState;match:MatchResult;pending:PendingRoundState;
  onContinue:(choices:HalfTimeChoices,skipToFullTime:boolean)=>void;
}) {
  const club=ownClub(game),home=game.clubs.find(item=>item.id===match.homeId)!;
  const away=game.clubs.find(item=>item.id===match.awayId)!;
  const side=club.id===match.homeId?'home':'away';
  const engine:MatchEngineState=pending.match;
  const [formation,setFormation]=useState<Formation>(club.formation);
  const [style,setStyle]=useState<PlayStyle>(club.style);
  const [changes,setChanges]=useState<{outId:number;inId:number}[]>([]);
  const [selectedOut,setSelectedOut]=useState<number|null>(null);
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
  const summary=getPlaybackSummary(match);
  const remaining=Math.max(0,3-engine.substitutionsUsed[side]-changes.length);
  const selectedPlayer=selectedOut===null?undefined:club.squad.find(player=>player.id===selectedOut);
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
  const reserveIds=club.squad.filter(player=>available(player)&&!used.has(player.id)).map(player=>player.id);
  const addChange=(inId:number)=>{
    if(selectedOut===null||remaining<=0)return;
    setChanges(previous=>[...previous,{outId:selectedOut,inId}]);
    setSelectedOut(null);
  };
  const choices:HalfTimeChoices={formation,style,substitutions:changes};
  return <ScrollView testID="halftime-scroll" style={styles.scroll} contentContainerStyle={styles.content}>
    <View style={styles.scoreHeader}>
      <Text style={styles.kicker}>HALF-TIME DECISION</Text>
      <Text style={styles.score}>{match.homeGoals} – {match.awayGoals}</Text>
      <Text style={styles.teams}>{home.name} · {away.name}</Text>
    </View>
    <Panel title="First-half statistics">
      <Line label="Shots" value={`${summary.homeShots} — ${summary.awayShots}`}/>
      <Line label="On target" value={`${summary.homeSOT} — ${summary.awaySOT}`}/>
      <Line label="Possession" value={`${summary.homePossession}% — ${summary.awayPossession}%`}/>
      <Line label="Current formation and style" value={`${club.formation} · ${club.style}`}/>
    </Panel>
    <MatchTimeline match={match} homePlayers={home.squad} awayPlayers={away.squad} halfTimeOnly/>
    <Panel title="Change formation">
      <Note>Choose a different shape for the second half. Labels use the players still available after first-half dismissals and injuries.</Note>
      <View style={s.row}>{FORMATION_OPTIONS.map(item=><View key={item}>
        <Button title={`${formation===item?'Selected: ':''}${item}`} secondary={formation!==item}
          id={`halftime-formation-${item}`} onPress={()=>setFormation(item)}/>
        <FitNote label={fit.formations[item].label}/>
      </View>)}</View>
    </Panel>
    <Panel title="Change playing style">
      {STYLES.map(item=><View key={item} style={s.separator}>
        <Button title={`${style===item?'Selected: ':''}${item}`} secondary={style!==item}
          id={`halftime-style-${item.toLowerCase().replaceAll(' ','-')}`} onPress={()=>setStyle(item)}/>
        <FitNote label={fit.styles[item].label}/>
      </View>)}
    </Panel>
    <Panel title={`Substitutions · ${engine.substitutionsUsed[side]+changes.length}/3 used`}>
      <Note>Injury replacements count toward your three-substitution limit. You have {remaining} remaining. Tap a pitch player, then an available bench player.</Note>
      <FitNote label={fit.formations[formation].label}/>
      <FitNote label={fit.styles[style].label}/>
      <Note>Second-half shape: {formation} · {style}</Note>
      <PitchBoard formation={formation} players={club.squad} playerIds={pitchIds} selectedId={selectedOut}
        onPressPlayer={id=>remaining>0&&setSelectedOut(selectedOut===id?null:id)}
        benchIds={reserveIds} onPressBench={addChange} benchDisabled={()=>remaining<=0||selectedOut===null}/>
      {selectedPlayer&&<Note>Selected to come off: {formatPlayerName(selectedPlayer)}. Choose a bench player above.</Note>}
      {!remaining&&<Note>All three substitutions have been used.</Note>}
      {!!changes.length&&<View style={styles.plannedChanges}>
        <Text style={s.text}>Planned changes</Text>
        {changes.map((change,index)=>{
          const outgoing=club.squad.find(player=>player.id===change.outId);
          const incoming=club.squad.find(player=>player.id===change.inId);
          return <View key={`${change.outId}-${change.inId}`} style={s.line}>
             <Text style={[s.text,{flex:1}]}>{outgoing?formatPlayerName(outgoing):'Player'} off · {incoming?formatPlayerName(incoming):'Player'} on</Text>
            <Button title="Remove" secondary id={`halftime-sub-remove-${index}`}
              onPress={()=>{setChanges(previous=>previous.filter((_,i)=>i!==index));setSelectedOut(null);}}/>
          </View>;
        })}
      </View>}
    </Panel>
    <View style={styles.actions}>
      <Button title="Start second half" id="start-second-half" onPress={()=>onContinue(choices,false)}/>
      <Button title="Skip to full time" secondary id="skip-second-half" onPress={()=>onContinue(choices,true)}/>
    </View>
  </ScrollView>;
}

const c=colors.light;
const styles=StyleSheet.create({
  scroll:{flex:1,minHeight:0},
  content:{paddingHorizontal:colors.space[3],paddingTop:colors.space[2],paddingBottom:colors.space[4],gap:colors.space[2]},
  scoreHeader:{alignItems:'center',paddingBottom:colors.space[1],gap:colors.space[1]},
  kicker:{fontSize:colors.text.sm,fontWeight:'700',letterSpacing:colors.tracking.display,color:c.mutedForeground},
  score:{fontSize:colors.text.score,fontWeight:'700',color:c.primary,fontVariant:['tabular-nums']},
  teams:{fontSize:colors.text.md,color:c.mutedForeground,textAlign:'center'},
  plannedChanges:{gap:colors.space[1],paddingTop:colors.space[2]},
  actions:{gap:colors.space[2],paddingBottom:colors.space[2]},
});
