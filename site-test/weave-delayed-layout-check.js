async page => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const results = [];
  for (const width of [390, 1440]) {
    const context = await page.context().browser().newContext({ viewport: { width, height: 844 } });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    try {
      const target = await context.newPage();
      let stylesRequested = false;
      await target.route('**/assets/weave/site.css*', async route => {
        stylesRequested = true;
        await gate;
        await route.continue();
      });
      await target.goto(base, { waitUntil: 'commit' });
      await target.locator('#hero-title').waitFor();
      await target.waitForTimeout(500);
      if (!stylesRequested) throw new Error('Full styles must load separately from the initial HTML.');
      if (await target.locator('html[data-motion]').count()) throw new Error('Motion must wait for the full stylesheet.');
      const heroBefore = await target.locator('#hero-title').boundingBox();
      const before = await target.locator('#works').boundingBox();
      const panelBefore = await target.locator('.workspace-panel').boundingBox();
      release();
      await target.locator('html[data-motion]').waitFor();
      const after = await target.locator('#works').boundingBox();
      const panelAfter = await target.locator('.workspace-panel').boundingBox();
      const heroAfter = await target.locator('#hero-title').boundingBox();
      for (const [initial, loaded] of [[before, after], [panelBefore, panelAfter], [heroBefore, heroAfter]]) {
        for (const key of ['x', 'y', 'width', 'height']) {
          if (Math.abs(initial[key] - loaded[key]) > 1) {
            throw new Error('Initial layout moved after delayed styles and JavaScript: ' + JSON.stringify({ width, initial, loaded }));
          }
        }
      }
      results.push({ width, before, after, panelBefore, panelAfter });
    } finally {
      release();
      await context.close();
    }
  }
  return results;
}
