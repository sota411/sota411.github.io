async (page) => {
  const check = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`http://127.0.0.1:8765/?check=${Date.now()}`);
  check(
    (await page.locator("#scroll-story").count()) === 1,
    "Scroll story is missing",
  );
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("motion-ready"),
  );
  const visitFrame = async (frame) => {
    await page.evaluate((index) => {
      const story = document.querySelector("#scroll-story");
      const stage = document.querySelector(".story-stage");
      const start = story.getBoundingClientRect().top + window.scrollY;
      const distance = story.offsetHeight - stage.offsetHeight;
      window.scrollTo(0, start + (distance * (index + 0.25)) / 9);
    }, frame);
    await page.waitForFunction(
      (index) =>
        document.querySelector("#scroll-story").dataset.frame === String(index),
      frame,
    );
    const state = await page.evaluate(() => ({
      frame: document.querySelector("#scroll-story").dataset.frame,
      active: document.querySelector('.frame-picker [aria-current="step"]')
        ?.dataset.frame,
      top: document.querySelector(".story-stage").getBoundingClientRect().top,
      transform: getComputedStyle(document.querySelector(".story-image"))
        .transform,
    }));
    check(state.active === String(frame), "Frame navigation is out of sync");
    check(Math.abs(state.top) < 2, "Story stage does not stay pinned");
    return state.transform;
  };
  const transforms = [];
  for (let frame = 0; frame < 9; frame++)
    transforms.push(await visitFrame(frame));
  check(
    new Set(transforms).size === 9,
    "The nine cuts must show different image regions",
  );
  check(
    (await visitFrame(1)) === transforms[1],
    "Reverse scrolling does not restore the same cut",
  );
  await page.locator(".frame-picker button").nth(6).click();
  await page.waitForFunction(
    () => document.querySelector("#scroll-story").dataset.frame === "6",
  );
  await page.screenshot({ path: "output/sig-portfolio/desktop-frame-7.png" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(
    () => document.querySelector("#scroll-story").dataset.frame === "0",
  );
  await page.screenshot({ path: "output/sig-portfolio/desktop.png" });
  await page.mouse.wheel(0, 600);
  await page.waitForFunction(() => Number(document.querySelector('#scroll-story').dataset.frame) > 0);
  await page.keyboard.press('Home');
  await page.locator(".story-skip").click();
  await page.waitForFunction(() => location.hash === "#works");
  check(
    await page
      .locator("#works")
      .evaluate((el) => el.getBoundingClientRect().top < innerHeight),
    "Skip link does not reach projects",
  );
  await page.screenshot({ path: "output/sig-portfolio/works.png" });
  for (const [width, height] of [[1280, 720], [844, 390], [320, 568]]) {
    await page.setViewportSize({width, height});
    await visitFrame(3);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    check(await page.locator('.story-bottom').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), `Frame picker is clipped at ${width}x${height}`);
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await visitFrame(4);
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Horizontal overflow at ${width}px`,
    );
    if (width === 390)
      await page.screenshot({ path: "output/sig-portfolio/mobile.png" });
  }
  await page.locator("#motion-toggle").click();
  check(
    (await page.locator("#motion-toggle").getAttribute("aria-pressed")) ===
      "true",
    "Motion toggle state is missing",
  );
  check(
    await page
      .locator(".story-stage")
      .evaluate((el) => getComputedStyle(el).position !== "sticky"),
    "Reduced mode must release the pinned stage",
  );
  await page.locator("#motion-toggle").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("motion-reduced"),
  );
  check(
    await page
      .locator(".story-image")
      .evaluate((el) => getComputedStyle(el).transform === "none"),
    "Reduced mode must show the full poster",
  );
  await page.screenshot({ path: "output/sig-portfolio/reduced-motion.png" });
  check(
    (await page.locator("#works .work-card").count()) === 4,
    "Existing projects are missing",
  );
  check(
    (await page.locator("#articles .article-card").count()) === 10,
    "Existing articles are missing",
  );
  const noJs = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: {width: 390, height: 844} });
  try {
    const staticPage = await noJs.newPage();
    await staticPage.goto('http://127.0.0.1:8765/');
    check(await staticPage.locator('.story-image').isVisible(), 'No-JS poster is hidden');
    check(await staticPage.locator('#works .work-card').count() === 4, 'No-JS works are missing');
    check(await staticPage.locator('.story-stage').evaluate(el => getComputedStyle(el).position !== 'sticky'), 'No-JS page is trapped in a long intro');
    await staticPage.locator('.story-skip').click();
    check(await staticPage.locator('#works').evaluate(el => el.getBoundingClientRect().top < innerHeight), 'No-JS skip link is broken');
  } finally {
    await noJs.close();
  }
  check(errors.length === 0, `Browser errors: ${errors.join(", ")}`);
  return "SCROLL_BROWSER_OK: 9 frames, reverse, wheel, keyboard, frame buttons, skip, mobile, reduced motion, no-JS, content, no HTTP errors";
}
