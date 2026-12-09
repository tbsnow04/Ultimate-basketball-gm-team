import React, { useState } from 'react';
import { Text } from 'react-native';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import {
  acceptLoanOffer, academyCapacity, academySigningSlots,
  academyScoutCost, academyUpgradeCost, cancelLoanOffers, createLoanOffers,
  currentAcademyPlayer, currentOwnPlayer, loanDestinationName, markAcademyPlayerKept, promoteAcademyPlayer,
  rejectAcademyCandidate, releaseAcademyPlayer, releaseAllAcademyCandidates,
  scoutAcademyCandidate, signAcademyCandidate, upgradeAcademy,
} from '@/game/academy';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import { hasFacility } from '@/game/progression';
import type { LoanSource } from '@/game/types';
import {
  Button, CompactActionSheet, CompactPlayerRow, Line, money, Note, Panel, s,
} from './UI';
import type { CompactAction, CompactDetail } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, wonderkidScoutNote } from './playerBadges';

export function AcademyPanel() {
  const {game,act}=useGame();
  const [sheet,setSheet]=useState<{title:string;description?:string;details:CompactDetail[];actions:CompactAction[]}|null>(null);
  if(!game)return null;
  const academy=game.academy,club=ownClub(game),built=hasFacility(game,'academy');
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...academy.players,...academy.candidates]);
  const capacity=academyCapacity(academy.level),slots=academySigningSlots(academy.level);
  const cost=academyUpgradeCost(academy.level+1);
  const scoutCost=academyScoutCost(game);
  const message=(action:(next:NonNullable<typeof game>)=>void)=>act(action);
  const offerSets=new Map(academy.offers.map(set=>[`${set.source}:${set.playerId}`,set]));
  const firstTeamEligible=club.squad.filter(player=>player.age<=21&&!player.onLoan);
  const loanPlayer=(id:number,source:LoanSource)=>source==='academy'
    ?currentAcademyPlayer(game,id):currentOwnPlayer(game,id);
  const offerActions=(id:number,source:LoanSource)=> {
    const offerSet=offerSets.get(`${source}:${id}`);
    if(!offerSet)return [{
      id:`loan-offers-${source}-${id}`,title:'Get loan offers',onPress:()=>message(next=>{createLoanOffers(next,id,source);}),
    }];
    const actions:CompactAction[]=[
      ...offerSet.offers.map(offer=>({
        id:`accept-loan-${id}-${offer.clubId}`,
        title:`Accept ${loanDestinationName(game,offer.clubId)} · ${offer.playingTime}`,
        onPress:()=>message(next=>{acceptLoanOffer(next,id,offer.clubId);}),
      })),
      {
        id:`cancel-loan-offers-${id}`,title:'Cancel offers',secondary:true,
        onPress:()=>message(next=>{cancelLoanOffers(next,id);}),
      },
    ];
    if(source==='first_team')actions.push({
      id:`refresh-loan-offers-${id}`,title:'Refresh loan offers',secondary:true,
      onPress:()=>message(next=>{createLoanOffers(next,id,source);}),
    });
    return actions;
  };

  return <>
    <Panel title="Youth Academy">
      <Line label="Academy level" value={built?`Level ${academy.level}`:'Not built'}/>
      {built&&<Line label="Spaces used" value={`${academy.players.length} / ${capacity} · loaned players still use a space`}/>}
      {academy.intakeSeason!==null&&<Line label="Current intake" value={`Season ${academy.intakeSeason} · ${academy.signedThisIntake}/${slots} signings`}/>}
      {!built?<Note>Buy the Youth Academy in the Ground screen’s Facilities list to receive the first candidates immediately. New intakes arrive once per season after rollover.</Note>
        :<Note>Higher levels improve candidate potential and training. Estimates start at ±12; Scouting narrows them to ±7, a paid scout to ±3, and age narrows them further. Exact potential stays hidden.</Note>}
      {built&&academy.level<4&&<Button
        title={`Upgrade to Level ${academy.level+1} · ${money(cost)}`}
        disabled={game.cash<0||game.cash<cost}
        id={`academy-upgrade-${academy.level+1}`}
        onPress={()=>message(next=>{upgradeAcademy(next);})}
      />}
      {built&&academy.level<4&&game.cash<0&&<Note>The board has frozen academy upgrades while the club is in debt.</Note>}
    </Panel>

    {built&&<Panel title="Candidates">
      {academy.candidates.length>0&&<>
        <Note>{academy.candidates.length} candidates · up to {Math.max(0,slots-academy.signedThisIntake)} signings left this intake. Unresolved candidates leave when the first match is played.</Note>
        {academy.candidates.map(candidate=><CompactPlayerRow key={candidate.id}
          id={`compact-academy-candidate-${candidate.id}`}
          name={formatPlayerName(candidate,duplicateIds)} position={candidate.position} age={candidate.age}
          overall={candidate.overall} status={candidate.scouted?'Scouted':'Unscouted'}
          onPress={()=>setSheet({
            title:formatPlayerName(candidate,duplicateIds),
            description:`${candidate.subPosition} · candidate · ${candidate.scouted?'scouted':'not scouted'}`,
            details:[
              {label:'Estimated potential',value:`${candidate.potentialRange.min}–${candidate.potentialRange.max}`},
              ...(wonderkidScoutNote(candidate)?[{label:'Scout note',value:wonderkidScoutNote(candidate)!}]:[]),
            ],
            actions:[
              {id:`academy-sign-${candidate.id}`,title:'Sign',disabled:academy.players.length>=capacity||academy.signedThisIntake>=slots,
                onPress:()=>message(next=>{signAcademyCandidate(next,candidate.id);})},
              {id:`academy-scout-${candidate.id}`,title:candidate.scouted?'Already scouted':`Scout · ${money(scoutCost)}`,
                secondary:true,disabled:candidate.scouted||game.cash<0||game.cash<scoutCost,
                onPress:()=>message(next=>{scoutAcademyCandidate(next,candidate.id);})},
              {id:`academy-reject-${candidate.id}`,title:'Not interested',secondary:true,
                onPress:()=>message(next=>{rejectAcademyCandidate(next,candidate.id);})},
            ],
          })}/>)}
        <Button title="Release all candidates" secondary id="academy-release-candidates"
          onPress={()=>message(next=>{releaseAllAcademyCandidates(next);})}/>
      </>}
      {!academy.candidates.length&&<Note>{academy.intakeSeason===game.season
        ?'All candidates have been signed or released.'
        :'A new intake arrives at the next season rollover.'}</Note>}
    </Panel>}

    {built&&<Panel title="Academy players">
      {!academy.players.length?<Note>No signed academy players yet.</Note>:academy.players.map(player=><CompactPlayerRow key={player.id}
        id={`compact-academy-player-${player.id}`} name={formatPlayerName(player,duplicateIds)}
        position={player.position} age={player.age} overall={player.overall}
        status={player.onLoan?'On loan':player.age>=19?'Decision due before next season':player.age===18?'Decision due next season':'Academy'}
        onPress={()=>setSheet({
          title:formatPlayerName(player,duplicateIds),
          description:`${player.subPosition} · ${player.onLoan?'on loan':player.age>=19?'must be promoted or released before next season':'academy player'}`,
          details:[
            {label:'Estimated potential',value:`${player.potentialRange.min}–${player.potentialRange.max}`},
            ...(player.onLoan?[{label:'Loan status',value:'Returns at season rollover; keeps an academy space.'}]:[]),
          ],
          actions:[
            {id:`academy-promote-${player.id}`,title:'Promote',disabled:player.onLoan||club.squad.length>=MAX_SQUAD_SIZE,
              onPress:()=>message(next=>{promoteAcademyPlayer(next,player.id);})},
            {id:`academy-loan-${player.id}`,title:'Loan offers',secondary:true,disabled:player.onLoan||player.age<17,
              onPress:()=>message(next=>{createLoanOffers(next,player.id,'academy');})},
            {id:`academy-keep-${player.id}`,title:'Keep',secondary:true,
              onPress:()=>message(next=>{markAcademyPlayerKept(next,player.id);})},
            {id:`academy-release-${player.id}`,title:'Release',secondary:true,
              onPress:()=>message(next=>{releaseAcademyPlayer(next,player.id);})},
          ],
        })}/>)}
      {club.squad.length>=MAX_SQUAD_SIZE&&<Note>Quick-sell or list a first-team player to make room for a promotion.</Note>}
    </Panel>}

    {built&&<Panel title="On loan and offers">
      <Note>Loans last one season, and the destination pays wages. Academy players aged 17+ can also receive one regular-playing-time non-league offer at a lower standard.</Note>
      {academy.loans.map(loan=>{
        const player=loanPlayer(loan.playerId,loan.source);if(!player)return null;
        return <CompactPlayerRow key={`loan-${loan.playerId}`} id={`compact-loan-player-${loan.playerId}`}
          name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
          status={`Loan · ${loan.playingTime} · ${loanDestinationName(game,loan.clubId)}`}
          onPress={()=>setSheet({
            title:formatPlayerName(player,duplicateIds),description:'Loan in progress',
            details:[
              {label:'Destination',value:loanDestinationName(game,loan.clubId)},
              {label:'Playing time',value:loan.playingTime},
              {label:'Appearances',value:loan.appearances},
              {label:'Recent ratings',value:loan.ratingTrend.length?loan.ratingTrend.join(' · '):'No appearances yet'},
              {label:'Returns',value:'At season rollover'},
            ],
            actions:[],
          })}/>;
      })}
      {academy.offers.map(set=>{
        const player=loanPlayer(set.playerId,set.source);if(!player)return null;
        return <CompactPlayerRow key={`offers-${set.playerId}`} id={`compact-loan-offers-${set.playerId}`}
          name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
          status={`${set.offers.length} loan offers`}
          onPress={()=>setSheet({
            title:formatPlayerName(player,duplicateIds),description:'Choose a loan destination',
            details:set.offers.map(offer=>({
              label:loanDestinationName(game,offer.clubId),
              value:`${offer.playingTime} playing time${offer.playingTime==='Regular'?' · non-league':''}`,
            })),
            actions:offerActions(set.playerId,set.source),
          })}/>;
      })}
      <Text style={[s.text,{fontWeight:'700'}]}>First-team players aged 21 or younger</Text>
      {firstTeamEligible.length===0?<Note>No first-team players are currently eligible for a loan.</Note>
        :firstTeamEligible.map(player=><CompactPlayerRow key={`first-${player.id}`} id={`compact-first-team-loan-${player.id}`}
          name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
          status={offerSets.has(`first_team:${player.id}`)?'Offers ready':'Loan eligible'}
          onPress={()=>setSheet({
            title:formatPlayerName(player,duplicateIds),description:'First-team loan',
            details:[{label:'Current status',value:'Available to loan; your club retains the player.'}],
            actions:offerActions(player.id,'first_team'),
          })}/>)}
      {!academy.loans.length&&!academy.offers.length&&<Note>Loaned players cannot play for your club. The loan club covers their wages for the season.</Note>}
    </Panel>}
    <CompactActionSheet visible={!!sheet} title={sheet?.title??'Player'}
      description={sheet?.description} details={sheet?.details} actions={sheet?.actions??[]}
      onClose={()=>setSheet(null)}/>
  </>;
}
