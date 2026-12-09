import React from 'react';
import { Text, View } from 'react-native';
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
import { Button, Line, money, Note, Panel, s } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, wonderkidScoutNote } from './playerBadges';

export function AcademyPanel() {
  const {game,act}=useGame();
  if(!game)return null;
  const academy=game.academy,club=ownClub(game),built=hasFacility(game,'academy');
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...academy.players,...academy.candidates]);
  const capacity=academyCapacity(academy.level),slots=academySigningSlots(academy.level);
  const cost=academyUpgradeCost(academy.level+1);
  const scoutCost=academyScoutCost(game);
  const message=(action:(next:NonNullable<typeof game>)=>void)=>act(action);
  const offerSets=new Map(academy.offers.map(set=>[`${set.source}:${set.playerId}`,set]));
  const firstTeamEligible=club.squad.filter(player=>player.age<=21&&!player.onLoan);
  const loanName=(id:number,source:LoanSource)=>{
    const player=source==='academy'?currentAcademyPlayer(game,id):currentOwnPlayer(game,id);
    return player?formatPlayerName(player,duplicateIds):source==='academy'?'Academy player':'First-team player';
  };

  return <>
    <Panel title="Youth Academy">
      <Line label="Academy level" value={built?`Level ${academy.level}`:'Not built'}/>
      {built&&<Line label="Spaces used" value={`${academy.players.length} / ${capacity} · loaned players still use a space`}/>}
      {academy.intakeSeason!==null&&<Line label="Current intake" value={`Season ${academy.intakeSeason} · ${academy.signedThisIntake}/${slots} signings`}/>}
      {!built?<Note>Buy the Youth Academy in the Ground screen’s Facilities list to receive an annual youth intake.</Note>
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
        <Note>{academy.candidates.length} candidates · sign up to {Math.max(0,slots-academy.signedThisIntake)} more this intake, if there is space. Unresolved candidates are released when the first match is played.</Note>
        {academy.candidates.map(candidate=><View key={candidate.id} style={s.separator}>
          <Text style={[s.text,{fontWeight:'700'}]}>{formatPlayerName(candidate,duplicateIds)} · {candidate.subPosition} · age {candidate.age}</Text>
          <Line label="Current rating" value={`${candidate.overall} OVR`}/>
          <Line label="Estimated potential" value={`${candidate.potentialRange.min}–${candidate.potentialRange.max}`}/>
          {wonderkidScoutNote(candidate)&&<Note>{wonderkidScoutNote(candidate)}</Note>}
          <View style={s.row}>
            <Button title={`Sign · ${Math.max(0,capacity-academy.players.length)} spaces`} id={`academy-sign-${candidate.id}`}
              disabled={academy.players.length>=capacity||academy.signedThisIntake>=slots}
              onPress={()=>message(next=>{signAcademyCandidate(next,candidate.id);})}/>
            <Button title={candidate.scouted?'Scouted':`Scout · ${money(scoutCost)}`} secondary id={`academy-scout-${candidate.id}`}
              disabled={candidate.scouted||game.cash<0||game.cash<scoutCost}
              onPress={()=>message(next=>{scoutAcademyCandidate(next,candidate.id);})}/>
            <Button title="Not interested" secondary id={`academy-reject-${candidate.id}`}
              onPress={()=>message(next=>{rejectAcademyCandidate(next,candidate.id);})}/>
          </View>
        </View>)}
        <Button title="Release all candidates" secondary id="academy-release-candidates"
          onPress={()=>message(next=>{releaseAllAcademyCandidates(next);})}/>
      </>}
      {!academy.candidates.length&&<Note>{academy.intakeSeason===game.season
        ?'All candidates have been signed or released.'
        :'A new intake arrives at the next season rollover.'}</Note>}
      {academy.players.length>=capacity&&<Note>The Academy is full. Promote or release a player to free a space; loaned players still count toward capacity.</Note>}
    </Panel>}

    {built&&<Panel title="Academy players">
      {!academy.players.length?<Note>No signed academy players yet.</Note>:academy.players.map(player=><View key={player.id} style={s.separator}>
        <Text style={[s.text,{fontWeight:'700'}]}>{formatPlayerName(player,duplicateIds)} · {player.subPosition} · age {player.age}</Text>
        <Line label="Current rating" value={`${player.overall} OVR`}/>
        <Line label="Estimated potential" value={`${player.potentialRange.min}–${player.potentialRange.max}`}/>
        {player.onLoan&&<Note>On loan · returns at season rollover · still uses an academy space.</Note>}
        {player.age===18&&!player.onLoan&&<Note>Plan to promote or release before the season after next.</Note>}
        {player.age>=19&&!player.onLoan&&<Note>Must be promoted or released before the next season starts.</Note>}
        <View style={s.row}>
          <Button title="Promote" id={`academy-promote-${player.id}`}
            disabled={player.onLoan||club.squad.length>=MAX_SQUAD_SIZE}
            onPress={()=>message(next=>{promoteAcademyPlayer(next,player.id);})}/>
          <Button title="Loan offers" secondary id={`academy-loan-${player.id}`}
            disabled={player.onLoan||player.age<17}
            onPress={()=>message(next=>{createLoanOffers(next,player.id,'academy');})}/>
          <Button title="Keep" secondary id={`academy-keep-${player.id}`}
            onPress={()=>message(next=>{markAcademyPlayerKept(next,player.id);})}/>
          <Button title="Release" secondary id={`academy-release-${player.id}`}
            onPress={()=>message(next=>{releaseAcademyPlayer(next,player.id);})}/>
        </View>
      </View>)}
      {club.squad.length>=MAX_SQUAD_SIZE&&<Note>Quick-sell or list a first-team player to make room for a promotion.</Note>}
    </Panel>}

    {built&&<Panel title="On loan and offers">
      <Note>Loans last one season, and the destination pays wages. Academy players aged 17+ can also receive one regular-playing-time non-league offer at a lower standard.</Note>
      {academy.loans.map(loan=><View key={`loan-${loan.playerId}`} style={s.separator}>
        <Text style={[s.text,{fontWeight:'700'}]}>{loanName(loan.playerId,loan.source)} · {loan.playingTime} playing time</Text>
        <Line label="Club" value={loanDestinationName(game,loan.clubId)}/>
        <Line label="Appearances" value={loan.appearances}/>
        <Line label="Recent ratings" value={loan.ratingTrend.length?loan.ratingTrend.join(' · '):'No appearances yet'}/>
        <Note>{loan.source==='academy'?'Still occupies an academy space. ':''}Returns at season rollover.</Note>
      </View>)}
      {academy.offers.map(set=><View key={`offers-${set.playerId}`} style={s.separator}>
        <Text style={[s.text,{fontWeight:'700'}]}>{loanName(set.playerId,set.source)} · loan offers</Text>
        {set.offers.map(offer=><View key={offer.clubId} style={s.separator}>
          <Line label={loanDestinationName(game,offer.clubId)} value={`${offer.playingTime} playing time${offer.playingTime==='Regular'?' · non-league':''}`}/>
          <Button title="Accept loan" id={`accept-loan-${set.playerId}-${offer.clubId}`}
            onPress={()=>message(next=>{acceptLoanOffer(next,set.playerId,offer.clubId);})}/>
        </View>)}
        <Button title="Cancel offers" secondary id={`cancel-loan-offers-${set.playerId}`}
          onPress={()=>message(next=>{cancelLoanOffers(next,set.playerId);})}/>
      </View>)}
      <Text style={[s.text,{fontWeight:'700'}]}>First-team players aged 21 or younger</Text>
      {firstTeamEligible.length===0?<Note>No first-team players are currently eligible for a loan.</Note>
        :firstTeamEligible.map(player=><View key={`first-${player.id}`} style={s.separator}>
          <Line label={`${formatPlayerName(player,duplicateIds)} · ${player.position} · age ${player.age}`} value={`${player.overall} OVR`}/>
          <Button title={offerSets.has(`first_team:${player.id}`)?'Refresh loan offers':'Get loan offers'} secondary
            id={`first-team-loan-${player.id}`}
            onPress={()=>message(next=>{createLoanOffers(next,player.id,'first_team');})}/>
        </View>)}
      {!academy.loans.length&&!academy.offers.length&&<Note>Loaned players cannot play for your club. The loan club covers their wages for the season.</Note>}
    </Panel>}
  </>;
}
