// Kingdom Riot browser check: plays a battle in a real browser and saves screenshots.
// Needs Playwright (not a project dependency). Start the server first, then:
//   node tools/lane-e2e.js http://localhost:3000 [out-folder]
// Plays the "overtime" test scene (6 seconds, then a minute of overtime) by answering
// and sending units, and checks that the end screen and the review show up.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:3000';
const out = process.argv[3] || '.';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '/lane/?scene=overtime');
  let deployed = 0, answered = 0, shots = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const st = await page.evaluate(() => window.__LANES__.state);
    if (st.phase === 'over') break;
    if (st.pane === 'q' && st.qid) {
      const btns = await page.$$('#qa button:not([disabled])');
      if (btns.length) { await btns[Math.floor(Math.random() * btns.length)].click(); answered++; }
    } else if (st.pane === 'd' && st.window) {
      await page.click(Math.random() < 0.5 ? '.lane[data-lane=top]' : '.lane[data-lane=bottom]').catch(() => {});
      deployed++;
      if (shots++ === 0) { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/lane-deploy.png` }); }
    }
    await page.waitForTimeout(400);
  }
  await page.waitForSelector('#end:not([hidden])', { timeout: 10000 });
  await page.screenshot({ path: `${out}/lane-end.png` });
  const st = await page.evaluate(() => window.__LANES__.state);
  console.log(JSON.stringify({ result: st.result && st.result.result, answered, deployed, fps: st.fps, errors }));
  await browser.close();
  if (errors.length || !st.result) process.exit(1);
})();
