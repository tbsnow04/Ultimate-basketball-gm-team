import type { GameState, Player, Random } from './types';
import { choose, integer } from './random';
import { playerValue } from './players';
import { applyBestFitTactics } from './tactics';
import { recordYoungSigning } from './objectives';
import { MAX_SQUAD_SIZE, MIN_SQUAD_SIZE } from './constants';
import { createPlayerContract } from './contracts';
import { cancelTransferBidsForPlayer, rebuildTransferMarket, transferWindow } from './transferMarket';
export { MAX_SQUAD_SIZE } from './constants';
export function canSell(game:GameState,player:Player):boolean {
  const club=game.clubs.find(c=>c.id===game.ownClubId)!;
  return Boolean(transferWindow(game))&&!player.onLoan&&club.squad.length>MIN_SQUAD_SIZE;
}
export function refreshMarket(game:GameState,_rng:Random):void {
  rebuildTransferMarket(game);
}
export function buyPlayer(game:GameState,id:number):void {
  const item=game.market.find(p=>p.player.id===id),club=game.clubs.find(c=>c.id===game.ownClubId)!;
  if(!item) throw new Error('This player is no longer available.');
  if(club.squad.length>=MAX_SQUAD_SIZE) throw new Error(`The squad is full (${MAX_SQUAD_SIZE} players).`);
  if(game.cash<0) throw new Error('The board has frozen player purchases while the club is in debt.');
  if(item.clubId)throw new Error('Players at other clubs require an accepted offer and personal terms.');
  if(item.price!==0)throw new Error('This free agent is no longer available.');
  item.player.joinedSeason=game.season;
  item.player.contract=createPlayerContract(item.player,game.season,game.division);
  club.squad.push(item.player);game.freeAgents=game.freeAgents.filter(player=>player.id!==id);
  club.lineup=[];
  game.shortlist=game.shortlist.filter(playerId=>playerId!==id);
  recordYoungSigning(game,item.player.age);
  game.ledger.push({season:game.season,round:game.round+1,description:`Signed free agent ${item.player.name}`,amount:0});
  refreshMarket(game,()=>0);
}
export function transferPlayerToAi(game:GameState,playerId:number,cause:'quick'|'board'): {buyerName:string;amount:number;playerName:string} {
  const own=game.clubs.find(c=>c.id===game.ownClubId)!;
  const player=own.squad.find(p=>p.id===playerId);
  if(!player)throw new Error('This player is no longer at your club.');
  if(player.onLoan)throw new Error('A loaned player cannot be sold until they return.');
  if(cause==='quick'&&!canSell(game,player))throw new Error(`Selling is available only in a transfer window and cannot take the squad below ${MIN_SQUAD_SIZE}.`);
  const buyer=game.clubs.filter(c=>c.id!==own.id&&c.division===own.division)
    .sort((a,b)=>a.squad.reduce((s,p)=>s+p.overall,0)-b.squad.reduce((s,p)=>s+p.overall,0)||a.id.localeCompare(b.id))[0]
    ??game.clubs.find(c=>c.id!==own.id)!;
  const replaced=buyer.squad.filter(p=>p.position===player.position).sort((a,b)=>a.overall-b.overall)[0];
  if(!replaced)throw new Error(`${buyer.name} has no replaceable player in this position.`);
  const amount=Math.round(playerValue(player)*.6),playerName=player.name;
   buyer.squad=buyer.squad.filter(p=>p.id!==replaced.id);player.joinedSeason=game.season;buyer.squad.push(player);buyer.lineup=[];
  applyBestFitTactics(buyer);
  own.squad=own.squad.filter(p=>p.id!==player.id);own.lineup=own.lineup.map(slot=>slot===playerId?null:slot);
   cancelTransferBidsForPlayer(game,player.id);
   game.preContracts=game.preContracts.filter(item=>item.playerId!==player.id);
  game.freeAgents.push(replaced);
  game.cash+=amount;
  game.ledger.push({season:game.season,round:game.round+1,description:`${cause==='board'?'Board forced sale':'Quick sale'}: ${player.name} to ${buyer.name} (60% value)`,amount});
  refreshMarket(game,()=>0);
  return {buyerName:buyer.name,amount,playerName};
}
export function quickSellPlayer(game:GameState,id:number):{buyerName:string;amount:number} {
  const club=game.clubs.find(c=>c.id===game.ownClubId)!;
  if(club.squad.length<=MIN_SQUAD_SIZE)throw new Error(`Keep at least ${MIN_SQUAD_SIZE} first-team players.`);
  const result=transferPlayerToAi(game,id,'quick');
  return {buyerName:result.buyerName,amount:result.amount};
}
export function listPlayer(game:GameState,id:number,rng:Random):void {
  const player=game.clubs.find(c=>c.id===game.ownClubId)!.squad.find(p=>p.id===id);
  if(!player||!canSell(game,player)) throw new Error('Keep enough players to cover every formation.');
  if(game.listings.some(l=>l.playerId===id)) throw new Error('Player already listed.');
  game.listings.push({playerId:id,offers:[],maxOffers:integer(rng,2,5),askingPrice:playerValue(player)});
}
export function changeAskingPrice(game:GameState,id:number,price:number):void {
  const listing=game.listings.find(item=>item.playerId===id);
  if(!listing)throw new Error('This player is not listed.');
  if(!Number.isFinite(price)||price<500)throw new Error('Asking price must be at least £500.');
  listing.askingPrice=Math.round(price/500)*500;
}
export function toggleShortlist(game:GameState,id:number):void {
  if(!game.market.some(item=>item.player.id===id))throw new Error('This player is no longer available.');
  game.shortlist.includes(id)
    ?game.shortlist=game.shortlist.filter(playerId=>playerId!==id)
    :game.shortlist.push(id);
}
export function withdrawListing(game:GameState,id:number):void {
  game.listings=game.listings.filter(l=>l.playerId!==id);
}
export function tickOffers(game:GameState,rng:Random):void {
  if(!transferWindow(game))return;
  const squad=game.clubs.find(c=>c.id===game.ownClubId)!.squad;
  game.listings.forEach(listing=>{
    if(listing.offers.length>=listing.maxOffers||rng()>=.55) return;
    const p=squad.find(p=>p.id===listing.playerId);
    const buyers=game.clubs.filter(c=>c.id!==game.ownClubId&&!listing.offers.some(o=>o.clubId===c.id));
    if(p&&buyers.length) listing.offers.push({id:game.nextId++,clubId:choose(rng,buyers).id,
      amount:Math.round((listing.askingPrice??playerValue(p))*(.45+rng()*.55)/500)*500});
    listing.offers.sort((a,b)=>b.amount-a.amount);
  });
}
export function acceptOffer(game:GameState,playerId:number,offerId:number):void {
  const own=game.clubs.find(c=>c.id===game.ownClubId)!, listing=game.listings.find(l=>l.playerId===playerId);
  const player=own.squad.find(p=>p.id===playerId),offer=listing?.offers.find(o=>o.id===offerId);
  if(!player||!offer||!canSell(game,player)) throw new Error('This sale is no longer valid.');
  const buyer=game.clubs.find(c=>c.id===offer.clubId)!;
  // A buyer keeps an 18-player squad: the purchased player replaces its weakest
  // player in the same position. Club identity and all other players persist.
  const replaced=buyer.squad.filter(p=>p.position===player.position).sort((a,b)=>a.overall-b.overall)[0]!;
  buyer.squad=buyer.squad.filter(p=>p.id!==replaced.id);
   player.joinedSeason=game.season;buyer.squad.push(player); buyer.lineup=[];
  applyBestFitTactics(buyer);
   game.freeAgents.push(replaced);
  own.squad=own.squad.filter(p=>p.id!==playerId); own.lineup=own.lineup.map(id=>id===playerId?null:id);
   cancelTransferBidsForPlayer(game,player.id);
   game.preContracts=game.preContracts.filter(item=>item.playerId!==playerId);
  game.cash+=offer.amount; withdrawListing(game,playerId);
   game.ledger.push({season:game.season,round:game.round+1,description:`Sold ${player.name} to ${buyer.name}`,amount:offer.amount});
   refreshMarket(game,()=>0);
}
