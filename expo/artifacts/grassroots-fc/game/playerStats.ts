import type { Club, GameState, MatchResult, PlayerSeasonStats } from './types';

export function recordPlayerSeasonStats(game:GameState,club:Club,result:MatchResult):void {
  const homeStats=result.homePlayers,awayStats=result.awayPlayers;
  const allStats=[...homeStats,...awayStats];
  const playerOfMatch=[...allStats].sort((a,b)=>b.rating-a.rating||a.playerId-b.playerId)[0];
  for(const item of allStats)item.playerOfMatch=item.playerId===playerOfMatch?.playerId;
  const stats=club.id===result.homeId?homeStats:awayStats;
  const conceded=club.id===result.homeId?result.awayGoals:result.homeGoals;
  for(const stat of stats) {
    const player=club.squad.find(item=>item.id===stat.playerId);
    if(!player)continue;
    let line=player.seasonStats.find(item=>item.season===game.season&&item.clubId===club.id);
    if(!line) {
      line={
        season:game.season,clubId:club.id,clubName:club.name,appearances:0,goals:0,assists:0,
        averageRating:0,ratingTotal:0,yellowCards:0,redCards:0,playerOfMatch:0,cleanSheets:0,
      };
      player.seasonStats.push(line);
    }
    line.appearances++;
    line.goals+=stat.goals;line.assists+=stat.assists;
    line.ratingTotal+=stat.rating;
    line.averageRating=Math.round(line.ratingTotal/line.appearances*10)/10;
    line.yellowCards+=result.events.filter(event=>
      event.clubId===club.id&&event.playerId===player.id&&event.type==='yellow',
    ).length;
    line.redCards+=result.events.filter(event=>
      event.clubId===club.id&&event.playerId===player.id&&event.type==='red',
    ).length;
    line.playerOfMatch+=Number(stat.playerOfMatch===true);
    if(conceded===0&&(player.position==='GK'||player.position==='DEF'))line.cleanSheets++;
  }
}

export function summarizePlayerStats(lines:readonly PlayerSeasonStats[]):PlayerSeasonStats {
  const total:PlayerSeasonStats={
    season:0,clubId:'',clubName:'',appearances:0,goals:0,assists:0,averageRating:0,ratingTotal:0,
    yellowCards:0,redCards:0,playerOfMatch:0,cleanSheets:0,
  };
  for(const line of lines) {
    total.appearances+=line.appearances;total.goals+=line.goals;total.assists+=line.assists;
    total.ratingTotal+=line.ratingTotal;total.yellowCards+=line.yellowCards;total.redCards+=line.redCards;
    total.playerOfMatch+=line.playerOfMatch;total.cleanSheets+=line.cleanSheets;
  }
  total.averageRating=total.appearances?Math.round(total.ratingTotal/total.appearances*10)/10:0;
  return total;
}
