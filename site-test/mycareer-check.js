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
  await page.locator('[data-node-btn="root"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);

  const assertNoNodeOverlap = async (contextLabel) => {
    const overlap = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.node-wrap')].map((wrap) => {
        const card = wrap.querySelector('.node-card');
        const toggle = wrap.querySelector('.node-toggle');
        const cr = card.getBoundingClientRect();
        const tr = toggle ? toggle.getBoundingClientRect() : null;
        return {
          id: wrap.dataset.id,
          card: { left: cr.left, top: cr.top, right: cr.right, bottom: cr.bottom },
          toggle: tr ? { left: tr.left, top: tr.top, right: tr.right, bottom: tr.bottom } : null,
        };
      });

      const intersects = (a, b) =>
        !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);

      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          if (intersects(cards[i].card, cards[j].card)) {
            return `${cards[i].id} card overlaps ${cards[j].id} card`;
          }
          if (cards[i].toggle && intersects(cards[i].toggle, cards[j].card)) {
            return `${cards[i].id} toggle overlaps ${cards[j].id} card`;
          }
          if (cards[j].toggle && intersects(cards[j].toggle, cards[i].card)) {
            return `${cards[j].id} toggle overlaps ${cards[i].id} card`;
          }
        }
      }
      return null;
    });
    check(overlap === null, `No overlap (${contextLabel}): ${overlap}`);
  };

  await assertNoNodeOverlap('initial overview');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440.png' });

  // Node selection updates detail panel
  await page.locator('[data-node-btn="exp-team"]').click();
  await page.waitForTimeout(120);
  const detailText = await page.locator('#detail-body').textContent();
  check(
    detailText.includes('工数と期待できる価値を定量的な観点で比較'),
    'Clicking exp-team shows its detail content.',
  );

  // Expand single node branch via toggle button
  const initialCount = await page.locator('.node-wrap').count();
  await page.locator('.node-wrap[data-id="exp-team"] .node-toggle').click();
  await page.waitForTimeout(120);
  check((await page.locator('.node-wrap').count()) > initialCount, 'Expanding exp-team shows child nodes.');
  await assertNoNodeOverlap('after single expand');

  // Expand all
  await page.locator('#btn-expand-all').click();
  await page.waitForTimeout(350);
  const fullCount = await page.locator('.node-wrap').count();
  check(fullCount >= 60, `Expand all renders full tree (got ${fullCount}).`);
  await assertNoNodeOverlap('expand all');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-expanded.png' });

  // Collapse back to overview
  await page.locator('#btn-collapse-overview').click();
  await page.waitForTimeout(350);
  check((await page.locator('.node-wrap').count()) === initialCount, 'Overview restores collapsed state.');

  // Part filters
  await page.locator('.seg-btn[data-part="2"]').click();
  await page.waitForTimeout(350);
  await assertNoNodeOverlap('part 2 filter');
  check(
    await page.locator('.node-wrap[data-id="review-1"]').isVisible(),
    'Part 2 filter automatically expands review nodes.',
  );

  await page.locator('.seg-btn[data-part="1"]').click();
  await page.waitForTimeout(350);
  await assertNoNodeOverlap('part 1 filter');

  await page.locator('.seg-btn[data-part="all"]').click();
  await page.waitForTimeout(350);

  // Search: hit, auto-expand, and empty state
  await page.locator('#search-input').fill('不登校');
  await page.waitForTimeout(200);
  check(
    (await page.locator('#search-status').textContent()).includes('件ヒット'),
    'Search displays hit count.',
  );
  check((await page.locator('.node-wrap.is-match').count()) >= 1, 'Search highlights matching nodes.');
  await assertNoNodeOverlap('search hit');

  await page.locator('#search-input').fill('存在しない検索語xyz123');
  await page.waitForTimeout(150);
  check(await page.locator('#search-empty').isVisible(), 'Empty search state toast is visible.');
  await page.locator('#search-empty-reset').click();
  await page.waitForTimeout(150);
  check((await page.locator('#search-input').inputValue()) === '', 'Reset button clears search.');

  // Zoom controls
  const zoomBefore = await page.locator('#zoom-reset').textContent();
  await page.locator('#zoom-in').click();
  await page.waitForTimeout(100);
  const zoomAfterIn = await page.locator('#zoom-reset').textContent();
  check(zoomAfterIn !== zoomBefore, 'Zoom in updates scale readout.');
  await page.locator('#fit-view').click();
  await page.waitForTimeout(350);

  // Keyboard navigation
  await page.locator('[data-node-btn="root"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  const selectedAfterRight = await page.locator('.node-wrap.is-selected').getAttribute('data-id');
  check(selectedAfterRight !== 'root', 'ArrowRight navigates from root to right branch.');

  // Reduced motion check
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#btn-expand-all').click();
  await page.waitForTimeout(100);
  await assertNoNodeOverlap('reduced motion expand all');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('#btn-collapse-overview').click();
  await page.locator('#fit-view').click();
  await page.waitForTimeout(300);

  // Responsive viewports and horizontal overflow checks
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
    await assertNoNodeOverlap(`viewport ${width}`);
    await page.screenshot({ path: `output/playwright/mycareer/mycareer-${width}.png` });
  }

  // Mobile node tap opens bottom sheet
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await page.locator('[data-node-btn="branch-core"]').click();
  await page.waitForTimeout(150);
  check(await page.locator('#detail-panel').isVisible(), 'Tapping node on mobile opens detail sheet.');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-390-detail.png' });
  await page.locator('#detail-close').click();
  await page.waitForTimeout(100);
  check(!(await page.locator('#detail-panel').isVisible()), 'Closing detail sheet hides it on mobile.');

  check(errors.length === 0, `No console/page errors: ${errors.join('; ')}`);

  return 'PASS: /mycareer/ HTTP 200, no overlaps in overview/expanded/filtered/search, responsive 320-1440px, keyboard & mobile sheet verified.';
}
