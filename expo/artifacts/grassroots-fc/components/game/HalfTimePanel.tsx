import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { available } from '@/game/lineup';
import { getPlaybackSummary } from '@/game/playback';
import { ownClub } from '@/game/game';
import { tacticalFit } from '@/game/tactics';
import type { Formation, GameState, HalfTimeChoices, MatchEngineState, MatchResult, PlayStyle, PendingRoundState } from '@/game/types';
import { Button, FitNote, Line, Note, Panel, s } from './UI';
import { MatchTimeline } from './MatchPlaybackTimeline';
import { formatPlayerName } from './playerBadges';

const FORMATIONS:Formation[]=['4-4-2','4-3-3','5-3-2'];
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
  const bench=club.squad.filter(player=>available(player)&&!used.has(player.id));
  const names=(ids:number[])=>ids.flatMap(id=>{
    const player=club.squad.find(candidate=>candidate.id===id);
    return player?[formatPlayerName(player)]:[];
  }).join(', ');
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
      <View style={s.row}>{FORMATIONS.map(item=><View key={item}>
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
       <Note>Injury replacements count toward your three-substitution limit. You have {remaining} remaining. {projectedActive.length} players currently on the pitch.</Note>
      <Note>On pitch: {names(projectedActive)||'No players listed'}</Note>
      {remaining>0&&<>
          <Text style={s.text}>{selectedPlayer?`Choose a replacement for ${formatPlayerName(selectedPlayer)}.`:'Choose a player to take off.'}</Text>
        <View style={s.row}>{projectedActive.map(id=>{
          const player=club.squad.find(candidate=>candidate.id===id);
          if(!player)return null;
          return <Button key={id} title={`${selectedOut===id?'Selected off: ':''}${formatPlayerName(player)} · ${player.position}`}
            secondary={selectedOut!==id} id={`halftime-sub-out-${id}`} onPress={()=>setSelectedOut(id)}/>;
        })}</View>
        {selectedOut!==null&&<View style={styles.replacementChoices}>
          <Text style={s.text}>Available replacements</Text>
          {bench.length?bench.map(player=><Button key={player.id}
            title={`${formatPlayerName(player)} · ${player.position} · ${player.overall} OVR`}
            secondary id={`halftime-sub-in-${player.id}`} onPress={()=>addChange(player.id)}/>)
            :<Note>No unused, available players are on the bench.</Note>}
        </View>}
      </>}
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
  content:{paddingHorizontal:18,paddingTop:14,paddingBottom:28,gap:12},
  scoreHeader:{alignItems:'center',paddingBottom:4,gap:4},
  kicker:{fontSize:12,fontWeight:'700',letterSpacing:1,color:c.mutedForeground},
  score:{fontSize:40,fontWeight:'700',color:c.primary,fontVariant:['tabular-nums']},
  teams:{fontSize:14,color:c.mutedForeground,textAlign:'center'},
  replacementChoices:{gap:8,paddingTop:8},
  plannedChanges:{gap:6,paddingTop:8},
  actions:{gap:8,paddingBottom:8},
});
