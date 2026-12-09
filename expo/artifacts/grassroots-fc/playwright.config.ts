import { defineConfig } from '@playwright/test';

const baseURL=process.env.LINEUP_E2E_URL??
  (process.env.REPLIT_EXPO_DEV_DOMAIN?`https://${process.env.REPLIT_EXPO_DEV_DOMAIN}`:'http://127.0.0.1:19045');

export default defineConfig({
  testDir:'./e2e',
  testMatch:'**/*.spec.ts',
  outputDir:'../../generated-artifacts/playwright-results',
  fullyParallel:false,
  reporter:'list',
  timeout:30_000,
  expect:{timeout:5_000},
  use:{
    baseURL,
    browserName:'chromium',
    viewport:{width:390,height:844},
    isMobile:true,
    hasTouch:true,
    launchOptions:{
      executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH??'/repl/tools/bin/chromium',
      args:['--no-sandbox','--disable-dev-shm-usage'],
    },
  },
});
