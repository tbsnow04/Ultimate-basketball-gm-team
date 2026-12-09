import type { Player } from '@/game/types';
import { lastNameOf, surnameKeyForName } from '@/game/playerNames';

export type PlayerBadgeState=Pick<Player,'academyGraduate'|'wonderkidGem'|'wonderkidDiscovered'>;
export type PlayerNameRecord=Pick<Player,'id'|'name'>&Partial<PlayerBadgeState>;

export const WONDERKID_SCOUT_NOTE="⭐ Our scout thinks he could be something special.";
const noDuplicateNames:ReadonlySet<number>=new Set();

export function playerBadgePrefix(player:PlayerBadgeState):string {
  const badges:string[]=[];
  if(player.academyGraduate)badges.push('🎓');
  if(player.wonderkidGem&&player.wonderkidDiscovered)badges.push('⭐');
  return badges.length?`${badges.join(' ')} `:'';
}

export function duplicateSurnamePlayerIds(players:readonly PlayerNameRecord[]):Set<number> {
  const uniquePlayers=new Map<number,PlayerNameRecord>();
  players.forEach(player=>uniquePlayers.set(player.id,player));
  const idsBySurname=new Map<string,number[]>();
  uniquePlayers.forEach(player=>{
    const surname=surnameKeyForName(player.name);
    if(!surname)return;
    idsBySurname.set(surname,[...(idsBySurname.get(surname)??[]),player.id]);
  });
  return new Set([...idsBySurname.values()].filter(ids=>ids.length>1).flat());
}

function initialsAndSurname(name:string):string {
  const [first]=name.trim().split(/\s+/);
  const surname=lastNameOf(name);
  return first?`${Array.from(first)[0]!.toLocaleUpperCase('en-GB')}. ${surname}`:surname;
}

export function formatPlayerName(player:PlayerNameRecord,duplicateIds:ReadonlySet<number>=noDuplicateNames):string {
  const name=duplicateIds.has(player.id)?initialsAndSurname(player.name):player.name;
  return `${playerBadgePrefix(player)}${name}`;
}

export function formatPlayerShortName(player:PlayerNameRecord,duplicateIds:ReadonlySet<number>=noDuplicateNames):string {
  const name=duplicateIds.has(player.id)?initialsAndSurname(player.name):lastNameOf(player.name);
  return `${playerBadgePrefix(player)}${name}`;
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

export function formatPlayerNamesInText(
  text:string,players:readonly PlayerNameRecord[],duplicateIds:ReadonlySet<number>=duplicateSurnamePlayerIds(players),
):string {
  const namedPlayers=[...new Map(players.map(player=>[player.id,player])).values()]
    .filter(player=>playerBadgePrefix(player)||duplicateIds.has(player.id))
    .sort((a,b)=>b.name.length-a.name.length);
  const replacements:{token:string;value:string}[]=[];
  let output=text;
  for(const [index,player] of namedPlayers.entries()) {
    const token=`\uE000${index}\uE001`;
    const next=output.split(player.name).join(token);
    if(next!==output) {
      output=next;
      replacements.push({token,value:formatPlayerName(player,duplicateIds)});
    }
  }
  for(const replacement of replacements)output=output.split(replacement.token).join(replacement.value);
  return output;
}
