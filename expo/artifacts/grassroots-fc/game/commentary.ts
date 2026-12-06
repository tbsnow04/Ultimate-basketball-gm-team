import type { ChanceType, MatchEvent, Player } from './types';

type BuildUpContext={attacker:string;assister?:string;position:string};
type BuildUpTemplate=(context:BuildUpContext)=>string;
type ChanceBuildUpTemplates={first:readonly BuildUpTemplate[];second:readonly BuildUpTemplate[]};

const option=(withAssister:BuildUpTemplate,withoutAssister:BuildUpTemplate):BuildUpTemplate=>
  context=>context.assister?withAssister(context):withoutAssister(context);

export const CHANCE_BUILD_UP_TEMPLATES:Record<ChanceType,ChanceBuildUpTemplates>={
  open_play:{
    first:[
      option(c=>`${c.assister} carries forward as ${c.attacker} (${c.position}) slips into space.`,c=>`${c.attacker} (${c.position}) finds a pocket as the move advances.`),
      option(c=>`${c.assister} looks up while ${c.attacker} (${c.position}) moves between the lines.`,c=>`${c.attacker} (${c.position}) turns toward goal as space opens ahead.`),
      option(c=>`${c.assister} keeps the move alive; ${c.attacker} (${c.position}) checks into a gap.`,c=>`${c.attacker} (${c.position}) arrives in a pocket just outside the area.`),
    ],
    second:[
      c=>`The ball reaches ${c.attacker}, who shapes to play it forward.`,
      c=>`${c.attacker} takes a touch and moves toward the shooting lane.`,
      c=>`${c.attacker} opens up as the defence closes around the area.`,
    ],
  },
  through_ball:{
    first:[
      option(c=>`${c.assister} spots ${c.attacker} (${c.position}) running beyond the back line.`,c=>`A pass is threaded into space for ${c.attacker} (${c.position}).`),
      option(c=>`${c.assister} waits for the run, then looks through for ${c.attacker} (${c.position}).`,c=>`${c.attacker} (${c.position}) darts into the channel as the pass arrives.`),
      option(c=>`${c.assister} slips a forward pass toward ${c.attacker} (${c.position}) on the move.`,c=>`The defence turns as ${c.attacker} (${c.position}) accelerates into space.`),
    ],
    second:[
      c=>`${c.attacker} reaches the ball with room to take the next touch.`,
      c=>`The pass splits the line and ${c.attacker} moves onto it.`,
      c=>`${c.attacker} gathers the ball just inside the attacking third.`,
    ],
  },
  cross:{
    first:[
      option(c=>`${c.assister} reaches the byline as ${c.attacker} (${c.position}) heads toward the near post.`,c=>`${c.attacker} (${c.position}) moves into the box as a cross is shaped from wide.`),
      option(c=>`${c.assister} looks up from the flank; ${c.attacker} (${c.position}) makes a run across the area.`,c=>`${c.attacker} (${c.position}) finds a gap between the defenders as the ball comes wide.`),
      option(c=>`${c.assister} creates room to deliver while ${c.attacker} (${c.position}) attacks the far-post space.`,c=>`${c.attacker} (${c.position}) adjusts position in the box for a delivery from the wing.`),
    ],
    second:[
      c=>`${c.assister?`${c.assister} sends the ball across`:'The ball is sent across'} as ${c.attacker} attacks the delivery.`,
      c=>`The delivery travels into the area and ${c.attacker} moves to meet it.`,
      c=>`${c.attacker} tracks the cross as it drops into the box.`,
    ],
  },
  set_piece:{
    first:[
      option(c=>`${c.assister} stands over the restart while ${c.attacker} (${c.position}) finds a mark.`,c=>`${c.attacker} (${c.position}) takes a position as the set piece is prepared.`),
      option(c=>`${c.assister} measures the delivery; ${c.attacker} (${c.position}) starts a run in the area.`,c=>`${c.attacker} (${c.position}) moves toward the likely delivery point.`),
      option(c=>`${c.assister} signals before the restart as ${c.attacker} (${c.position}) gets free of a marker.`,c=>`${c.attacker} (${c.position}) looks for space among the defenders.`),
    ],
    second:[
      c=>`${c.assister?`${c.assister} sends the ball toward`:'The delivery is sent toward'} ${c.attacker}'s run.`,
      c=>`The ball curls into the area as ${c.attacker} moves to meet it.`,
      c=>`${c.attacker} tracks the delivery and prepares to challenge for it.`,
    ],
  },
  counter_attack:{
    first:[
      option(c=>`${c.assister} turns possession into a break with ${c.attacker} (${c.position}) sprinting ahead.`,c=>`${c.attacker} (${c.position}) breaks into open space as the counter starts.`),
      option(c=>`${c.assister} drives forward and releases ${c.attacker} (${c.position}) into the channel.`,c=>`${c.attacker} (${c.position}) carries the counter toward the final third.`),
      option(c=>`${c.assister} looks for an outlet as ${c.attacker} (${c.position}) races beyond the defence.`,c=>`${c.attacker} (${c.position}) accelerates into space before the defence resets.`),
    ],
    second:[
      c=>`${c.attacker} reaches the attacking area with the defence retreating.`,
      c=>`The move gathers pace as ${c.attacker} carries the ball forward.`,
      c=>`${c.attacker} approaches the box with runners arriving in support.`,
    ],
  },
  pressing_turnover:{
    first:[
      option(c=>`${c.assister} presses the next pass while ${c.attacker} (${c.position}) closes the space.`,c=>`${c.attacker} (${c.position}) steps in as the opposition tries to play out.`),
      option(c=>`${c.assister} forces the ball loose and ${c.attacker} (${c.position}) moves to collect it.`,c=>`${c.attacker} (${c.position}) closes down the ball high up the pitch.`),
      option(c=>`${c.assister} reads the pass as ${c.attacker} (${c.position}) joins the press.`,c=>`${c.attacker} (${c.position}) presses the receiver near the final third.`),
    ],
    second:[
      c=>`${c.attacker} moves into the space left by the turnover.`,
      c=>`The ball is worked forward and ${c.attacker} approaches the area.`,
      c=>`${c.attacker} carries the move toward goal before the defence can reset.`,
    ],
  },
};

function variantFor(event:MatchEvent,eventIndex:number):number {
  const chance=event.chance!;
  const key=`${event.minute}|${event.clubId}|${chance.type}|${chance.attackerId}|${chance.assisterId??event.assistId??0}|${eventIndex}`;
  let hash=2166136261;
  for(let index=0;index<key.length;index++)hash=Math.imul(hash^key.charCodeAt(index),16777619);
  return (hash>>>0)%3;
}

export function chanceBuildUpLines(
  event:MatchEvent,
  homeClubId:string,
  homePlayers:Player[],
  awayPlayers:Player[],
  eventIndex:number,
):string[] {
  const chance=event.chance;
  if(!chance)return [];
  const roster=event.clubId===homeClubId?homePlayers:awayPlayers;
  const attacker=roster.find(player=>player.id===chance.attackerId);
  const assisterId=chance.assisterId??event.assistId;
  const assister=assisterId===undefined?undefined:roster.find(player=>player.id===assisterId);
  const context:BuildUpContext={
    attacker:attacker?.name??'The attacker',
    assister:assister?.name,
    position:(attacker?.subPosition||attacker?.position||'forward').toLowerCase(),
  };
  const templates=CHANCE_BUILD_UP_TEMPLATES[chance.type];
  const variant=variantFor(event,eventIndex);
  return [templates.first[variant]!(context),templates.second[variant]!(context)];
}
