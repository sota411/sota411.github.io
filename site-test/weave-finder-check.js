// playwright-cli run-code --filename=site-test/weave-finder-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  await page.route('**/*', route => route.continue());
  const loadWorkspace = async () => {
    await page.goto(base + '#works');
    await page.reload();
    await page.locator('html[data-motion]').waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  await page.setViewportSize({width:1440,height:960});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await loadWorkspace();
  check(await page.locator('.finder .folder-link').count() === 4, 'Show four folders, including Projects, in the top directory.');
  check(await page.locator('.finder .file-link:visible').count() === 0, 'Keep the six projects inside their folder.');
  const about = page.locator('.folder-link[href="#about"]');
  const projects = page.locator('.folder-link[data-finder-open]');
  const popup = page.locator('#finder-context-menu');
  const open = popup.getByRole('menuitem', {name:'Open',exact:true});
  await about.click({button:'right'});
  check(await popup.isVisible(), 'Right-click opens the context menu.');
  check(await open.evaluate(el=>el===document.activeElement), 'Focus the Open command.');
  await page.screenshot({path:'output/playwright/finder-open-about.png'});
  await page.keyboard.press('Escape');
  check(await popup.isHidden() && await about.evaluate(el=>el===document.activeElement), 'Escape restores folder focus.');
  await page.keyboard.press('Shift+F10');
  check(await popup.isVisible(), 'Keyboard opens the same context menu.');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>location.hash==='#about');
  check(await popup.isHidden(), 'Open closes the menu before navigating to About.');
  check(await page.locator('#about').evaluate(el=>el===document.activeElement), 'Section navigation continues keyboard reading at About.');
  await loadWorkspace();
  await projects.click({button:'right'});
  await open.click();
  check(await page.locator('.finder .file-link:visible').count() === 6, 'Open Projects displays all six project files.');
  check(await page.locator('.finder-title').textContent() === 'Sota411 — Projects', 'Show the current folder name.');
  check(await page.locator('.finder-back').isEnabled(), 'A working Back control is available.');
  check(await page.locator('.finder-status').textContent() === '6 projectsSota411 › Projects', 'Update the count and path.');
  await page.locator('#finder-projects img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await page.screenshot({path:'output/playwright/finder-projects-open.png'});
  await page.locator('.finder-back').click();
  check(await projects.isVisible() && await projects.evaluate(el=>el===document.activeElement), 'Back returns to the Projects folder.');
  await projects.click();
  const file = page.locator('.file-link[href="#project-linkzip"]');
  await file.click({button:'right'});
  await open.click();
  await page.waitForFunction(()=>Math.abs(document.querySelector('#project-linkzip').getBoundingClientRect().top-100)<2);
  check(await page.locator('#project-linkzip').evaluate(el=>el===document.activeElement), 'Open a project through its context menu.');
  await loadWorkspace();
  await about.click({button:'right'});
  await page.locator('.finder-title').click();
  check(await popup.isHidden(), 'Clicking outside closes the context menu.');
  await about.focus();
  await page.keyboard.press('Shift+F10');
  await page.keyboard.press('Tab');
  check(await popup.isHidden() && await projects.evaluate(el=>el===document.activeElement), 'Tab dismisses the menu and advances from its folder.');
  for (const [width,height] of [[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await loadWorkspace();
    await projects.click();
    check(await page.locator('.finder-back').isVisible(), 'Back remains available on mobile.');
    await page.locator('#finder-projects img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    await page.screenshot({path:`output/playwright/finder-projects-${width}.png`});
    await page.locator('.finder-back').click();
    await about.focus();
    await page.keyboard.press('Shift+F10');
    check(await popup.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}),'Keep the menu within the mobile viewport.');
    await page.keyboard.press('Escape');
    check(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'No horizontal overflow.');
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await projects.click();
  check(await page.locator('.finder .file-link:visible').count() === 6, 'Folder navigation works with reduced motion.');
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  check(await page.locator('.finder-title').evaluate(el=>{const r=el.getBoundingClientRect(),toolbar=el.parentElement.getBoundingClientRect();return r.right<=toolbar.right&&r.top>=toolbar.top&&r.bottom<=toolbar.bottom;}),'Keep the folder title within the toolbar with enlarged text.');
  await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  const staticContext = await page.context().browser().newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  try {
    const staticPage=await staticContext.newPage();await staticPage.goto(base+'#works');
    await staticPage.bringToFront();
    await staticPage.evaluate(()=>document.fonts.ready);
    await staticPage.locator('.folder-link[data-finder-open]').click();
    await staticPage.waitForURL('**/#project-details');
    check(await staticPage.locator('.project:visible, .project-row:visible').count()===6,'Without JavaScript the Projects folder links to all six project details.');
  } finally {await staticContext.close();}
  return 'PASS: folders, right-click Open, keyboard focus, Back, project links, dismissal, mobile, reduced motion and no JavaScript.';
}
