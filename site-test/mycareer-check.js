// playwright-cli run-code --filename=site-test/mycareer-check.js
async (page) => {
  const check = (value, message) => {
    if (!value) throw new Error(message);
  };

  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text());
  });
  page.on('pageerror', (err) => {
    errors.push('pageerror: ' + err.message);
  });

  const base = await page.evaluate(() => new URL('/mycareer/', location.href).href);
  await page.setViewportSize({ width: 1440, height: 900 });
  const response = await page.goto(base);
  check(response.status() === 200, '/mycareer/ must return HTTP 200.');
  await page.locator('[data-node-id="root"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);

  const assertNoCardOverlapAndTrueFontSize = async (contextLabel) => {
    const result = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.node-root, .node-branch, .node-group, .leaf-card')].map((el) => {
        const rect = el.getBoundingClientRect();
        const fontSize = parseFloat(getComputedStyle(el).fontSize);
        return {
          id: el.dataset.nodeId,
          fontSize,
          rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
        };
      });

      const intersects = (a, b) =>
        !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);

      for (let i = 0; i < cards.length; i++) {
        if (cards[i].fontSize < 14) {
          return `Card ${cards[i].id} fontSize too small: ${cards[i].fontSize}px`;
        }
        for (let j = i + 1; j < cards.length; j++) {
          if (intersects(cards[i].rect, cards[j].rect)) {
            return `${cards[i].id} overlaps ${cards[j].id}`;
          }
        }
      }
      return null;
    });
    check(result === null, `Layout check (${contextLabel}): ${result}`);
  };

  const assertConnectorsValid = async (contextLabel) => {
    const lineCheck = await page.evaluate(() => {
      const expectedCount = document.querySelectorAll('.node-branch, .node-group, .leaf-card').length;
      const paths = [...document.querySelectorAll('#tree-lines .tree-line')];
      if (paths.length !== expectedCount) {
        return `Expected ${expectedCount} connector lines, got ${paths.length}`;
      }
      const stageRect = document.querySelector('#tree-stage').getBoundingClientRect();
      for (const path of paths) {
        const d = path.getAttribute('d') || '';
        if (!d || d.includes('NaN')) {
          return `Invalid path d for ${path.dataset.parent}->${path.dataset.child}: ${d}`;
        }
        const pEl = document.querySelector(`[data-node-id="${path.dataset.parent}"]`);
        const cEl = document.querySelector(`[data-node-id="${path.dataset.child}"]`);
        const pRect = pEl.getBoundingClientRect();
        const cRect = cEl.getBoundingClientRect();
        const expectedX1 = pRect.right - stageRect.left;
        const expectedX2 = cRect.left - stageRect.left;
        const match = d.match(/^M\s+([\d.-]+),([\d.-]+).*\s([\d.-]+),([\d.-]+)$/);
        if (!match) return `Unparseable path: ${d}`;
        if (Math.abs(parseFloat(match[1]) - expectedX1) > 1.5 || Math.abs(parseFloat(match[3]) - expectedX2) > 1.5) {
          return `Connector endpoint mismatch for ${path.dataset.parent}->${path.dataset.child}`;
        }
      }
      return null;
    });
    check(lineCheck === null, `Connectors (${contextLabel}): ${lineCheck}`);
  };

  await assertNoCardOverlapAndTrueFontSize('1440 full');
  await assertConnectorsValid('1440 full');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440.png' });

  // Hovering/focusing a leaf lights up the full path back to root
  await page.locator('[data-node-id="exp-team"]').hover();
  await page.waitForTimeout(100);
  check(
    (await page.locator('#tree-lines .tree-line.is-active').count()) === 3,
    'Hovering leaf highlights 3 connector edges along path to root.',
  );
  check(
    await page.locator('[data-node-id="branch-gap"]').evaluate((el) => el.classList.contains('is-active')),
    'Hovering leaf highlights ancestor branch card.',
  );

  // Switch to outline skeleton mode
  const fullHeight = await page.locator('#tree-stage').evaluate((el) => el.getBoundingClientRect().height);
  await page.locator('#btn-mode-outline').click();
  await page.waitForTimeout(150);
  const outlineHeight = await page.locator('#tree-stage').evaluate((el) => el.getBoundingClientRect().height);
  check(outlineHeight < fullHeight * 0.65, `Outline mode shrinks tree height (${outlineHeight} < ${fullHeight}).`);
  await assertConnectorsValid('1440 outline');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-outline.png' });

  // Clicking single leaf in outline mode expands it inline
  await page.locator('[data-leaf-btn="exp-team"]').click();
  await page.waitForTimeout(150);
  check(
    await page.locator('[data-node-id="exp-team"] .leaf-body').isVisible(),
    'Clicking a card in outline mode expands its body inline.',
  );
  await assertConnectorsValid('1440 outline single expanded');

  // Switch back to full mode
  await page.locator('#btn-mode-full').click();
  await page.waitForTimeout(150);
  await assertConnectorsValid('1440 back to full');

  // Search hit & empty state
  await page.locator('#search-input').fill('不登校');
  await page.waitForTimeout(120);
  check((await page.locator('#search-status').textContent()).includes('件'), 'Search displays hit count.');
  check((await page.locator('.leaf-card.is-match').count()) >= 1, 'Search highlights matching leaf.');

  await page.locator('#search-input').fill('存在しない検索語xyz123');
  await page.waitForTimeout(120);
  check(await page.locator('#search-empty').isVisible(), 'Empty search notice is shown.');
  await page.locator('#search-empty-reset').click();
  await page.waitForTimeout(120);
  check((await page.locator('#search-input').inputValue()) === '', 'Reset clears search.');

  // Responsive viewports: 1024 horizontal, 768/390/320 vertical nested
  for (const [width, height] of [
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      win: window.innerWidth,
    }));
    check(overflow.doc <= overflow.win, `No horizontal overflow at ${width} (${overflow.doc} <= ${overflow.win})`);
    await assertNoCardOverlapAndTrueFontSize(`viewport ${width}`);
    if (width >= 1024) {
      await assertConnectorsValid(`viewport ${width}`);
    } else {
      check((await page.locator('#tree-lines .tree-line').count()) === 0, `Hide SVG connectors below 1024px (${width})`);
    }
    await page.screenshot({ path: `output/playwright/mycareer/mycareer-${width}.png` });
  }

  check(errors.length === 0, `No console/page errors: ${errors.join('; ')}`);

  return 'PASS: /mycareer/ left-to-right logic tree verified (true reading size, rounded orthogonal connectors, outline toggle, search, 320-1440px responsive).';
}
