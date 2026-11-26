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
  await page.evaluate(() => window.localStorage.removeItem('mycareer-tree-v1'));
  await page.reload();
  await page.locator('[data-node-id="root"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);

  const assertNoCardOverlapAndTrueFontSize = async (contextLabel) => {
    const result = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.tree-node')]
        .filter((el) => el.offsetParent !== null)
        .map((el) => {
          const rect = el.getBoundingClientRect();
          const labelEl = el.querySelector('.node-label') || el;
          const fontSize = parseFloat(getComputedStyle(labelEl).fontSize);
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

  const assertUniformRects = async (contextLabel, selector, { matchWidth = true, matchHeight = false } = {}) => {
    const result = await page.evaluate(
      ({ sel, checkW, checkH }) => {
        const els = [...document.querySelectorAll(sel)].filter((el) => el.offsetParent !== null);
        if (els.length < 2) return `Not enough visible elements for ${sel}: ${els.length}`;
        const first = els[0].getBoundingClientRect();
        for (const el of els.slice(1)) {
          const r = el.getBoundingClientRect();
          if (checkW && Math.abs(r.width - first.width) > 0.5) {
            return `Width mismatch on ${el.dataset.nodeId}: ${r.width.toFixed(1)} vs ${first.width.toFixed(1)}`;
          }
          if (checkH && Math.abs(r.height - first.height) > 0.5) {
            return `Height mismatch on ${el.dataset.nodeId}: ${r.height.toFixed(1)} vs ${first.height.toFixed(1)}`;
          }
        }
        return null;
      },
      { sel: selector, checkW: matchWidth, checkH: matchHeight },
    );
    check(result === null, `Uniform size (${contextLabel}): ${result}`);
  };

  const assertConnectorsValid = async (contextLabel, expectedExactCount = null) => {
    const lineCheck = await page.evaluate((exact) => {
      const expectedCount = document.querySelectorAll(
        '.tree-row.has-visible-children > .tree-children > .tree-row > .tree-node',
      ).length;
      const paths = [...document.querySelectorAll('#tree-lines .tree-line')];
      if (exact !== null && paths.length !== exact) {
        return `Expected exact ${exact} connector lines, got ${paths.length}`;
      }
      if (paths.length !== expectedCount) {
        return `Expected ${expectedCount} connector lines, got ${paths.length}`;
      }
      const baseRect = document.querySelector('#tree-inner').getBoundingClientRect();
      for (const path of paths) {
        const d = path.getAttribute('d') || '';
        if (!d || d.includes('NaN')) {
          return `Invalid path d for ${path.dataset.parent}->${path.dataset.child}: ${d}`;
        }
        const pEl = document.querySelector(`[data-node-id="${path.dataset.parent}"]`);
        const cEl = document.querySelector(`[data-node-id="${path.dataset.child}"]`);
        const pRect = pEl.getBoundingClientRect();
        const cRect = cEl.getBoundingClientRect();
        const expectedX1 = pRect.right - baseRect.left;
        const expectedX2 = cRect.left - baseRect.left;
        const match = d.match(/^M\s+([\d.-]+),([\d.-]+).*\s([\d.-]+),([\d.-]+)$/);
        if (!match) return `Unparseable path: ${d}`;
        if (Math.abs(parseFloat(match[1]) - expectedX1) > 1.5 || Math.abs(parseFloat(match[3]) - expectedX2) > 1.5) {
          return `Connector endpoint mismatch for ${path.dataset.parent}->${path.dataset.child}`;
        }
      }
      return null;
    }, expectedExactCount);
    check(lineCheck === null, `Connectors (${contextLabel}): ${lineCheck}`);
  };

  // 1. 冒頭イントロが存在しないこと
  check((await page.locator('.intro-section, .oneliner-card').count()) === 0, 'Intro section must not exist.');
  const initialBodyText = await page.locator('main').innerText();
  for (const banned of ['一文で伝えるなら', '2026年11月22日', 'リクルートのインターン1on1']) {
    check(!initialBodyText.includes(banned), `Main page must not contain removed text: ${banned}`);
  }

  // 2. 初期表示: ルート展開 + 7大枝表示（配下折りたたみ） + 接続線7本 + 全8カードの縦横幅統一
  check(
    (await page.locator('[data-toggle-id="root"]').getAttribute('aria-expanded')) === 'true',
    'Root starts expanded.',
  );
  for (const branchId of [
    'branch-why',
    'branch-how',
    'branch-choices',
    'branch-environment',
    'branch-strength',
    'branch-challenges',
    'branch-1on1',
  ]) {
    check(await page.locator(`[data-node-id="${branchId}"]`).isVisible(), `Branch ${branchId} is visible initially.`);
    check(
      (await page.locator(`[data-toggle-id="${branchId}"]`).getAttribute('aria-expanded')) === 'false',
      `Branch ${branchId} starts collapsed.`,
    );
  }
  check((await page.locator('[data-node-id="gap-challenges"]').isVisible()) === false, 'Sub-branches start collapsed.');
  check((await page.locator('[data-node-id="exp-team"]').isVisible()) === false, 'Leaves start collapsed.');
  await assertNoCardOverlapAndTrueFontSize('1440 initial');
  await assertUniformRects('1440 initial root+7branches', '.tree-node', { matchWidth: true, matchHeight: true });
  await assertConnectorsValid('1440 initial', 7);
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-initial.png' });

  // 3. ルート・3階層枝・4階層枝を含む全階層の個別折りたたみ・展開
  await page.locator('[data-toggle-id="root"]').click();
  await page.waitForTimeout(120);
  check(
    (await page.locator('[data-toggle-id="root"]').getAttribute('aria-expanded')) === 'false',
    'Root collapses on click.',
  );
  check((await page.locator('[data-node-id="branch-why"]').isVisible()) === false, 'Collapsing root hides branches.');
  await assertConnectorsValid('1440 root collapsed', 0);

  await page.locator('[data-toggle-id="root"]').click();
  await page.waitForTimeout(120);
  await assertConnectorsValid('1440 root re-expanded', 7);

  // 3階層枝（branch-how / branch-environment）
  await page.locator('[data-toggle-id="branch-how"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="how-approach"]').isVisible(), '3-level branch-how expands leaves.');
  check((await page.locator('[data-node-id="how-approach"] .node-body').isVisible()) === false, 'Leaf body starts collapsed.');
  await assertConnectorsValid('1440 branch-how expanded', 10);

  await page.locator('[data-toggle-id="how-approach"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="how-approach"] .node-body').isVisible(), 'Clicking how-approach expands body.');

  await page.locator('[data-toggle-id="branch-environment"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="env-design"]').isVisible(), '3-level branch-environment expands leaves.');
  await assertConnectorsValid('1440 branch-environment expanded', 13);

  // 4階層枝（branch-strength / branch-why）
  await page.locator('[data-toggle-id="branch-strength"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="str-consensus"]').isVisible(), '4-level branch-strength expands claim groups.');
  await assertConnectorsValid('1440 branch-strength expanded', 16);

  await page.locator('[data-toggle-id="str-consensus"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="exp-team"]').isVisible(), 'Claim group expands evidence leaf.');
  check((await page.locator('[data-node-id="exp-team"] .node-body').isVisible()) === false, 'Evidence leaf starts collapsed.');
  await assertConnectorsValid('1440 str-consensus expanded', 17);

  await page.locator('[data-toggle-id="exp-team"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="exp-team"] .node-body').isVisible(), 'Clicking evidence leaf expands body.');

  await page.locator('[data-toggle-id="branch-why"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="why-solve"]').isVisible(), 'Why branch expands claim groups.');
  await assertConnectorsValid('1440 branch-why expanded', 20);

  await page.locator('[data-toggle-id="why-solve"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="exp-discord"]').isVisible(), 'Why claim group expands evidence leaf.');
  await assertConnectorsValid('1440 why-solve expanded', 21);

  await page.locator('[data-toggle-id="exp-discord"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="exp-discord"] .node-body').isVisible(), 'Clicking Discord leaf expands body.');

  await page.locator('[data-toggle-id="branch-choices"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="choice-company-value"]').isVisible(), 'branch-choices expands choice-company-value.');
  await assertUniformRects(
    '1440 branch-choices siblings',
    '[data-row-id="branch-choices"] > .tree-children > .tree-row > .tree-node',
    { matchWidth: true, matchHeight: true },
  );
  await assertConnectorsValid('1440 branch-choices expanded', 26);

  await page.locator('[data-toggle-id="choice-company-value"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="company-growth-signals"]').isVisible(), 'choice-company-value expands leaves.');
  await assertConnectorsValid('1440 choice-company-value expanded', 29);

  await page.locator('[data-toggle-id="company-growth-signals"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="company-growth-signals"] .node-body').isVisible(), 'company-growth-signals expands body.');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-choices.png' });

  // 4. 「すべて開く」で全展開（61本接続線・統一横幅確認）・「すべてたたむ」で全折りたたみ（0本）
  await page.locator('#btn-expand-all').click();
  await page.waitForTimeout(200);
  await assertNoCardOverlapAndTrueFontSize('1440 expanded');
  await assertUniformRects('1440 expanded branches', '.tree-node.has-children', { matchWidth: true });
  await assertUniformRects('1440 expanded body leaves', '.tree-node.has-body:not(.has-children)', { matchWidth: true });
  await assertConnectorsValid('1440 expanded all', 61);
  const stageOverflowFull = await page
    .locator('#tree-stage')
    .evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
  check(stageOverflowFull, 'Full tree fits without stage horizontal overflow at 1440px.');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-expanded.png' });

  await page.locator('#btn-collapse-all').click();
  await page.waitForTimeout(120);
  await assertConnectorsValid('1440 collapsed all', 0);

  // ルートを開いて編集検証へ
  await page.locator('[data-toggle-id="root"]').click();
  await page.waitForTimeout(120);

  // 5. 「＋」で見出しのみの子ブランチを追加 -> 展開不可 (.is-static) かつ隣接中枝と縦横幅一致
  const addedLabel = '見出しだけの未展開メモ';
  await page.locator('[data-add-child-id="branch-why"]').click();
  await page.locator('#editor-label').fill(addedLabel);
  await page.locator('#btn-editor-submit').click();
  await page.waitForTimeout(150);

  const newNode = page.locator('.tree-node', { hasText: addedLabel });
  await newNode.waitFor();
  const newId = await newNode.getAttribute('data-node-id');
  check(await newNode.evaluate((el) => el.classList.contains('is-static')), 'Title-only child node has .is-static.');
  check((await newNode.locator('.node-toggle').count()) === 0, 'Static node has no toggle button.');
  check((await newNode.locator('.node-chevron').count()) === 0, 'Static node has no chevron.');
  check(
    (await newNode.locator('.node-title-static').evaluate((el) => getComputedStyle(el).cursor)) === 'default',
    'Static node title has default cursor.',
  );

  await assertUniformRects(
    '1440 static vs sibling branches',
    '[data-row-id="branch-why"] > .tree-children > .tree-row > .tree-node',
    { matchWidth: true, matchHeight: true },
  );

  const branchWhyEl = page.locator('[data-node-id="branch-why"]');
  check(
    await branchWhyEl.evaluate((el) => el.classList.contains('is-expandable')),
    'Expandable node has .is-expandable.',
  );
  check(
    (await branchWhyEl.locator('.node-toggle').evaluate((el) => getComputedStyle(el).cursor)) === 'pointer',
    'Expandable node toggle has pointer cursor.',
  );
  check((await branchWhyEl.locator('.node-chevron').count()) === 1, 'Expandable node shows chevron.');

  const diffCheck = await page.evaluate((id) => {
    const exp = document.querySelector('[data-node-id="branch-why"]');
    const sta = document.querySelector(`[data-node-id="${id}"]`);
    const expBg = getComputedStyle(exp).backgroundColor;
    const staBg = getComputedStyle(sta).backgroundColor;
    const expBorder = getComputedStyle(exp).borderColor;
    const staBorder = getComputedStyle(sta).borderColor;
    return expBg !== staBg || expBorder !== staBorder;
  }, newId);
  check(diffCheck, 'Expandable and static nodes differ visually in background/border.');
  await assertConnectorsValid('1440 after add child');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-edit.png' });

  // 6. 鉛筆ボタンで文章を追加編集・並べ替え -> .is-expandable へ切り替わり、リロード後も localStorage 復元
  await page.locator(`[data-edit-id="${newId}"]`).click();
  await page.waitForTimeout(100);
  const dialogBounds = await page.locator('#node-editor-dialog').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, winW: window.innerWidth, winH: window.innerHeight };
  });
  check(
    dialogBounds.left >= 0 && dialogBounds.top >= 0 && dialogBounds.right <= dialogBounds.winW && dialogBounds.bottom <= dialogBounds.winH,
    'Editor dialog fits inside viewport.',
  );
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-dialog-editor.png' });
  await page.locator('#btn-move-up').click();
  await page.locator('#editor-paragraphs').fill('追記した詳細メモの本文です。');
  await page.locator('#btn-editor-submit').click();
  await page.waitForTimeout(150);

  check(
    await page.locator(`[data-node-id="${newId}"]`).evaluate((el) => el.classList.contains('is-expandable')),
    'Node with added paragraph becomes .is-expandable.',
  );
  check(await page.locator(`[data-node-id="${newId}"] .node-body`).isVisible(), 'Newly added body is visible.');
  await page.locator(`[data-toggle-id="${newId}"]`).click();
  await page.waitForTimeout(100);
  check(
    (await page.locator(`[data-node-id="${newId}"] .node-body`).isVisible()) === false,
    'Converted node can collapse its body.',
  );

  await page.reload();
  await page.locator('[data-node-id="root"]').waitFor();
  await page.waitForTimeout(150);
  check(
    await page.locator('#btn-data-modal').evaluate((el) => el.classList.contains('has-local-edits')),
    'Reload preserves local edit indicator.',
  );
  await page.locator('[data-toggle-id="branch-why"]').click();
  await page.waitForTimeout(120);
  check(
    await page.locator(`[data-node-id="${newId}"]`).isVisible(),
    'Reload restores added/edited branch from localStorage.',
  );

  // 7. データ管理ダイアログの表示確認＆「初期データに戻す」で初期化＆リロード維持
  await page.locator('#btn-data-modal').click();
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-dialog-data.png' });
  await page.locator('#btn-reset-trigger').click();
  await page.locator('#btn-reset-execute').click();
  await page.waitForTimeout(150);
  await page.locator('#btn-data-close').click();
  await page.waitForTimeout(120);

  check((await page.locator(`[data-node-id="${newId}"]`).count()) === 0, 'Reset removes added branch.');
  check(
    (await page.locator('#btn-data-modal').evaluate((el) => el.classList.contains('has-local-edits'))) === false,
    'Reset clears local edit indicator.',
  );
  await assertConnectorsValid('1440 after reset', 7);

  await page.reload();
  await page.locator('[data-node-id="root"]').waitFor();
  await page.waitForTimeout(150);
  await assertConnectorsValid('1440 after reset reload', 7);

  // 8. 初期折りたたみ状態で検索「不登校」を入力 -> 自動展開してヒット、リセットで元の折りたたみ状態に戻る
  await page.locator('#search-input').fill('不登校');
  await page.waitForTimeout(150);
  check((await page.locator('#search-status').textContent()).includes('件'), 'Search displays hit count.');
  check(
    await page.locator('[data-node-id="exp-school"]').evaluate((el) => el.classList.contains('is-match')),
    'Search highlights matching leaf.',
  );
  check(await page.locator('[data-node-id="exp-school"] .node-body').isVisible(), 'Search expands matching node body.');
  await assertConnectorsValid('1440 search auto-expanded');

  await page.locator('#search-clear').click();
  await page.waitForTimeout(150);
  await assertConnectorsValid('1440 search cleared restores initial collapse', 7);
  check((await page.locator('[data-node-id="exp-school"]').isVisible()) === false, 'Clearing search restores collapsed ancestors.');

  // Empty search check
  await page.locator('#search-input').fill('存在しない検索語xyz123');
  await page.waitForTimeout(120);
  check(await page.locator('#search-empty').isVisible(), 'Empty search notice is shown.');
  await page.locator('#search-empty-reset').click();
  await page.waitForTimeout(120);
  check((await page.locator('#search-input').inputValue()) === '', 'Reset clears search.');

  // 9. 全展開状態でレスポンシブ幅 1024, 768, 390, 320 を検証
  await page.locator('#btn-expand-all').click();
  await page.waitForTimeout(200);

  for (const [width, height] of [
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(220);
    const overflow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      win: window.innerWidth,
      stageDoc: document.querySelector('#tree-stage').scrollWidth,
      stageClient: document.querySelector('#tree-stage').clientWidth,
    }));
    check(overflow.doc <= overflow.win, `No horizontal overflow at ${width} (${overflow.doc} <= ${overflow.win})`);
    await assertNoCardOverlapAndTrueFontSize(`viewport ${width}`);
    if (width >= 1024) {
      check(
        overflow.stageDoc <= overflow.stageClient + 1,
        `No stage overflow at ${width} (${overflow.stageDoc} <= ${overflow.stageClient})`,
      );
      await assertUniformRects(`viewport ${width} branches`, '.tree-node.has-children', { matchWidth: true });
      await assertUniformRects(`viewport ${width} body leaves`, '.tree-node.has-body:not(.has-children)', {
        matchWidth: true,
      });
      await assertConnectorsValid(`viewport ${width}`, 61);
    } else {
      check((await page.locator('#tree-lines .tree-line').count()) === 0, `Hide SVG connectors below 1024px (${width})`);
    }
    await page.screenshot({ path: `output/playwright/mycareer/mycareer-${width}.png` });
  }

  check(errors.length === 0, `No console/page errors: ${errors.join('; ')}`);

  return 'PASS: /mycareer/ unified 7-branch logic tree verified (uniform sizes, initial 7 branches, 3/4-level fold, expandable/static contrast, add/edit/persist/reset, search, 320-1440px responsive).';
}
