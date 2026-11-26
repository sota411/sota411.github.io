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
      const expectedCount = [...document.querySelectorAll(
        '.tree-row.has-visible-children > .tree-children > .tree-row > .tree-node',
      )].filter((el) => el.offsetParent !== null).length;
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

  // 2. 初期表示: 「要点のみ」（ルート＋7大枝展開、第2階層21見出し表示・未展開、接続線28本、SHIG 20/85/71/81）
  check(
    (await page.locator('#btn-overview').getAttribute('aria-pressed')) === 'true',
    'Overview button starts pressed.',
  );
  check(
    (await page.locator('#btn-expand-all').getAttribute('aria-pressed')) === 'false',
    'Expand-all button starts unpressed.',
  );
  check(
    (await page.locator('#btn-collapse-all').getAttribute('aria-pressed')) === 'false',
    'Collapse-all button starts unpressed.',
  );
  check(
    (await page.locator('[data-toggle-id="root"]').getAttribute('aria-expanded')) === 'true',
    'Root starts expanded.',
  );

  for (const branchId of [
    'branch-why',
    'branch-strength',
    'branch-how',
    'branch-choices',
    'branch-environment',
    'branch-challenges',
    'branch-1on1',
  ]) {
    check(await page.locator(`[data-node-id="${branchId}"]`).isVisible(), `Branch ${branchId} is visible initially.`);
    check(
      (await page.locator(`[data-toggle-id="${branchId}"]`).getAttribute('aria-expanded')) === 'true',
      `Branch ${branchId} starts expanded in overview.`,
    );
  }

  for (const secondId of [
    'why-solve',
    'str-consensus',
    'how-approach',
    'choice-company',
    'env-design',
    'gap-tech-growth',
    'q-priority',
  ]) {
    check(await page.locator(`[data-node-id="${secondId}"]`).isVisible(), `Level-2 node ${secondId} is visible initially.`);
    check(
      (await page.locator(`[data-toggle-id="${secondId}"]`).getAttribute('aria-expanded')) === 'false',
      `Level-2 node ${secondId} starts collapsed.`,
    );
  }

  check((await page.locator('[data-node-id="company-growth-signals"]').isVisible()) === false, 'Level-3 leaves start collapsed.');
  check((await page.locator('[data-node-id="why-solve"] .node-body').isVisible()) === false, 'Level-2 leaf bodies start collapsed.');

  const branchChevronPath = await page.locator('[data-node-id="choice-company"] .node-chevron path').getAttribute('d');
  const leafChevronPath = await page.locator('[data-node-id="why-solve"] .node-chevron path').getAttribute('d');
  check(branchChevronPath !== leafChevronPath, `Branch chevron (${branchChevronPath}) must differ from leaf chevron (${leafChevronPath}).`);

  // SHIG 20 / 85: 見出しがカード幅の60%以上を使い、7大枝見出しが2行以内に収まること
  const shigLayoutCheck = await page.evaluate(() => {
    const branchIds = [
      'branch-why',
      'branch-strength',
      'branch-how',
      'branch-choices',
      'branch-environment',
      'branch-challenges',
      'branch-1on1',
    ];
    for (const id of branchIds) {
      const node = document.querySelector(`[data-node-id="${id}"]`);
      const label = node.querySelector('.node-label');
      const cardRect = node.getBoundingClientRect();
      const labelRect = label.getBoundingClientRect();
      const lineH = parseFloat(getComputedStyle(label).lineHeight);
      const lines = Math.round(labelRect.height / lineH);
      if (lines > 2) return `${id} wrapped into ${lines} lines (expected <= 2)`;
      if (labelRect.width / cardRect.width < 0.6) {
        return `${id} label ratio too narrow: ${(labelRect.width / cardRect.width).toFixed(2)}`;
      }
    }
    return null;
  });
  check(shigLayoutCheck === null, `SHIG 20/85 layout check: ${shigLayoutCheck}`);

  // SHIG 71 / 81: PC展開中の枝シェブロンは rotate(90deg)（左向きに戻さない）
  const chevronAngle = await page.locator('[data-node-id="branch-why"] .node-chevron').evaluate((el) => {
    const t = getComputedStyle(el).transform;
    if (!t || t === 'none') return 0;
    const m = t.match(/matrix\(([^)]+)\)/);
    if (!m) return NaN;
    const [a, b] = m[1].split(',').map(Number);
    return Math.round((Math.atan2(b, a) * 180) / Math.PI);
  });
  check(chevronAngle === 90, `SHIG 71/81: expanded branch chevron must rotate 90deg, got ${chevronAngle}`);

  await assertNoCardOverlapAndTrueFontSize('1440 initial');
  await assertUniformRects('1440 initial all visible branch-width cards', '.tree-node', { matchWidth: true });
  await assertConnectorsValid('1440 initial', 28);
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-initial.png' });

  // 3. ルート・第2階層・第3階層の個別折りたたみ・展開
  await page.locator('[data-toggle-id="root"]').click();
  await page.waitForTimeout(120);
  check(
    (await page.locator('[data-toggle-id="root"]').getAttribute('aria-expanded')) === 'false',
    'Root collapses on click.',
  );
  check((await page.locator('[data-node-id="branch-why"]').isVisible()) === false, 'Collapsing root hides branches.');
  check((await page.locator('#btn-overview').getAttribute('aria-pressed')) === 'false', 'Overview button unpresses when root collapses.');
  await assertConnectorsValid('1440 root collapsed', 0);

  await page.locator('#btn-overview').click();
  await page.waitForTimeout(120);
  check((await page.locator('#btn-overview').getAttribute('aria-pressed')) === 'true', 'Overview button restores overview state.');
  await assertConnectorsValid('1440 overview restored', 28);

  // 第2階層末端カードの本文展開
  await page.locator('[data-toggle-id="why-solve"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="why-solve"] .node-body').isVisible(), 'Clicking why-solve expands body.');

  await page.locator('[data-toggle-id="str-consensus"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="str-consensus"] .node-body').isVisible(), 'Clicking str-consensus expands body.');

  // 第2階層中枝と第3階層末端カードの展開
  await page.locator('[data-toggle-id="choice-company"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="company-growth-signals"]').isVisible(), 'choice-company expands leaves.');
  await assertConnectorsValid('1440 choice-company expanded', 31);

  await page.locator('[data-toggle-id="company-growth-signals"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="company-growth-signals"] .node-body').isVisible(), 'company-growth-signals expands body.');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-choices.png' });

  await page.locator('[data-toggle-id="q-priority"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="q-2"]').isVisible(), 'q-priority expands question leaf.');
  await page.locator('[data-toggle-id="q-2"]').click();
  await page.waitForTimeout(120);
  check(await page.locator('[data-node-id="q-2"] .node-quote').isVisible(), 'Clicking q-2 expands question quote.');

  // 4. 「すべて開く」で全展開（50本接続線・統一横幅確認）+ SHIG 95（200%文字拡大）+ 「要点のみ」・「すべてたたむ」
  await page.locator('#btn-expand-all').click();
  await page.waitForTimeout(200);
  check((await page.locator('#btn-expand-all').getAttribute('aria-pressed')) === 'true', 'Expand-all button is pressed.');
  await assertNoCardOverlapAndTrueFontSize('1440 expanded');
  await assertUniformRects('1440 expanded branches', '.tree-node.has-children', { matchWidth: true });
  await assertUniformRects('1440 expanded body leaves', '.tree-node.has-body:not(.has-children)', { matchWidth: true });
  await assertConnectorsValid('1440 expanded all', 50);
  const stageOverflowFull = await page
    .locator('#tree-stage')
    .evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
  check(stageOverflowFull, 'Full tree fits without stage horizontal overflow at 1440px.');
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-expanded.png' });

  // SHIG 95 & 52: 200%文字拡大時もカード幅が rem で追従し、ドキュメント横はみ出しや重なりが起きず、横スクロール影が表示されること
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.waitForTimeout(220);
  const zoomCheck = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth > window.innerWidth;
    const branchW = document.querySelector('[data-node-id="branch-why"]').getBoundingClientRect().width;
    const hasScrollHint = document.querySelector('#tree-stage').classList.contains('has-scroll-right');
    return { docOverflow, branchW, hasScrollHint };
  });
  check(!zoomCheck.docOverflow, 'SHIG 95: No document horizontal overflow at 200% font size.');
  check(zoomCheck.branchW >= 400, `SHIG 95: Branch card width scales with rem at 200% (${zoomCheck.branchW}px).`);
  check(zoomCheck.hasScrollHint, 'SHIG 52: Scroll hint class .has-scroll-right appears when stage scrolls horizontally.');
  await assertNoCardOverlapAndTrueFontSize('1440 200% font');
  await assertConnectorsValid('1440 200% font', 50);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await page.waitForTimeout(180);

  await page.locator('#btn-overview').click();
  await page.waitForTimeout(120);
  check((await page.locator('#btn-overview').getAttribute('aria-pressed')) === 'true', 'Overview returns to 28 connectors.');
  await assertConnectorsValid('1440 back to overview', 28);

  await page.locator('#btn-collapse-all').click();
  await page.waitForTimeout(120);
  check((await page.locator('#btn-collapse-all').getAttribute('aria-pressed')) === 'true', 'Collapse-all button is pressed.');
  await assertConnectorsValid('1440 collapsed all', 0);

  // 要点のみへ戻して編集検証へ
  await page.locator('#btn-overview').click();
  await page.waitForTimeout(120);

  // 5. 「＋」で見出しのみの子ブランチを追加 -> 展開不可 (.is-static) かつ隣接カードと横幅一致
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
    { matchWidth: true },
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
  await assertConnectorsValid('1440 after add child', 29);
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-1440-edit.png' });

  // 6. 鉛筆ボタンで文章を追加編集・並べ替え・SHIG 72 確認ボタン順検証 -> 削除 & SHIG 38/7 Undo 復元 -> リロード維持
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

  // SHIG 72: 削除確認は左が「キャンセル」、右が「削除する」
  await page.locator('#btn-delete-trigger').click();
  await page.waitForTimeout(80);
  const deleteOrder = await page.evaluate(() => {
    const c = document.querySelector('#btn-delete-cancel').getBoundingClientRect();
    const e = document.querySelector('#btn-delete-execute').getBoundingClientRect();
    return { cancelLeft: c.left, executeLeft: e.left };
  });
  check(deleteOrder.cancelLeft < deleteOrder.executeLeft, 'SHIG 72: Delete confirm puts Cancel on the left of Execute.');
  await page.locator('#btn-delete-cancel').click();
  await page.waitForTimeout(80);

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

  // SHIG 38 / 7: 削除後に非モーダル Undo バナーから復元できること
  await page.locator(`[data-edit-id="${newId}"]`).click();
  await page.locator('#btn-delete-trigger').click();
  await page.locator('#btn-delete-execute').click();
  await page.waitForTimeout(150);
  check((await page.locator(`[data-node-id="${newId}"]`).count()) === 0, 'Node deleted before undo.');
  check(await page.locator('#undo-banner').isVisible(), 'SHIG 38/7: Undo banner appears after deletion.');
  await assertConnectorsValid('1440 after delete before undo', 28);
  await page.locator('#btn-undo').click();
  await page.waitForTimeout(150);
  check(await page.locator(`[data-node-id="${newId}"]`).isVisible(), 'SHIG 38/7: Undo restores deleted node.');
  await assertConnectorsValid('1440 after undo restore', 29);

  await page.reload();
  await page.locator('[data-node-id="root"]').waitFor();
  await page.waitForTimeout(150);
  check(
    await page.locator('#btn-data-modal').evaluate((el) => el.classList.contains('has-local-edits')),
    'Reload preserves local edit indicator.',
  );
  check(
    await page.locator(`[data-node-id="${newId}"]`).isVisible(),
    'Reload restores added/edited branch from localStorage under initially expanded branch-why.',
  );

  // 7. データ管理ダイアログの表示確認＆SHIG 72 確認順＆「初期データに戻す」で初期化＆リロード維持
  await page.locator('#btn-data-modal').click();
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'output/playwright/mycareer/mycareer-dialog-data.png' });
  await page.locator('#btn-reset-trigger').click();
  await page.waitForTimeout(80);
  const resetOrder = await page.evaluate(() => {
    const c = document.querySelector('#btn-reset-cancel').getBoundingClientRect();
    const e = document.querySelector('#btn-reset-execute').getBoundingClientRect();
    return { cancelLeft: c.left, executeLeft: e.left };
  });
  check(resetOrder.cancelLeft < resetOrder.executeLeft, 'SHIG 72: Reset confirm puts Cancel on the left of Execute.');
  await page.locator('#btn-reset-execute').click();
  await page.waitForTimeout(150);
  await page.locator('#btn-data-close').click();
  await page.waitForTimeout(120);

  check((await page.locator(`[data-node-id="${newId}"]`).count()) === 0, 'Reset removes added branch.');
  check(
    (await page.locator('#btn-data-modal').evaluate((el) => el.classList.contains('has-local-edits'))) === false,
    'Reset clears local edit indicator.',
  );
  await assertConnectorsValid('1440 after reset', 28);

  await page.reload();
  await page.locator('[data-node-id="root"]').waitFor();
  await page.waitForTimeout(150);
  await assertConnectorsValid('1440 after reset reload', 28);

  // 8. 検索前後移動（SHIG 59/28）と矢印キー移動（SHIG 80/60/22）の検証
  await page.locator('#search-input').fill('エンジニア');
  await page.waitForTimeout(150);
  check(await page.locator('#search-prev').isVisible(), 'SHIG 59: Search prev button is visible.');
  check(await page.locator('#search-next').isVisible(), 'SHIG 59: Search next button is visible.');
  await page.locator('#search-next').click();
  await page.waitForTimeout(120);
  check((await page.locator('#search-status').textContent()).startsWith('1 / '), 'SHIG 28: Search shows 1 / N position.');
  await page.locator('#search-next').click();
  await page.waitForTimeout(120);
  check((await page.locator('#search-status').textContent()).startsWith('2 / '), 'SHIG 59: Search next advances to 2 / N.');
  await page.locator('#search-prev').click();
  await page.waitForTimeout(120);
  check((await page.locator('#search-status').textContent()).startsWith('1 / '), 'SHIG 59: Search prev returns to 1 / N.');
  await page.locator('#search-clear').click();
  await page.waitForTimeout(150);

  // 初期「要点のみ」状態で検索「不登校」を入力 -> 自動展開してヒット、リセットで元の「要点のみ」状態に戻る
  await page.locator('#search-input').fill('不登校');
  await page.waitForTimeout(150);
  check((await page.locator('#search-status').textContent()).includes('件'), 'Search displays hit count.');
  check(
    await page.locator('[data-node-id="str-empathy"]').evaluate((el) => el.classList.contains('is-match')),
    'Search highlights matching leaf str-empathy.',
  );
  check(await page.locator('[data-node-id="str-empathy"] .node-body').isVisible(), 'Search expands matching node body.');
  await assertConnectorsValid('1440 search auto-expanded');

  await page.locator('#search-clear').click();
  await page.waitForTimeout(150);
  await assertConnectorsValid('1440 search cleared restores initial overview', 28);
  check((await page.locator('[data-node-id="str-empathy"] .node-body').isVisible()) === false, 'Clearing search restores collapsed leaf body.');

  // Empty search check
  await page.locator('#search-input').fill('存在しない検索語xyz123');
  await page.waitForTimeout(120);
  check(await page.locator('#search-empty').isVisible(), 'Empty search notice is shown.');
  await page.locator('#search-empty-reset').click();
  await page.waitForTimeout(120);
  check((await page.locator('#search-input').inputValue()) === '', 'Reset clears search.');

  // SHIG 80 / 60 / 22: 矢印キーによるツリー操作と Home 帰還
  await page.locator('[data-toggle-id="root"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(80);
  check(
    (await page.evaluate(() => document.activeElement?.dataset?.toggleId)) === 'branch-why',
    'SHIG 80: ArrowRight from expanded root focuses first branch.',
  );
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(80);
  check(
    (await page.evaluate(() => document.activeElement?.dataset?.toggleId)) === 'branch-strength',
    'SHIG 80: ArrowDown moves to next sibling branch.',
  );
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(80);
  check(
    (await page.evaluate(() => document.activeElement?.dataset?.toggleId)) === 'str-empathy',
    'SHIG 80: ArrowRight enters first child leaf.',
  );
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(80);
  check(await page.locator('[data-node-id="str-empathy"] .node-body').isVisible(), 'ArrowRight expands leaf body.');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(80);
  check((await page.locator('[data-node-id="str-empathy"] .node-body').isVisible()) === false, 'ArrowLeft collapses leaf body.');
  await page.keyboard.press('Home');
  await page.waitForTimeout(80);
  check(
    (await page.evaluate(() => document.activeElement?.dataset?.toggleId)) === 'root',
    'SHIG 60: Home escapes back to root node.',
  );

  // 9. 全展開状態でレスポンシブ幅 1024, 768, 390, 320 と SHIG 78 タッチ領域を検証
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
      await assertConnectorsValid(`viewport ${width}`, 50);
    } else {
      check((await page.locator('#tree-lines .tree-line').count()) === 0, `Hide SVG connectors below 1024px (${width})`);
      if (width === 390) {
        const editBox = await page.locator('[data-edit-id="root"]').boundingBox();
        check(
          editBox && editBox.width >= 36 && editBox.height >= 36,
          `SHIG 78: Mobile icon buttons must be >= 36px, got ${editBox?.width}x${editBox?.height}`,
        );
      }
    }
    await page.screenshot({ path: `output/playwright/mycareer/mycareer-${width}.png` });
  }

  // 10. 公開時（?readonly=1）は編集UI・localStorage を無効化し、閲覧・検索・コピーのみ許可
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => {
    window.localStorage.setItem(
      'mycareer-tree-v1',
      JSON.stringify({ id: 'root', label: '仮編集ツリー', children: [] }),
    );
  });
  await page.goto(new URL('?readonly=1', base).href);
  await page.locator('[data-node-id="root"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);

  check(
    (await page.locator('#btn-data-modal').isVisible()) === false,
    'Readonly mode hides #btn-data-modal.',
  );
  check(
    (await page.locator('.toolbar').getAttribute('aria-label')) === '表示と検索の操作',
    'Readonly mode sets toolbar aria-label without editing.',
  );
  check((await page.locator('.node-actions').count()) === 0, 'Readonly mode renders zero .node-actions.');
  check((await page.locator('[data-add-child-id]').count()) === 0, 'Readonly mode renders zero add buttons.');
  check((await page.locator('[data-edit-id]').count()) === 0, 'Readonly mode renders zero edit buttons.');
  check(
    await page.evaluate(() => document.documentElement.classList.contains('is-readonly')),
    'Readonly mode sets is-readonly class on html.',
  );
  check(
    (await page.locator('[data-node-id="root"] .node-label').first().textContent()).trim() !== '仮編集ツリー',
    'Readonly mode ignores localStorage edits.',
  );
  await assertConnectorsValid('readonly overview', 28);

  await page.locator('[data-toggle-id="q-priority"]').click();
  await page.waitForTimeout(150);
  check(
    await page.locator('[data-copy-id="q-2"]').isVisible(),
    'Readonly mode keeps copy buttons functional after expanding 1on1 branch.',
  );

  await page.locator('#search-input').fill('不登校');
  await page.waitForTimeout(150);
  check(
    await page.locator('[data-node-id="str-empathy"]').evaluate((el) => el.classList.contains('is-match')),
    'Readonly mode keeps search functional.',
  );
  await page.locator('#search-clear').click();
  await page.waitForTimeout(100);
  await page.evaluate(() => window.localStorage.removeItem('mycareer-tree-v1'));

  check(errors.length === 0, `No console/page errors: ${errors.join('; ')}`);

  return 'PASS: /mycareer/ SHIG UX improvements and readonly guard verified (floating actions, 200% zoom rem/em, 90deg chevron, button order, undo, search nav, arrow keys, 36px touch targets, 320-1440px, ?readonly=1).';
}
