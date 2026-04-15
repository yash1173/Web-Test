const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto('https://example.com');

  await page.screenshot({ path: 'test.png' });

  console.log("Screenshot taken!");

  await browser.close();
})();