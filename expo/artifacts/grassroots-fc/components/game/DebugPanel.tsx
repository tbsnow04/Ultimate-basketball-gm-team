import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { runDebug, runMismatch, type DebugReport, type MismatchReport } from '@/game/debug';
import { DIVISIONS } from '@/game/league';
import { useGame } from '@/context/GameContext';
import { Button, Line, money, Note, Panel, s } from './UI';
export function DebugPanel() {
  const [report,setReport]=useState<DebugReport|null>(null),[running,setRunning]=useState(false),[error,setError]=useState<string|null>(null);
  const [mismatch,setMismatch]=useState<MismatchReport|null>(null);
  const {game}=useGame();
  const run=()=>{
    setRunning(true);setError(null);
    setTimeout(()=>{
      try {setReport(runDebug(10,20261202));} catch(e) {setError(e instanceof Error?e.message:'Simulation failed.');}
      finally {setRunning(false);}
    },30);
  };
  return <>
    <Panel title="10-season simulation">
      <Note>Runs 1,680 matches across all three divisions using the career engine, without transfers or upgrades. A separate seeded career protects your current save.</Note>
      <Note>Seed 20261202 · £80,000 starting cash · automatic lineups · basic youth replacements after retirement.</Note>
      <Button title={running?'Simulating…':'Simulate 10 seasons'} disabled={running} onPress={run} id="run-debug"/>
      {error&&<Text style={s.text}>{error}</Text>}
    </Panel>
    {report&&<>
      <Panel title="Actual simulation results">
        <Line label="Seasons / league matches" value={`${report.seasons} / ${report.games}`}/>
        <Line label="Average goals per match" value={report.goalsPerMatch.toFixed(3)}/>
        <Line label="Home / draw / away" value={`${report.homeWinPct.toFixed(1)}% / ${report.drawPct.toFixed(1)}% / ${report.awayWinPct.toFixed(1)}%`}/>
        <Note>Goal target: 2.5–3.0. The 45/25/30 result target applies to evenly matched teams; this career includes unequal squads, injuries and development.</Note>
      </Panel>
      <Panel title="Season-by-season diagnostics">
        {report.rows.map(row=><View key={row.season} style={s.separator}>
          <Text style={s.heading}>Season {row.season} · {DIVISIONS[row.division]!.name}</Text>
          <Line label="Finishing position" value={row.position}/>
          <Line label="Goals per match" value={(row.goals/row.games).toFixed(2)}/>
          <Line label="Your average squad age" value={row.averageAge.toFixed(2)}/>
          <Line label="Your end-of-season cash" value={money(row.cash)}/>
          <Line label="Operating net" value={money(row.operatingNet)}/>
          <Line label="Total income" value={money(row.totalIncome)}/>
          <Line label="Total wages" value={money(row.totalWages)}/>
          <Line label="Games by division" value={row.divisionStats.map(d=>`${DIVISIONS[d.division]!.name}: ${d.games}`).join(' · ')}/>
          <Text style={s.text}>Top three AI clubs in your division (by final league position)</Text>
          {row.topAiClubs.map(c=><Line key={c.clubId} label={`${c.name} · ${c.clubId}`} value={`${c.overall.toFixed(2)} OVR`}/>)}
          {!row.topAiClubs.length&&<Note>Historical ranking not recorded in this older save.</Note>}
          <Line label="Retirements across all clubs" value={row.retired}/>
          <Note>{row.outcome}. Age measured at season end, before the annual ageing step.</Note>
        </View>)}
      </Panel>
    </>}
    <Panel title="Strong vs weak mismatch">
      <Note>5,000 matches, exactly 15 overall points apart; the stronger team plays 2,500 at home and 2,500 away.</Note>
      <Button title={running?'Simulating…':'Run 5,000-game mismatch'} disabled={running} onPress={()=>{
        setRunning(true);setTimeout(()=>{try {setMismatch(runMismatch());} catch(e) {setError(String(e));} finally {setRunning(false);}},30);
      }}/>
      {mismatch&&<>
        <Line label="Strong / weak overall" value={`${mismatch.strongOverall} / ${mismatch.weakOverall}`}/>
        <Line label="Goals per match" value={mismatch.goalsPerMatch.toFixed(4)}/>
        <Line label="Strong wins / draws / losses" value={`${mismatch.wins} / ${mismatch.draws} / ${mismatch.losses}`}/>
        <Line label="Win / draw / loss percentages" value={`${mismatch.winPct.toFixed(2)}% / ${mismatch.drawPct.toFixed(2)}% / ${mismatch.lossPct.toFixed(2)}%`}/>
      </>}
    </Panel>
    {!!game?.summaries.length&&<Panel title="Your career history">
      {game.summaries.map(row=><Line key={row.season} label={`S${row.season} · ${row.position} place · age ${row.averageAge.toFixed(1)}`} value={money(row.cash)}/>)}
    </Panel>}
  </>;
}
