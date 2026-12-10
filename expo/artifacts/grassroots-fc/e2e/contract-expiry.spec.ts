import { expect, test, type Browser } from '@playwright/test';
import { createGame, ownClub, playRound } from '../game/game';
import { SAVE_KEY } from '../game/save';

function expiringCareer(round:number):{save:string;playerIds:number[];names:string[]} {
  const game=createGame(72_100+round),club=ownClub(game),expiring=club.squad.slice(0,2);
  for(let index=0;index<round;index++)playRound(game);
  for(const player of club.squad)player.contract.endSeason=game.season+2;
  for(const player of expiring)player.contract.endSeason=game.season;
  game.round=round;
  return {save:JSON.stringify(game),playerIds:expiring.map(player=>player.id),names:expiring.map(player=>player.name)};
}

async function openCareer(browser:Browser,round:number) {
  const career=expiringCareer(round);
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  await page.addInitScript(({key,save}:{key:string;save:string})=>window.localStorage.setItem(key,save),{
    key:SAVE_KEY,save:career.save,
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.getByTestId('nav-club').waitFor();
  return {context,page,career};
}

test('contract expiry alert opens Ending filter and names imminent departures',async({browser},testInfo)=>{
  test.setTimeout(90_000);
  const {context,page,career}=await openCareer(browser,7);
  const expiryLink=page.getByTestId('club-contract-expiry-link');
  await expect(expiryLink).toHaveText('2 contracts end this season');
  await expiryLink.click();
  await expect(page.getByTestId('transfers-title')).toBeVisible();
  await expect(page.locator('[data-testid^="compact-hub-player-"]')).toHaveCount(2);
  for(const playerId of career.playerIds)await expect(page.getByTestId(`compact-hub-player-${playerId}`)).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('club-contract-expiry-redirect-390x664.png')});
  await context.close();

  const late=await openCareer(browser,11);
  const notice=late.page.getByTestId('club-leaving-contract-notice');
  await expect(notice).toBeVisible();
  for(const name of late.career.names)await expect(notice).toContainText(name);
  await late.page.screenshot({path:testInfo.outputPath('club-contract-leaving-notice-390x664.png')});
  await late.context.close();
});
