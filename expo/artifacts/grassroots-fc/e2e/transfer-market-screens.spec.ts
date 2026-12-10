import { expect, test } from '@playwright/test';
import { createGame, ownClub } from '../game/game';
import { SAVE_KEY } from '../game/save';

function marketCareer():string {
  const game=createGame(71_903);
  game.cash=86_400;
  for(const item of game.market.filter(item=>item.player.position==='FWD')) {
    item.player.potentialRange={
      min:Math.max(1,Math.floor(item.player.potential)-3),
      max:Math.min(99,Math.floor(item.player.potential)+3),
    };
  }
  const own=ownClub(game),buyer=game.clubs.find(club=>club.id!==own.id)!;
  game.incomingBids.push({
    id:game.nextId++,playerId:own.squad.find(player=>!player.onLoan)!.id,clubId:buyer.id,
    amount:120_000,season:game.season,window:'summer',submittedRound:0,status:'waiting',
  });
  const target=game.market.find(item=>item.clubId)!;
  game.transferBids.push({
    id:game.nextId++,playerId:target.player.id,clubId:target.clubId!,amount:125_000,
    season:game.season,window:'summer',submittedRound:0,attempt:1,status:'countered',counterAmount:150_000,
  });
  return JSON.stringify(game);
}

test('transfer market, offer details, and offers render at 390x664',async({browser},testInfo)=>{
  test.setTimeout(90_000);
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  await page.addInitScript(({key,save})=>window.localStorage.setItem(key,save),{
    key:SAVE_KEY,save:marketCareer(),
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.getByTestId('nav-transfers').waitFor();
  await page.getByTestId('nav-transfers').click();
  await expect(page.getByTestId('transfers-title')).toBeVisible();
  await page.getByTestId('market-position-filter').click();
  await page.getByTestId('market-fee-filter').click();
  await page.screenshot({path:testInfo.outputPath('market-390x664.png')});

  const marketRow=page.locator('[data-testid^="market-player-"]').first();
  await marketRow.click();
  await expect(page.getByTestId('market-submit-offer')).toBeVisible();
  await expect(page.getByTestId('market-submit-offer')).toBeEnabled();
  await page.screenshot({path:testInfo.outputPath('player-offer-390x664.png')});
  await page.getByTestId('player-screen-back').click();

  await page.getByTestId('transfers-tab-offers').click();
  await expect(page.getByTestId('transfers-tab-offers')).toContainText('Offers (2)');
  await expect(page.getByText('BIDS FOR YOUR PLAYERS')).toBeVisible();
  await expect(page.getByTestId(/^incoming-accept-/).first()).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('offers-390x664.png')});
  await context.close();
});
