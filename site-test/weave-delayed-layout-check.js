async page => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const results = [];
  for (const width of [390, 1440]) {
    const context = await page.context().browser().newContext({ viewport: { width, height: 844 } });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    try {
      const target = await context.newPage();
      await target.route('**/assets/weave/site.js*', async route => {
        await gate;
        await route.continue();
      });
      await target.goto(base, { waitUntil: 'commit' });
      await target.locator('#hero-title').waitFor();
      await target.waitForTimeout(500);
      const before = await target.locator('#works').boundingBox();
      const panelBefore = await target.locator('.workspace-panel').boundingBox();
      release();
      await target.locator('html[data-motion]').waitFor();
      const after = await target.locator('#works').boundingBox();
      const panelAfter = await target.locator('.workspace-panel').boundingBox();
      for (const [initial, loaded] of [[before, after], [panelBefore, panelAfter]]) {
        for (const key of ['x', 'y', 'width', 'height']) {
          if (Math.abs(initial[key] - loaded[key]) > 1) {
            throw new Error('Workspace moved after delayed JavaScript: ' + JSON.stringify({ width, initial, loaded }));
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
