import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { buildFacility, ownClub } from '@/game/game';
import { DIVISIONS, divisionState, sortedTable, prizeMoney } from '@/game/league';
import { matchdayBudget, projectedSeasonEndBalance } from '@/game/finances';
import { academyWages } from '@/game/academy';
import { averageAge } from '@/game/players';
import { startingXI, teamStrength } from '@/game/lineup';
import {
  advanceProgression, accessCapacity, desiredAttendance, FACILITIES,
  PROGRESSION, progressionCost, stadiumCapacity,
} from '@/game/progression';
import { currentClubPosition } from '@/game/objectives';
import { academyAgeLimitPlayers } from '@/game/academy';
import { Button, Line, money, Note, Panel, s } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, formatPlayerNamesInText } from './playerBadges';
import colors from '@/constants/colors';
export function ClubPanel({onPlayMatch,onViewLatestMatch,onOpenAcademy,onOpenInjuries,onOpenEndingContracts}:{
  onPlayMatch:()=>void;onViewLatestMatch:()=>void;onOpenAcademy:()=>void;onOpenInjuries:()=>void;
  onOpenEndingContracts:()=>void;
}) {
  const {game}=useGame();
  if(!game) return null;
  const league=divisionState(game);
  const club=ownClub(game),fixture=league.schedule[game.round]!.find(f=>f.homeId===club.id||f.awayId===club.id)!;
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const home=fixture.homeId===club.id,opponent=game.clubs.find(c=>c.id===(home?fixture.awayId:fixture.homeId))!;
  const position=sortedTable(league.table).findIndex(t=>t.clubId===club.id)+1;
  const injuredCount=club.squad.filter(player=>player.injury>0).length;
  const suspendedCount=club.squad.filter(player=>player.ban>0).length;
  const expiring=club.squad.filter(player=>player.contract.endSeason<=game.season);
  const last=game.lastMatch,summary=game.summaries.at(-1);
  const overdue=academyAgeLimitPlayers(game),approaching=game.academy.players.filter(p=>p.age===18&&!p.onLoan);
  return <>
    {(game.academy.candidates.length>0||overdue.length>0||approaching.length>0)&&<Panel title="Youth Academy notice">
      {game.academy.candidates.length>0&&<Note>{game.academy.candidates.length} candidates are waiting for a decision. Any unsigned candidates are released when the first match is played.</Note>}
      {approaching.length>0&&<Note>{approaching.map(p=>formatPlayerName(p,duplicateIds)).join(', ')} {approaching.length===1?'is':'are'} 18. Plan promotion or release before the following season.</Note>}
      {overdue.length>0&&<Text style={[s.text,{fontWeight:'700'}]}>Season start is blocked until {overdue.map(p=>formatPlayerName(p,duplicateIds)).join(', ')} {overdue.length===1?'is':'are'} promoted or released.</Text>}
      <Button title="Open Youth Academy" secondary id="club-open-academy" onPress={onOpenAcademy}/>
    </Panel>}
    {summary&&game.round===0&&<Panel title={`Season ${summary.season} review`}>
      <Text style={s.text}>{summary.outcome} · Finished {summary.position} in {DIVISIONS[summary.division]!.name}.</Text>
      <Note>End-of-season cash {money(summary.cash)}. Ages advanced; retirements and youth replacements were processed for every club.</Note>
      {summary.objectiveReview&&<>
        <Line label="Main objective" value={`${summary.objectiveReview.main.completed?'Completed':'Not completed'} · ${summary.objectiveReview.main.title}`}/>
        <Note>Final position {summary.position} · main reward {money(summary.objectiveReview.mainCashReward)} · fans {summary.objectiveReview.mainFanChange>0?'+':''}{summary.objectiveReview.mainFanChange}</Note>
        <Line label="Side objective" value={`${summary.objectiveReview.side.completed?'Completed':'Not completed'} · ${summary.objectiveReview.side.title}`}/>
        <Note>Progress {summary.objectiveReview.side.progress}/{summary.objectiveReview.side.target} · side reward {money(summary.objectiveReview.sideCashReward)} · fans {summary.objectiveReview.sideFanChange>0?'+':''}{summary.objectiveReview.sideFanChange}</Note>
      </>}
    </Panel>}
    <Panel title="Next match">
      <Note>{DIVISIONS[game.division]!.name} · Season {game.season} · Round {game.round+1} of 14</Note>
      <Text style={[s.heading,{fontSize:colors.text.lg}]}>{home?`${club.name} vs ${opponent.name}`:`${opponent.name} vs ${club.name}`}</Text>
      <Line label="Venue" value={home?'Home · Snowfield Park':'Away'}/>
      <Line label="Your team / opponent rating" value={`${teamStrength(club).toFixed(0)} / ${teamStrength(opponent).toFixed(0)}`}/>
      <Line label="Selected players" value={`${startingXI(club).length} / 11`}/>
      {startingXI(club).length<11&&<Note>Your side is short because of injuries or suspensions. Change formation or recruit cover; unavailable players will not play.</Note>}
      <Button title="Play next match" id="play-match" onPress={onPlayMatch}/>
      <Note>Saves the first half before playback. Other fixtures finish after your half-time decision.</Note>
      <Text style={s.heading}>Club overview</Text>
      <Line label="League position" value={`${position} / 8`}/>
      <Line label="Cash" value={money(game.cash)}/>
      <Line label="Fans" value={`${club.fanInterest.toFixed(0)} / 100`}/>
      <Line label="Squad / average age" value={`${club.squad.length} players / ${averageAge(club.squad).toFixed(1)}`}/>
      {game.round>=7&&expiring.length>0&&<Pressable
        accessibilityRole="button"
        accessibilityLabel={`${expiring.length} contracts end this season. Open Squad Hub filtered to Ending.`}
        testID="club-contract-expiry-link"
        onPress={onOpenEndingContracts}
        style={styles.contractExpiryLink}>
        <Text style={styles.contractExpiryText}>{expiring.length} contracts end this season</Text>
      </Pressable>}
      {game.round>=11&&expiring.length>0&&<Text testID="club-leaving-contract-notice" style={s.note}>
        These players will leave after this season unless renewed: {formatPlayerNamesInText(
          expiring.map(player=>player.name).join(', '),[...club.squad,...game.academy.players,...game.academy.candidates],duplicateIds,
        )}.
      </Text>}
      {(injuredCount>0||suspendedCount>0)&&<Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open availability: ${injuredCount} injured, ${suspendedCount} suspended`}
        testID="club-injuries-link"
        onPress={onOpenInjuries}
        style={styles.availabilityLink}>
        <Text style={styles.availabilityText}>
          {[injuredCount>0?`${injuredCount} ${injuredCount===1?'player':'players'} injured`:null,
            suspendedCount>0?`${suspendedCount} suspended`:null].filter(Boolean).join(' · ')}
        </Text>
      </Pressable>}
      <Line label="Approach" value={`${club.formation} · ${club.style}`}/>
    </Panel>
    <Panel title="Board objectives">
      <Text style={s.heading}>Main · {game.objectives.main.title}</Text>
      <Line label="Current league position" value={`${currentClubPosition(game)} / 8 · target ${game.objectives.main.target} or higher`}/>
      <Text style={s.heading}>Side · {game.objectives.side.title}</Text>
      <Line label="Progress" value={`${game.objectives.side.progress} / ${game.objectives.side.target}${game.objectives.side.completed?' · complete':''}`}/>
      <Note>Main reward: about 5% of typical season income and 5 fan interest. Side reward: about 2% and 2 fan interest. There is no dismissal penalty.</Note>
    </Panel>
    {last&&<Panel title="Last match">
      <Text style={s.heading}>{game.clubs.find(c=>c.id===last.homeId)!.name} {last.homeGoals} – {last.awayGoals} {game.clubs.find(c=>c.id===last.awayId)!.name}</Text>
      <Button title="Open match summary" secondary id="open-latest-match-summary" onPress={onViewLatestMatch}/>
      <Note>Scores and statistics are always shown home team first.</Note>
      <Line label="Shots / on target" value={`${last.homeShots} / ${last.homeSOT} — ${last.awayShots} / ${last.awaySOT}`}/>
      <Line label="Possession" value={`${last.homePossession}% — ${100-last.homePossession}%`}/>
      <Line label="Corners / fouls" value={`${last.homeCorners} / ${last.homeFouls} — ${last.awayCorners} / ${last.awayFouls}`}/>
    </Panel>}
  </>;
}
export function LeaguePanel() {
  const {game}=useGame();const [clubId,setClubId]=useState<string|null>(null);
  const [selectedDivision,setSelectedDivision]=useState<number|null>(null);
  if(!game) return null;
  const division=selectedDivision??game.division,league=divisionState(game,division);
  const selected=game.clubs.find(c=>c.id===clubId);
  const selectedDuplicateIds=selected?duplicateSurnamePlayerIds([
    ...selected.squad,
    ...(selected.id===game.ownClubId?[...game.academy.players,...game.academy.candidates]:[]),
  ]):new Set<number>();
  return <>
    <Panel title={DIVISIONS[division]!.name}>
      <View style={s.row}>{DIVISIONS.map((d,i)=><Button key={i} title={d.name} secondary={i!==division} onPress={()=>{setSelectedDivision(i);setClubId(null);}}/>)}</View>
      <Note>Season {game.season} · {game.round}/14 rounds complete. Sort: points, goal difference, goals scored.</Note>
      <Text style={s.note}>P = played · GD = goal difference · Pts = points</Text>
      {sortedTable(league.table).map((row,index)=>{
        const team=game.clubs.find(c=>c.id===row.clubId)!;
        return <Pressable key={row.clubId} testID={`league-club-row-${row.clubId}`}
          accessibilityRole="button" accessibilityLabel={`Open ${team.name} squad`}
          onPress={()=>setClubId(row.clubId===clubId?null:row.clubId)} style={styles.leagueRow}>
          <View style={s.line}>
            <Text numberOfLines={1} style={[s.text,{flex:1,fontWeight:row.clubId===game.ownClubId?'700':'400'}]}>{index+1}. {team.name}</Text>
            <Text style={s.value}>{row.pts} Pts · {row.gf-row.ga} GD</Text>
          </View>
          <Text style={s.note}>{row.p} P · W {row.w} · D {row.d} · L {row.l} · Goals {row.gf}–{row.ga}</Text>
        </Pressable>;
      })}
      <Note>All three divisions are simulated. Top two and bottom two exchange divisions at each boundary; clubs keep their identities and squads.</Note>
    </Panel>
    {selected&&<View testID={`league-selected-${selected.id}`}><Panel title={`${selected.name} · squad`}>
      <Note>{selected.squad.length} players · average age {averageAge(selected.squad).toFixed(1)}</Note>
      {selected.squad.map(p=><Line key={p.id} label={`${formatPlayerName(p,selectedDuplicateIds)} · ${p.subPosition} · ${p.age}`} value={`${p.overall} OVR${p.injury?' · Injured':''}${p.ban?' · Banned':''}`}/>)}
    </Panel></View>}
    <Panel title="Next round">
      {league.schedule[game.round]!.map(f=><Text key={f.homeId} style={s.text}>{game.clubs.find(c=>c.id===f.homeId)!.name} vs {game.clubs.find(c=>c.id===f.awayId)!.name}</Text>)}
    </Panel>
    {!!game.lastRound.length&&<Panel title="Latest results">
      {game.lastRound.map(r=><Text key={r.homeId} style={s.text}>{game.clubs.find(c=>c.id===r.homeId)!.name} {r.homeGoals} – {r.awayGoals} {game.clubs.find(c=>c.id===r.awayId)!.name}</Text>)}
    </Panel>}
  </>;
}
export function FinancesPanel() {
  const {game}=useGame();if(!game) return null;
  const home=matchdayBudget(game,true),away=matchdayBudget(game,false);
  const own=ownClub(game);
  const nameRecords=[
    ...game.clubs.flatMap(club=>club.squad),
    ...game.market.map(item=>item.player),
    ...game.academy.players,...game.academy.candidates,
  ];
  const duplicateIds=new Set<number>();
  game.clubs.forEach(club=>duplicateSurnamePlayerIds(club.squad).forEach(id=>duplicateIds.add(id)));
  duplicateSurnamePlayerIds([...own.squad,...game.academy.players,...game.academy.candidates])
    .forEach(id=>duplicateIds.add(id));
  duplicateSurnamePlayerIds([...own.squad,...game.academy.players,...game.academy.candidates,...game.market.map(item=>item.player)])
    .forEach(id=>duplicateIds.add(id));
  return <>
    <Panel title="Club finances">
      <Line label="Available cash" value={money(game.cash)}/>
      <Line label="Operating net this season" value={money(game.totals.operatingNet)}/>
      <Line label="Wages per matchday" value={money(home.wages)}/>
      <Line label="Academy payroll per matchday" value={money(academyWages(game))}/>
      <Line label="Projected home / away net" value={`${money(home.net)} / ${money(away.net)}`}/>
      <Line label="14-round net at current levels" value={money(7*(home.net+away.net))}/>
      <Line label="Projected season-end balance" value={money(projectedSeasonEndBalance(game))}/>
      <Line label="Mid-table prize at current division" value={money(prizeMoney(game.division,5))}/>
      {game.summaries.at(-1)?.forcedSale&&<Line label="Last board-forced sale" value={formatPlayerNamesInText(game.summaries.at(-1)!.forcedSale!,nameRecords,duplicateIds)}/>}
      <Note>Projection uses current fan demand, squad costs and a mid-table prize; it excludes transfers, upgrades and any promotion bonus.</Note>
      <Note>Income, wages and prizes scale by division; the wage spread is moderated so mid-table budgets stay predictable.</Note>
    </Panel>
    <Panel title="Transaction ledger">
       {!game.ledger.length?<Note>No transactions yet.</Note>:[...game.ledger].reverse().slice(0,80).map((e,i)=><Line key={i} label={`S${e.season} R${e.round} · ${formatPlayerNamesInText(e.description,nameRecords,duplicateIds)}`} value={money(e.amount)}/>)}
      {game.ledger.length>80&&<Note>Showing the latest 80 entries; older records remain in your save.</Note>}
    </Panel>
  </>;
}
export function GroundPanel() {
  const {game,act}=useGame();if(!game) return null;
  const entry=PROGRESSION[game.progressIndex]??PROGRESSION.at(-1)!,next=PROGRESSION[game.progressIndex+1];
  return <>
    <Panel title="Snowfield Park">
      <View accessibilityLabel="Grey stadium placeholder" style={styles.placeholder}><Text style={s.note}>Stadium placeholder</Text></View>
      <Line label="Current stadium step" value={`${game.progressIndex+1}/17 · ${entry.label}`}/>
      <Line label="Ground capacity / access" value={`${stadiumCapacity(game).toLocaleString()} / ${accessCapacity(game).toLocaleString()}`}/>
      <Line label="Attendance demand" value={desiredAttendance(ownClub(game).fanInterest).toLocaleString()}/>
      <Note>Facilities are separate purchases and can be built in any order.</Note>
    </Panel>
    {next&&<Panel title={`Next: ${next.label}`}>
      <Text style={s.text}>{next.effect}</Text>
      <Line label="Cost" value={money(progressionCost(game.progressIndex+1))}/>
      <Button title="Build next stadium step" disabled={game.cash<0||game.cash<progressionCost(game.progressIndex+1)} onPress={()=>act(advanceProgression)} id="upgrade-ground"/>
      {game.cash<0&&<Note>The board has frozen development spending until the balance is positive.</Note>}
    </Panel>}
    <Panel title="Facilities">
      <Note>Buy facilities independently of stadium construction. Each can be built once and remains owned.</Note>
      {FACILITIES.map(facility=>{
        const built=game.facilities.includes(facility.id),cost=facility.cost??0;
        return <View style={s.separator} key={facility.id}>
          <Text style={[s.text,{fontWeight:'700'}]}>{facility.label}</Text>
          <Note>{facility.effect}</Note>
          <Line label="Status / cost" value={built?'Built':money(cost)}/>
          {!built&&<Button title={`Build ${facility.label}`} id={`facility-build-${facility.id}`}
            disabled={game.cash<0||game.cash<cost}
            onPress={()=>act(nextGame=>{buildFacility(nextGame,facility.id);})}/>}
        </View>;
      })}
      {game.cash<0&&<Note>The board has frozen facility spending until the balance is positive.</Note>}
    </Panel>
  </>;
}
const styles=StyleSheet.create({
  placeholder:{height:150,backgroundColor:colors.light.placeholder,alignItems:'center',justifyContent:'center'},
  availabilityLink:{minHeight:40,justifyContent:'center',paddingVertical:colors.space[1]},
  availabilityText:{fontSize:colors.text.sm,fontWeight:'600',color:colors.light.destructive},
  contractExpiryLink:{minHeight:40,justifyContent:'center',paddingVertical:colors.space[1]},
  contractExpiryText:{fontSize:colors.text.sm,fontWeight:'700',color:colors.light.primary},
  leagueRow:{minHeight:56,justifyContent:'center',borderBottomWidth:1,borderColor:colors.light.border,paddingVertical:colors.space[1]},
});
