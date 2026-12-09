import { expect, test, type Page } from '@playwright/test';
import { autoLineup, FORMATIONS } from '../game/lineup';
import { createGame, ownClub } from '../game/game';
import { SAVE_KEY } from '../game/save';
import type { GameState } from '../game/types';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const viewportCases=[
  {width:390,height:664,scrolls:false,screenshot:'lineup-390x664.png'},
  {width:375,height:667,scrolls:false,screenshot:null},
  {width:390,height:550,scrolls:true,screenshot:null},
  {width:390,height:844,scrolls:false,screenshot:'lineup-390x844.png'},
] as const;

function seededCareer():{save:string;unavailablePlayerId:number} {
  const game=createGame(5515);
  const club=ownClub(game);
  club.formation='4-4-2';
  club.lineup=autoLineup(club);
  const unavailable=club.squad.find(player=>player.position==='DEF'&&!club.lineup.includes(player.id))!;
  unavailable.injury=1;
  const forwardIds=FORMATIONS[club.formation]
    .flatMap((position,index)=>position==='FWD'?[club.lineup[index]]:[])
    .filter((id):id is number=>id!==null);
  const academyGraduate=club.squad.find(player=>player.id===forwardIds[0])!;
  const discoveredGem=club.squad.find(player=>player.id===forwardIds[1])!;
  academyGraduate.academyGraduate=true;
  discoveredGem.academyGraduate=true;
  discoveredGem.wonderkidGem=true;
  discoveredGem.wonderkidDiscovered=true;
  return {save:JSON.stringify(game),unavailablePlayerId:unavailable.id};
}

async function dragUpFrom(page:Page,x:number,y:number):Promise<void> {
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  for(let step=1;step<=6;step++) {
    await page.waitForTimeout(20);
    await cdp.send('Input.dispatchTouchEvent',{
      type:'touchMove',touchPoints:[{x,y:y-step*24,id:1}],
    });
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(150);
  await cdp.detach();
}

for(const viewport of viewportCases) {
  test(`Lineup supports phone gestures and fit at ${viewport.width}×${viewport.height}`,async({browser})=>{
    const context=await browser.newContext({
      viewport:{width:viewport.width,height:viewport.height},isMobile:true,hasTouch:true,deviceScaleFactor:1,
    });
    const page=await context.newPage();
    const fixture=seededCareer();
    await page.addInitScript(({key,save})=>{
      window.localStorage.setItem(key,save);
    },{key:SAVE_KEY,save:fixture.save});
    await page.goto('/',{waitUntil:'domcontentloaded'});
    await page.getByTestId('nav-tactics').waitFor();
    if(viewport.width===390&&viewport.height===664) {
      const homeHeader=await page.getByText('Grassroots FC',{exact:true}).boundingBox();
      expect(homeHeader).not.toBeNull();
      expect(homeHeader!.y).toBeLessThan(24);
    }
    await page.getByTestId('nav-tactics').click();
    const lineup=page.getByTestId('lineup-screen');
    await expect(lineup).toBeVisible();
    const rootInsets=await lineup.evaluate(element=>{
      const root=element.parentElement!;
      const style=getComputedStyle(root);
      return {top:style.paddingTop,bottom:style.paddingBottom};
    });
    if(viewport.width===390&&viewport.height===664) {
      expect(rootInsets).toEqual({top:'0px',bottom:'0px'});
      const lineupHeader=await page.getByText('Lineup',{exact:true}).boundingBox();
      expect(lineupHeader).not.toBeNull();
      expect(lineupHeader!.y).toBeLessThan(24);
    }
    const pitch=page.getByTestId('pitch-board');
    const pitchBox=await pitch.boundingBox();
    expect(pitchBox).not.toBeNull();
    const usableHeight=viewport.height-parseFloat(rootInsets.top)-parseFloat(rootInsets.bottom);
    const expectedPitchHeight=Math.max(360,Math.min(448,Math.round(usableHeight*.55)));
    expect(Math.round(pitchBox!.height)).toBe(expectedPitchHeight);
    const scrollBefore=await lineup.evaluate(element=>element.scrollTop);

    if(viewport.scrolls) {
      await dragUpFrom(page,pitchBox!.x+pitchBox!.width*.5,pitchBox!.y+pitchBox!.height*.8);
      await expect.poll(()=>lineup.evaluate(element=>element.scrollTop)).toBeGreaterThan(scrollBefore);
      await lineup.evaluate(element=>{element.scrollTop=0;});
      const player=page.locator('[data-testid^="pitch-player-"]').first();
      const playerBox=await player.boundingBox();
      expect(playerBox).not.toBeNull();
      await dragUpFrom(page,playerBox!.x+playerBox!.width*.5,playerBox!.y+playerBox!.height*.45);
      await expect.poll(()=>lineup.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
      await lineup.evaluate(element=>{element.scrollTop=0;});
    } else {
      await dragUpFrom(page,pitchBox!.x+pitchBox!.width*.5,pitchBox!.y+pitchBox!.height*.8);
      expect(await lineup.evaluate(element=>element.scrollTop)).toBe(0);
      const metrics=await lineup.evaluate(element=>({height:element.clientHeight,content:element.scrollHeight}));
      expect(metrics.content).toBeLessThanOrEqual(metrics.height+1);
    }

    const selected=page.locator('[data-testid^="pitch-player-"]').first();
    const selectedId=(await selected.getAttribute('data-testid'))!.replace('pitch-player-','');
    await selected.tap();
    await expect(page.getByTestId(`pitch-marker-${selectedId}`)).toHaveCSS('border-width','4px');
    await expect(page.getByText(/^🎓 /).first()).toBeVisible();
    await expect(page.getByText(/^🎓 ⭐ /).first()).toBeVisible();
    const eligibleBench=page.locator('[data-testid^="pitch-bench-"]:not([aria-disabled="true"])');
    await expect(eligibleBench.first()).toBeVisible();
    const unavailable=page.getByTestId(`pitch-bench-${fixture.unavailablePlayerId}`);
    expect(await unavailable.evaluate(element=>getComputedStyle(element).opacity)).toBe('0.5');
    const benchBoxes=await page.locator('[data-testid^="pitch-bench-"]').evaluateAll(elements=>
      elements.map(element=>{
        const rect=element.getBoundingClientRect();
        return {x:rect.x,y:rect.y,width:rect.width};
      }),
    );
    expect(benchBoxes).toHaveLength(7);
    const firstRow=benchBoxes.filter(box=>Math.abs(box.y-benchBoxes[0]!.y)<1);
    expect(firstRow).toHaveLength(4);
    expect(Math.max(...firstRow.map(box=>box.width))-Math.min(...firstRow.map(box=>box.width))).toBeLessThan(1);

    if(viewport.screenshot) {
      mkdirSync(resolve(process.cwd(),'../../generated-artifacts'),{recursive:true});
      await page.screenshot({
        path:resolve(process.cwd(),'../../generated-artifacts',viewport.screenshot),
        fullPage:false,
      });
    }
    await context.close();
  });
}
