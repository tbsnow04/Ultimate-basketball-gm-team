import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ownClub } from '../game/game';
import { canSell, refreshMarket } from '../game/transfers';
import { academyScoutCost, scoutTransferPlayer } from '../game/academy';
import {
  advanceTransferMarket, canSubmitTransferOffer, marketAskingPrice, rebuildTransferMarket,
  resolvePreContractsAtRollover, respondToIncomingBid, signFreeAgent, submitPreContract,
  simulateAiTransferWindow, submitTransferOffer, submitTransferTerms, transferWindow,
} from '../game/transferMarket';
import { renewalDemand } from '../game/contracts';
import { gameRandom, seededRandom } from '../game/random';
import { MAX_SQUAD_SIZE, MIN_SQUAD_SIZE } from '../game/constants';
import { acceptLoanOffer, createLoanOffers } from '../game/academy';

test('transfer market lists every AI player and free agent, and asking prices reflect contracts',()=>{
  const game=createGame(71001);
  const expected=game.clubs.filter(club=>club.id!==game.ownClubId).reduce((sum,club)=>sum+club.squad.length,0);
  assert.equal(game.market.length,expected+game.freeAgents.length);
  assert.ok(game.market.every(item=>item.clubId&&item.clubId!==game.ownClubId));
  const player=game.market.find(item=>item.clubId)!.player;
  const multiYear=marketAskingPrice(player,game.season);
  player.contract.endSeason=game.season;
  const expiring=marketAskingPrice(player,game.season);
  player.contract.role='Key player';
  const keyPlayer=marketAskingPrice(player,game.season);
  assert.ok(expiring<multiYear);
  assert.ok(keyPlayer>expiring);
});

test('windows open at summer and after round six, while free agents can sign outside them',()=>{
  const game=createGame(71002);
  assert.equal(transferWindow(game),'summer');
  assert.equal(canSell(game,ownClub(game).squad[0]!),true);
  game.round=1;
  assert.equal(transferWindow(game),null);
  assert.equal(canSell(game,ownClub(game).squad[0]!),false);
  game.round=6;
  assert.equal(transferWindow(game),'january');
  game.round=7;
  assert.equal(transferWindow(game),null);
  assert.throws(()=>createLoanOffers(game,ownClub(game).squad[0]!.id,'first_team'),/only during an open transfer window/);

  game.round=6;
  const loanee=ownClub(game).squad.find(player=>player.age<=21)!;
  loanee.age=20;
  const destination=createLoanOffers(game,loanee.id,'first_team')[0]!;
  game.round=7;
  assert.throws(()=>acceptLoanOffer(game,loanee.id,destination),/only during an open transfer window/);

  const source=game.clubs.find(club=>club.id!==game.ownClubId)!;
  const player=source.squad.pop()!;
  game.freeAgents.push(player);
  refreshMarket(game,gameRandom(game));
  game.round=12;
  const before=ownClub(game).squad.length;
  signFreeAgent(game,player.id);
  assert.equal(ownClub(game).squad.length,before+1);
  assert.equal(game.market.some(item=>item.player.id===player.id),false);
});

test('market scouting charges the club and stores a range containing true potential',()=>{
  const game=createGame(71006),target=game.market[0]!,player=target.player;
  const cost=academyScoutCost(game),cash=game.cash;
  scoutTransferPlayer(game,player.id);
  assert.equal(game.cash,cash-cost);
  assert.ok(player.potentialRange);
  assert.ok(player.potentialRange!.min<=player.potential&&player.potential<=player.potentialRange!.max);
  assert.throws(()=>scoutTransferPlayer(game,player.id),/already been scouted/);
});

test('AI clubs sign free agents while keeping the replaced player available',()=>{
  const game=createGame(71009);
  const club=game.clubs.find(item=>item.id!=='club-0'&&item.division===0)!;
  const outgoing=club.squad.filter(player=>player.position==='DEF')
    .sort((a,b)=>a.overall-b.overall)[0]!;
  const candidate={...outgoing,id:game.nextId++,name:'Rory Free',joinedSeason:undefined,
    contract:{...outgoing.contract}};
  game.freeAgents.push(candidate);
  const values=[.9,.1,.9,.9,.9,.9];
  simulateAiTransferWindow(game,()=>values.shift()??.9);
  assert.ok(club.squad.some(player=>player.id===candidate.id));
  assert.ok(game.freeAgents.some(player=>player.id===outgoing.id));
  assert.ok(game.aiTransfers?.some(item=>item.playerId===candidate.id&&item.reason==='signing'));
});

test('AI clubs exchange similar players during transfer windows',()=>{
  const game=createGame(71010);
  const clubs=game.clubs.filter(item=>item.id!=='club-0'&&item.division===0).slice(0,2);
  const [first,second]=clubs as [typeof game.clubs[number],typeof game.clubs[number]];
  const a=first.squad[0]!,b=second.squad[0]!;
  a.position='FWD';a.name='Alex Alpha';b.position='FWD';b.name='Ben Beta';b.overall=a.overall;
  for(const club of [first,second])for(const player of club.squad)if(player.id!==a.id&&player.id!==b.id)player.position='DEF';
  const firstSize=first.squad.length,secondSize=second.squad.length;
  simulateAiTransferWindow(game,()=>.1);
  assert.ok(first.squad.some(player=>player.id===b.id));
  assert.ok(second.squad.some(player=>player.id===a.id));
  assert.equal(first.squad.length,firstSize);
  assert.equal(second.squad.length,secondSize);
  assert.ok(game.aiTransfers?.some(item=>item.reason==='market'));
});

test('transfer bids accept, counter, cap attempts, and charge only after terms are accepted',()=>{
  const game=createGame(71003);
  game.cash=10_000_000;
  const target=game.market.find(item=>item.clubId)!;
  const asking=marketAskingPrice(target.player,game.season);
  const bid=submitTransferOffer(game,target.player.id,Math.round(asking*.9/500)*500);
  assert.equal(game.cash,10_000_000);
  game.round=1;
  advanceTransferMarket(game,seededRandom(1));
  assert.equal(bid.status,'countered');
  assert.equal(canSubmitTransferOffer(game,target.player.id),true);
  const next=submitTransferOffer(game,target.player.id,asking);
  assert.equal(next.attempt,2);
  game.round=2;
  advanceTransferMarket(game,seededRandom(2));
  assert.equal(next.status,'contract talks');
  assert.equal(next.agreedAmount,asking);
  const seller=game.clubs.find(club=>club.id===next.clubId)!;
  const own=ownClub(game),beforeCash=game.cash,previousSquad=own.squad.length;
  const demand=renewalDemand(seller.squad.find(player=>player.id===next.playerId)!,game.division);
  game.rng=1;
  const terms=submitTransferTerms(game,next.id,{
    weeklyWage:demand.weeklyWage*2,length:demand.length,role:demand.role,
  });
  assert.equal(terms.accepted,true);
  assert.equal(next.status,'completed');
  assert.equal(game.cash,beforeCash-asking);
  assert.equal(own.squad.length,previousSquad+1);
  assert.equal(seller.squad.length,17);
  assert.equal(game.ledger.at(-1)?.amount,-asking);
});

test('very low offers are rejected and failed personal terms do not spend the fee',()=>{
  const game=createGame(71007);
  game.cash=5_000_000;
  const target=game.market.find(item=>item.clubId)!;
  const asking=marketAskingPrice(target.player,game.season);
  const low=submitTransferOffer(game,target.player.id,Math.max(500,Math.round(asking*.5/500)*500));
  game.round=1;
  advanceTransferMarket(game,seededRandom(3));
  assert.equal(low.status,'rejected');
  game.round=6;
  const nextTarget=game.market.find(item=>item.clubId)!;
  const nextAsking=marketAskingPrice(nextTarget.player,game.season);
  const acceptedBid=submitTransferOffer(game,nextTarget.player.id,nextAsking);
  game.round=7;
  advanceTransferMarket(game,seededRandom(4));
  assert.equal(acceptedBid.status,'contract talks');
  const seller=game.clubs.find(club=>club.id===acceptedBid.clubId)!;
  const player=seller.squad.find(item=>item.id===acceptedBid.playerId)!;
  const cash=game.cash,ownSize=ownClub(game).squad.length;
  const result=submitTransferTerms(game,acceptedBid.id,{
    weeklyWage:Math.max(0,renewalDemand(player,game.division).weeklyWage*.5),length:1,role:'Squad',
  });
  assert.equal(result.accepted,false);
  assert.equal(result.closed,true);
  assert.equal(game.cash,cash);
  assert.equal(ownClub(game).squad.length,ownSize);
  assert.equal(acceptedBid.status,'contract talks');
});

test('incoming bids can be accepted only in-window and cannot sell below sixteen',()=>{
  const game=createGame(71004);
  const own=ownClub(game),player=own.squad[0]!,buyer=game.clubs.find(club=>club.id!==own.id)!;
  const offer={id:987654,playerId:player.id,clubId:buyer.id,amount:50_000,season:game.season,
    window:'summer' as const,submittedRound:0,status:'waiting' as const};
  game.incomingBids.push(offer);
  const cash=game.cash;
  respondToIncomingBid(game,offer.id,'accept');
  assert.equal(offer.status,'accepted');
  assert.equal(game.cash,cash+offer.amount);
  assert.ok(buyer.squad.some(item=>item.id===player.id));

  const second=own.squad.slice(0,MIN_SQUAD_SIZE-1);
  own.squad=second;
  const cannotSell=own.squad[0]!;
  assert.equal(canSell(game,cannotSell),false);
  game.incomingBids.push({...offer,id:987655,playerId:cannotSell.id,status:'waiting'});
  game.round=7;
  assert.throws(()=>respondToIncomingBid(game,987655,'accept'),/only be answered during an open transfer window/);
  game.round=6;
  assert.throws(()=>respondToIncomingBid(game,987655,'accept'),/at least 16/);
  assert.equal(MAX_SQUAD_SIZE,22);
});

test('unanswered incoming bids expire after the next round',()=>{
  const game=createGame(71008),own=ownClub(game),buyer=game.clubs.find(club=>club.id!==own.id)!;
  const bid={id:991001,playerId:own.squad[0]!.id,clubId:buyer.id,amount:25_000,
    season:game.season,window:'summer' as const,submittedRound:0,status:'waiting' as const};
  game.incomingBids.push(bid);
  game.round=1;
  advanceTransferMarket(game,seededRandom(8));
  assert.equal(bid.status,'expired');
});

test('pre-contracts move eligible expiring players for free at rollover',()=>{
  const game=createGame(71005);
  game.round=8;
  const target=game.market.find(item=>item.clubId)!.player;
  target.contract.endSeason=game.season;
  const terms={...renewalDemand(target,ownClub(game).division),weeklyWage:renewalDemand(target,ownClub(game).division).weeklyWage*2};
  game.rng=1;
  const result=submitPreContract(game,target.id,game.ownClubId,terms);
  assert.equal(result.accepted,true);
  assert.equal(game.preContracts.length,1);
  const originalClub=game.clubs.find(club=>club.squad.some(player=>player.id===target.id))!;
  const own=ownClub(game),before=own.squad.length;
  resolvePreContractsAtRollover(game,new Map());
  assert.equal(originalClub.squad.some(player=>player.id===target.id),false);
  assert.equal(own.squad.length,before+1);
  assert.equal(own.squad.find(player=>player.id===target.id)?.joinedSeason,game.season+1);
  assert.equal(game.preContracts.length,0);
  rebuildTransferMarket(game);
});
