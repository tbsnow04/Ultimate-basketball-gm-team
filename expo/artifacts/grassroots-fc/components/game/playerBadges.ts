import type { Player } from '@/game/types';

export type PlayerBadgeState=Pick<Player,'academyGraduate'|'wonderkidGem'|'wonderkidDiscovered'>;

export const WONDERKID_SCOUT_NOTE="⭐ Our scout thinks he could be something special.";

export function playerBadgePrefix(player:PlayerBadgeState):string {
  const badges:string[]=[];
  if(player.academyGraduate)badges.push('🎓');
  if(player.wonderkidGem&&player.wonderkidDiscovered)badges.push('⭐');
  return badges.length?`${badges.join(' ')} `:'';
}

export function formatPlayerName(player:Player & {name:string}):string {
  return `${playerBadgePrefix(player)}${player.name}`;
}

export function playerBadgeExplanations(player:PlayerBadgeState):string[] {
  const explanations:string[]=[];
  if(player.academyGraduate)explanations.push('Academy graduate — promoted from your Youth Academy.');
  if(player.wonderkidGem&&player.wonderkidDiscovered) {
    explanations.push('Wonderkid — identified by a paid scout as having exceptional potential.');
  }
  return explanations;
}

export function wonderkidScoutNote(player:PlayerBadgeState):string|null {
  return player.wonderkidGem&&player.wonderkidDiscovered?WONDERKID_SCOUT_NOTE:null;
}

export function formatPlayerNamesInText(text:string,players:Player[]):string {
  const namedPlayers=players
    .filter(player=>playerBadgePrefix(player))
    .sort((a,b)=>b.name.length-a.name.length);
  const replacements:{token:string;value:string}[]=[];
  let output=text;
  for(const [index,player] of namedPlayers.entries()) {
    const token=`\uE000${index}\uE001`;
    const next=output.split(player.name).join(token);
    if(next!==output) {
      output=next;
      replacements.push({token,value:`${playerBadgePrefix(player)}${player.name}`});
    }
  }
  for(const replacement of replacements)output=output.split(replacement.token).join(replacement.value);
  return output;
}
