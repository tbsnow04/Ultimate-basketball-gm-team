import type {
  GameState, Player, PreContract, TransferBid, TransferWindow,
} from './types';
import { gameRandom } from './random';
import { playerValue } from './players';
import {
  createPlayerContract, defaultContractLength, isRenewalOfferTooLow,
  renewalDemand, renewalOfferChance, type RenewalDemand,
} from './contracts';
import { autoLineup } from './lineup';
import { applyBestFitTactics } from './tactics';
import { MIN_SQUAD_SIZE, MAX_SQUAD_SIZE } from './constants';
import { recordYoungSigning } from './objectives';
import { surnameKeyForName } from './playerNames';

export function transferWindow(game:Pick<GameState,'round'>):TransferWindow|null {
  return game.round===0?'summer':game.round===6?'january':null;
}

export function transferWindowStatus(game:Pick<GameState,'round'>):string {
  if(game.round===0)return 'Summer window open · closes at kick-off of round 1';
  if(game.round===6)return 'January window open · closes at kick-off of round 8';
  return game.round<6
    ?`Transfer window closed · next opens after round 6`
    :game.round<14
      ?'Transfer window closed · next opens after season rollover'
      :'Summer window opens after season rollover';
}

export function marketAskingPrice(player:Player,season:number):number {
  const value=playerValue(player);
  const seasonsLeft=player.contract.endSeason-season+1;
  const contractFactor=seasonsLeft<=1?.78:seasonsLeft===2?.94:1.08+Math.min(.12,(seasonsLeft-3)*.03);
  const importance=player.contract.role==='Key player'?1.24:player.contract.role==='Starter'?1.12:1;
  return Math.max(500,Math.round(value*contractFactor*importance/500)*500);
}

export function rebuildTransferMarket(game:GameState):void {
  const own=game.clubs.find(club=>club.id===game.ownClubId);
  game.market=[
    ...game.clubs.filter(club=>club.id!==game.ownClubId)
      .flatMap(club=>club.squad.map(player=>({player,clubId:club.id,price:marketAskingPrice(player,game.season)}))),
    ...game.freeAgents.map(player=>({player,price:0})),
  ];
  const ids=new Set(game.market.map(item=>item.player.id));
  game.shortlist=game.shortlist.filter(id=>ids.has(id));
  if(!own)throw new Error('The managed club is missing from the transfer market.');
}

function followUpWindow(game:GameState,playerId:number):TransferWindow|null {
  const previous=game.transferBids.find(bid=>bid.playerId===playerId&&bid.season===game.season&&
    bid.status==='countered'&&(bid.window==='summer'?game.round>0&&game.round<6:game.round>6&&game.round<14));
  return previous?.window??null;
}

export function canSubmitTransferOffer(game:GameState,playerId:number):boolean {
  const target=game.market.find(item=>item.player.id===playerId),seller=target?.clubId
    ?game.clubs.find(club=>club.id===target.clubId):undefined;
  const own=game.clubs.find(club=>club.id===game.ownClubId);
  return Boolean(own&&own.squad.length<MAX_SQUAD_SIZE&&target?.clubId&&seller&&seller.squad.length>MIN_SQUAD_SIZE&&
    (transferWindow(game)||followUpWindow(game,playerId)));
}

function playerInMarket(game:GameState,id:number):Player|undefined {
  return game.market.find(item=>item.player.id===id)?.player;
}

export function cancelTransferBidsForPlayer(game:GameState,playerId:number,exceptId?:number):void {
  for(const bid of game.transferBids) {
    if(bid.playerId===playerId&&bid.id!==exceptId&&
      (bid.status==='waiting'||bid.status==='countered'||bid.status==='contract talks')) {
      bid.status='collapsed';
    }
  }
  for(const bid of game.incomingBids) {
    if(bid.playerId===playerId&&(bid.status==='waiting'||bid.status==='countered'))bid.status='rejected';
  }
}

export function submitTransferOffer(game:GameState,playerId:number,amount:number):TransferBid {
  const window=transferWindow(game)??followUpWindow(game,playerId);
  if(!window)throw new Error('Transfers are available only during an open window, except to answer an active counter-offer.');
  const target=game.market.find(item=>item.player.id===playerId);
  if(!target?.clubId)throw new Error('This player is not available for a transfer fee.');
  const seller=game.clubs.find(club=>club.id===target.clubId);
  if(!seller||seller.squad.length<=MIN_SQUAD_SIZE)throw new Error('The selling club must keep at least sixteen first-team players.');
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  if(own.squad.length>=MAX_SQUAD_SIZE)throw new Error(`The squad is full (${MAX_SQUAD_SIZE} players).`);
  if(game.cash<0)throw new Error('The board has frozen player purchases while the club is in debt.');
  if(!Number.isFinite(amount)||amount<500)throw new Error('Offer must be at least £500.');
  if(game.transferBids.some(bid=>bid.playerId===playerId&&bid.status==='waiting')) {
    throw new Error('Wait for the club to answer the current offer.');
  }
  const attempts=game.transferBids.filter(bid=>bid.playerId===playerId&&bid.season===game.season&&bid.window===window).length;
  if(attempts>=3)throw new Error('You have used all three offers for this player in the current window.');
  if(!target.player||!game.clubs.some(club=>club.id===target.clubId&&club.squad.some(player=>player.id===playerId))) {
    throw new Error('This player is no longer at that club.');
  }
  const bid:TransferBid={
    id:game.nextId++,playerId,clubId:target.clubId,amount,season:game.season,window,
    submittedRound:game.round,attempt:attempts+1,status:'waiting',
  };
  game.transferBids.push(bid);
  return bid;
}

export function signFreeAgent(game:GameState,playerId:number):void {
  const player=game.freeAgents.find(item=>item.id===playerId),own=game.clubs.find(club=>club.id===game.ownClubId)!;
  if(!player)throw new Error('This free agent is no longer available.');
  if(own.squad.length>=MAX_SQUAD_SIZE)throw new Error(`The squad is full (${MAX_SQUAD_SIZE} players).`);
  if(game.cash<0)throw new Error('The board has frozen player purchases while the club is in debt.');
  player.joinedSeason=game.season;
  player.contract=createPlayerContract(player,game.season,game.division);
  own.squad.push(player);
  own.lineup=autoLineup(own);
  game.freeAgents=game.freeAgents.filter(item=>item.id!==playerId);
  recordYoungSigning(game,player.age);
  rebuildTransferMarket(game);
  game.ledger.push({season:game.season,round:game.round+1,description:`Signed free agent ${player.name}`,amount:0});
}

export function submitTransferTerms(
  game:GameState,bidId:number,offer:RenewalDemand,
):{accepted:boolean;chance:number;closed:boolean} {
  const bid=game.transferBids.find(item=>item.id===bidId);
  if(!bid||bid.status!=='contract talks')throw new Error('There are no contract talks for this offer.');
  if(bid.termsClosed)throw new Error('Contract talks are closed until next season.');
  const seller=game.clubs.find(club=>club.id===bid.clubId);
  const player=seller?.squad.find(item=>item.id===bid.playerId);
  if(!player)throw new Error('This player is no longer at that club.');
  const attempts=bid.termsAttempts??0;
  if(attempts>=3)throw new Error('You have used all three personal-terms attempts.');
  bid.termsAttempts=attempts+1;
  const closed=isRenewalOfferTooLow(player,offer,game.division),
    chance=closed?0:renewalOfferChance(player,offer,game.division);
  const accepted=!closed&&gameRandom(game)()*100<chance;
  if(closed)bid.termsClosed=true;
  if(accepted)completePurchase(game,bid,player,offer);
  return {accepted,chance,closed};
}

function completePurchase(game:GameState,bid:TransferBid,player:Player,terms:RenewalDemand):void {
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const seller=game.clubs.find(club=>club.id===bid.clubId);
  const amount=bid.agreedAmount??bid.amount;
  if(!seller||!seller.squad.some(item=>item.id===player.id))throw new Error('The selling club no longer has this player.');
  if(player.onLoan)throw new Error('A loaned player cannot be transferred until they return.');
  if(own.squad.length>=MAX_SQUAD_SIZE)throw new Error(`The squad is full (${MAX_SQUAD_SIZE} players).`);
  if(seller.squad.length<=MIN_SQUAD_SIZE)throw new Error('The selling club will not go below sixteen players.');
  if(game.cash<amount)throw new Error('The club no longer has enough cash to complete this transfer.');
  seller.squad=seller.squad.filter(item=>item.id!==player.id);
  game.preContracts=game.preContracts.filter(item=>item.playerId!==player.id);
  seller.lineup=seller.lineup.map(id=>id===player.id?null:id);
  player.joinedSeason=game.season;
  player.contract=createPlayerContract(player,game.season,game.division,terms);
  own.squad.push(player);
  own.lineup=autoLineup(own);
  applyBestFitTactics(seller);
  game.cash-=amount;
  game.ledger.push({season:game.season,round:game.round+1,description:`Signed ${player.name} from ${seller.name}`,amount:-amount});
  bid.status='completed';
  cancelTransferBidsForPlayer(game,player.id,bid.id);
  rebuildTransferMarket(game);
}

export function respondToIncomingBid(
  game:GameState,bidId:number,action:'accept'|'counter'|'reject',counterAmount?:number,
):void {
  if(!transferWindow(game))throw new Error('Incoming bids can only be answered during an open transfer window.');
  const bid=game.incomingBids.find(item=>item.id===bidId),own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const player=bid&&own.squad.find(item=>item.id===bid.playerId);
  if(!bid||bid.status!=='waiting'||!player)throw new Error('This bid is no longer available.');
  if(action==='reject'){bid.status='rejected';return;}
  if(action==='counter') {
    if(!Number.isFinite(counterAmount)||counterAmount!<500)throw new Error('Counter offer must be at least £500.');
    bid.counterAmount=Math.round(counterAmount!/500)*500;
    bid.status='countered';return;
  }
  completeSaleToClub(game,player,bid.clubId,bid.amount);
  bid.status='accepted';
}

function completeSaleToClub(game:GameState,player:Player,buyerId:string,amount:number):void {
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const buyer=game.clubs.find(club=>club.id===buyerId);
  if(!buyer||!own.squad.some(item=>item.id===player.id))throw new Error('This sale is no longer valid.');
  if(player.onLoan)throw new Error('A loaned player cannot be sold until they return.');
  if(own.squad.length<=MIN_SQUAD_SIZE)throw new Error(`Keep at least ${MIN_SQUAD_SIZE} first-team players.`);
  const replacement=buyer.squad.filter(item=>item.position===player.position)
    .sort((a,b)=>a.overall-b.overall||a.id-b.id)[0];
  if(!replacement||buyer.squad.length>=MAX_SQUAD_SIZE)throw new Error('The buying club cannot complete this transfer.');
  buyer.squad=buyer.squad.filter(item=>item.id!==replacement.id);
  replacement.joinedSeason=game.season;
  game.freeAgents.push(replacement);
  player.joinedSeason=game.season;
  buyer.squad.push(player);buyer.lineup=[];
  applyBestFitTactics(buyer);
  own.squad=own.squad.filter(item=>item.id!==player.id);
  game.preContracts=game.preContracts.filter(item=>item.playerId!==player.id);
  own.lineup=own.lineup.map(id=>id===player.id?null:id);
  game.cash+=amount;
  game.ledger.push({season:game.season,round:game.round+1,description:`Sold ${player.name} to ${buyer.name}`,amount});
  cancelTransferBidsForPlayer(game,player.id);
  rebuildTransferMarket(game);
}

export function advanceTransferMarket(game:GameState,rng:()=>number):void {
  for(const bid of game.transferBids) {
    if(bid.status==='contract talks') {
      const seller=game.clubs.find(club=>club.id===bid.clubId);
      if(!seller?.squad.some(player=>player.id===bid.playerId))bid.status='collapsed';
    }
  }
  for(const bid of game.transferBids) {
    if(bid.status==='waiting'&&game.round>bid.submittedRound) {
      const target=playerInMarket(game,bid.playerId);
      const asking=target?marketAskingPrice(target,game.season):Infinity;
      if(!target){bid.status='rejected';continue;}
      if(bid.amount>=asking){bid.status='contract talks';bid.agreedAmount=bid.amount;}
      else if(bid.amount>=asking*.8){bid.status='countered';bid.counterAmount=asking;}
      else bid.status='rejected';
    }
  }
  for(const bid of game.incomingBids) {
    if(bid.status==='countered'&&game.round>bid.submittedRound) {
      const player=game.clubs.find(club=>club.id===game.ownClubId)?.squad.find(item=>item.id===bid.playerId);
      if(player&&rng()<.55) {
        completeSaleToClub(game,player,bid.clubId,bid.counterAmount??bid.amount);
        bid.status='accepted';
      } else bid.status='rejected';
    } else if(bid.status==='waiting'&&game.round>bid.submittedRound)bid.status='expired';
  }
  const window=transferWindow(game);
  if(!window) {
    game.academy.offers=[];
    makeAiPreContracts(game,rng);
    return;
  }
  simulateAiTransferWindow(game,rng);
  rebuildTransferMarket(game);
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  const average=own.squad.reduce((sum,player)=>sum+player.overall,0)/own.squad.length;
  const active=new Set(game.incomingBids.filter(bid=>bid.status==='waiting'||bid.status==='countered').map(bid=>bid.playerId));
  for(const player of own.squad) {
    if(player.onLoan||active.has(player.id)||own.squad.length<=MIN_SQUAD_SIZE)continue;
    const listed=game.listings.some(listing=>listing.playerId===player.id);
    const chance=.008+(listed?.09:0)+(player.overall>=average+5?.025:0)
      +(player.contract.weeklyWage<average*28?.012:0);
    if(rng()>=chance)continue;
    const buyers=game.clubs.filter(club=>club.id!==own.id&&club.division===own.division&&
      club.squad.length+game.preContracts.filter(item=>item.toClubId===club.id&&item.season===game.season).length<MAX_SQUAD_SIZE);
    if(!buyers.length)continue;
    const buyer=buyers[Math.floor(rng()*buyers.length)]!;
    const asking=listed
      ?game.listings.find(listing=>listing.playerId===player.id)?.askingPrice??playerValue(player)
      :marketAskingPrice(player,game.season);
    const amount=Math.round(asking*(.82+rng()*.35)/500)*500;
    game.incomingBids.push({
      id:game.nextId++,playerId:player.id,clubId:buyer.id,amount,
      season:game.season,window,submittedRound:game.round,status:'waiting',
    });
  }
}

export function submitPreContract(
  game:GameState,playerId:number,toClubId:string,terms:RenewalDemand,
):{accepted:boolean;chance:number} {
  if(game.round<8)throw new Error('Pre-contracts open from round 8.');
  const seller=game.clubs.find(club=>club.id!==game.ownClubId&&club.squad.some(item=>item.id===playerId));
  const player=seller?.squad.find(item=>item.id===playerId);
  const buyer=game.clubs.find(club=>club.id===toClubId);
  if(!player||!seller||!buyer||player.contract.endSeason!==game.season) {
    throw new Error('This player is not eligible for a pre-contract.');
  }
  if(player.age>=40||player.onLoan||seller.id===buyer.id)throw new Error('This player is not eligible for a pre-contract.');
  if(game.preContracts.some(item=>item.playerId===playerId))throw new Error('This player already has a pre-contract.');
  if(buyer.squad.length+game.preContracts.filter(item=>item.toClubId===buyer.id&&item.season===game.season).length>=MAX_SQUAD_SIZE) {
    throw new Error(`The squad would exceed ${MAX_SQUAD_SIZE} players next season.`);
  }
  const demand=renewalDemand(player,buyer.division);
  if(terms.weeklyWage<demand.weeklyWage*.62)throw new Error('The offer is below the player’s minimum wage demand.');
  const chance=renewalOfferChance(player,terms,buyer.division),accepted=gameRandom(game)()*100<chance;
  if(accepted)game.preContracts.push({
    playerId,fromClubId:seller.id,toClubId:buyer.id,season:game.season,
    weeklyWage:terms.weeklyWage,length:terms.length,role:terms.role,source:'player',
  });
  return {accepted,chance};
}

export function makeAiPreContracts(game:GameState,rng:()=>number):void {
  if(game.round<8)return;
  const own=game.clubs.find(club=>club.id===game.ownClubId)!;
  for(const player of own.squad) {
    if(player.onLoan||player.contract.endSeason!==game.season||player.age>=35||
      game.preContracts.some(item=>item.playerId===player.id))continue;
    const probability=player.overall>=70?.16:player.overall>=60?.08:.02;
    if(rng()>=probability)continue;
    const buyers=game.clubs.filter(club=>club.id!==own.id&&club.division===own.division&&
      club.squad.length+game.preContracts.filter(item=>item.toClubId===club.id&&item.season===game.season).length<MAX_SQUAD_SIZE);
    if(!buyers.length)continue;
    const buyer=buyers[Math.floor(rng()*buyers.length)]!,demand=renewalDemand(player,buyer.division);
    game.preContracts.push({
      playerId:player.id,fromClubId:own.id,toClubId:buyer.id,season:game.season,
      weeklyWage:demand.weeklyWage,length:defaultContractLength(player.age,player.overall),
      role:player.contract.role,source:'ai',
    });
  }
}

export function preContractForPlayer(game:GameState,playerId:number):PreContract|undefined {
  return game.preContracts.find(item=>item.playerId===playerId);
}

export function resolvePreContractsAtRollover(game:GameState,moves:Map<string,number>):void {
  const entries=game.preContracts.filter(item=>item.season===game.season);
  for(const entry of entries) {
    const from=game.clubs.find(club=>club.id===entry.fromClubId);
    const to=game.clubs.find(club=>club.id===entry.toClubId);
    const player=from?.squad.find(item=>item.id===entry.playerId);
    if(!from||!to||!player||player.age>=40||to.squad.length>=MAX_SQUAD_SIZE)continue;
    from.squad=from.squad.filter(item=>item.id!==player.id);
    from.lineup=from.lineup.map(id=>id===player.id?null:id);
    game.freeAgents=game.freeAgents.filter(item=>item.id!==player.id);
    player.joinedSeason=game.season+1;
    player.contract=createPlayerContract(player,game.season+1,moves.get(to.id)??to.division,{
      weeklyWage:entry.weeklyWage,length:entry.length,role:entry.role,
    });
    to.squad.push(player);
    to.lineup=autoLineup(to);
    applyBestFitTactics(from);
    cancelTransferBidsForPlayer(game,player.id);
  }
  game.preContracts=game.preContracts.filter(item=>item.season>game.season);
}

export function simulateAiTransferWindow(game:GameState,rng:()=>number):void {
  // Small, quality-neutral deals keep squads evolving without moving a
  // division's average OVR or changing the player's club finances.
  for(const division of [0,1,2]) {
    const negotiating=new Set(game.transferBids.filter(bid=>
      bid.status==='waiting'||bid.status==='countered'||bid.status==='contract talks').map(bid=>bid.playerId));
    const clubs=game.clubs.filter(club=>club.id!==game.ownClubId&&club.division===division);
    if(clubs.length<2)continue;
    if(rng()<.58) {
      const first=clubs[Math.floor(rng()*clubs.length)]!;
      const second=clubs.filter(club=>club.id!==first.id)[Math.floor(rng()*(clubs.length-1))]!;
      const pairs=first.squad.flatMap(a=>second.squad
        .filter(b=>!negotiating.has(a.id)&&!negotiating.has(b.id)
          &&a.position===b.position&&Math.abs(a.overall-b.overall)<=4
          &&!second.squad.some(player=>player.id!==b.id&&surnameKeyForName(player.name)===surnameKeyForName(a.name))
          &&!first.squad.some(player=>player.id!==a.id&&surnameKeyForName(player.name)===surnameKeyForName(b.name)))
        .map(b=>({a,b,gap:Math.abs(a.overall-b.overall)})))
        .sort((x,y)=>x.gap-y.gap||x.a.id-y.a.id||x.b.id-y.b.id);
      const pair=pairs[0];
      if(pair) {
        first.squad=first.squad.filter(player=>player.id!==pair.a.id);first.squad.push(pair.b);
        second.squad=second.squad.filter(player=>player.id!==pair.b.id);second.squad.push(pair.a);
        pair.a.joinedSeason=game.season;pair.b.joinedSeason=game.season;
        first.lineup=[];second.lineup=[];applyBestFitTactics(first);applyBestFitTactics(second);
        game.aiTransfers??=[];
        game.aiTransfers.push({season:game.season,clubId:first.id,playerId:pair.b.id,replacedId:pair.a.id,reason:'market'});
        game.aiTransfers.push({season:game.season,clubId:second.id,playerId:pair.a.id,replacedId:pair.b.id,reason:'market'});
      }
    }
    if(game.freeAgents.length&&rng()<.35) {
      const options=game.freeAgents.flatMap(player=>clubs.flatMap(club=>{
        const outgoing=club.squad.filter(item=>item.position===player.position&&!negotiating.has(item.id))
          .sort((a,b)=>a.overall-b.overall||a.id-b.id)[0];
        return outgoing&&player.age<35&&Math.abs(player.overall-outgoing.overall)<=1
          &&!club.squad.some(item=>item.id!==outgoing.id&&surnameKeyForName(item.name)===surnameKeyForName(player.name))
          ?[{player,club,outgoing}]:[];
      })).sort((a,b)=>Math.abs(a.player.overall-a.outgoing.overall)-Math.abs(b.player.overall-b.outgoing.overall)
        ||a.player.id-b.player.id);
      const deal=options[0];
      if(deal) {
        deal.club.squad=deal.club.squad.filter(player=>player.id!==deal.outgoing.id);
        deal.club.squad.push(deal.player);
        game.freeAgents=game.freeAgents.filter(player=>player.id!==deal.player.id);
        deal.outgoing.joinedSeason=game.season;game.freeAgents.push(deal.outgoing);
        deal.player.joinedSeason=game.season;
        deal.player.contract=createPlayerContract(deal.player,game.season,division);
        deal.club.lineup=[];applyBestFitTactics(deal.club);
        game.aiTransfers??=[];
        game.aiTransfers.push({season:game.season,clubId:deal.club.id,playerId:deal.player.id,
          replacedId:deal.outgoing.id,reason:'signing'});
      }
    }
  }
}
