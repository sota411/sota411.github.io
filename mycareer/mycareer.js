import { CAREER_META, CAREER_TREE } from './mycareer-data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICON_PATHS = {
  copy: [
    'M9 9h10v10H9z',
    'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  ],
  check: ['M20 6 9 17l-5-5'],
  chevronRight: ['m9 18 6-6-6-6'],
  chevronDown: ['m6 9 6 6 6-6'],
};

const desktopMedia = window.matchMedia('(min-width: 1024px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const introLeadEl = document.querySelector('#intro-lead');
const oneLinerQuoteEl = document.querySelector('#oneliner-quote');
const copyOneLinerBtn = document.querySelector('#copy-oneliner');
const stageEl = document.querySelector('#tree-stage');
const linesSvg = document.querySelector('#tree-lines');
const canvasEl = document.querySelector('#tree-canvas');
const btnModeFull = document.querySelector('#btn-mode-full');
const btnModeOutline = document.querySelector('#btn-mode-outline');
const searchInput = document.querySelector('#search-input');
const searchClearBtn = document.querySelector('#search-clear');
const searchStatusEl = document.querySelector('#search-status');
const searchEmptyEl = document.querySelector('#search-empty');
const searchEmptyResetBtn = document.querySelector('#search-empty-reset');

const nodeMap = new Map();
const parentMap = new Map();
const parentChildPairs = [];
const searchTextMap = new Map();
const descendantLeafMap = new Map();
const nodeElMap = new Map();
const leafRefs = new Map();
const allLeafIds = [];
const allNodeIds = [];

function createSvgIcon(name, className = 'ui-icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  for (const d of ICON_PATHS[name] || []) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function createEl(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

function indexTree(node, parentId) {
  nodeMap.set(node.id, node);
  parentMap.set(node.id, parentId);
  allNodeIds.push(node.id);

  if (parentId) {
    parentChildPairs.push([parentId, node.id]);
  }

  const textChunks = [node.label || ''];
  if (Array.isArray(node.paragraphs)) textChunks.push(...node.paragraphs);
  if (node.quote) textChunks.push(node.quote);
  searchTextMap.set(node.id, textChunks.join(' ').toLowerCase());

  if (!node.children || node.children.length === 0) {
    allLeafIds.push(node.id);
    descendantLeafMap.set(node.id, [node.id]);
    return [node.id];
  }

  const leaves = [];
  for (const child of node.children) {
    leaves.push(...indexTree(child, node.id));
  }
  descendantLeafMap.set(node.id, leaves);
  return leaves;
}

indexTree(CAREER_TREE, null);

function getAncestorIds(id) {
  const chain = [];
  let cur = id;
  while (cur) {
    chain.unshift(cur);
    cur = parentMap.get(cur) || null;
  }
  return chain;
}

const state = {
  mode: 'full',
  expandedLeafIds: new Set(),
  selectedId: null,
  hoveredId: null,
  focusedId: null,
  searchQuery: '',
  matchedIds: new Set(),
  matchedLeafIds: new Set(),
};

function attachCopyHandler(btn, textToCopy, defaultLabel = 'コピー') {
  const setButtonState = (copied, text) => {
    btn.classList.toggle('is-copied', copied);
    btn.replaceChildren(createSvgIcon(copied ? 'check' : 'copy'), createEl('span', '', text));
  };
  setButtonState(false, defaultLabel);

  let timer = null;
  btn.addEventListener('click', async (event) => {
    event.stopPropagation();
    if (timer) window.clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(textToCopy);
      setButtonState(true, 'コピーしました');
    } catch {
      setButtonState(false, 'コピーできませんでした');
    }
    timer = window.setTimeout(() => setButtonState(false, defaultLabel), 1800);
  });
}

function buildTreeDom() {
  introLeadEl.textContent = CAREER_META.intro;
  oneLinerQuoteEl.textContent = CAREER_META.oneLiner;
  attachCopyHandler(copyOneLinerBtn, CAREER_META.oneLiner);

  const rootRow = createEl('div', 'tree-root-row');
  const rootCard = createEl('div', 'node-root', CAREER_TREE.label);
  rootCard.dataset.nodeId = CAREER_TREE.id;
  nodeElMap.set(CAREER_TREE.id, rootCard);
  rootRow.append(rootCard);

  const branchesWrap = createEl('div', 'tree-branches');

  for (const branch of CAREER_TREE.children || []) {
    const branchRow = createEl('div', 'branch-row');
    const branchCard = createEl('div', 'node-branch', branch.label);
    branchCard.dataset.nodeId = branch.id;
    nodeElMap.set(branch.id, branchCard);
    branchRow.append(branchCard);

    const branchChildren = createEl('div', 'branch-children');

    for (const group of branch.children || []) {
      const groupRow = createEl('div', 'group-row');
      const groupCard = createEl('div', 'node-group', group.label);
      groupCard.dataset.nodeId = group.id;
      nodeElMap.set(group.id, groupCard);
      groupRow.append(groupCard);

      const leavesWrap = createEl('div', 'group-leaves');

      for (const leaf of group.children || []) {
        const leafCard = createEl('article', 'leaf-card');
        leafCard.dataset.nodeId = leaf.id;
        nodeElMap.set(leaf.id, leafCard);

        const head = createEl('div', 'leaf-head');
        const toggleBtn = createEl('button', 'leaf-toggle');
        toggleBtn.type = 'button';
        toggleBtn.dataset.leafBtn = leaf.id;
        const chevron = createSvgIcon('chevronRight', 'ui-icon leaf-chevron');
        toggleBtn.append(chevron, createEl('span', '', leaf.label));
        head.append(toggleBtn);

        if (leaf.copyText) {
          const copyBtn = createEl('button', 'copy-button');
          copyBtn.type = 'button';
          copyBtn.setAttribute('aria-label', `${leaf.label}をコピー`);
          attachCopyHandler(copyBtn, leaf.copyText);
          head.append(copyBtn);
        }

        const body = createEl('div', 'leaf-body');
        if (Array.isArray(leaf.paragraphs)) {
          for (const text of leaf.paragraphs) {
            body.append(createEl('p', '', text));
          }
        }
        if (leaf.quote) {
          body.append(createEl('blockquote', 'leaf-quote', leaf.quote));
        }

        leafCard.append(head, body);

        leafCard.addEventListener('mouseenter', () => {
          state.hoveredId = leaf.id;
          syncActiveAndDraw();
        });
        leafCard.addEventListener('mouseleave', () => {
          if (state.hoveredId === leaf.id) {
            state.hoveredId = null;
            syncActiveAndDraw();
          }
        });
        toggleBtn.addEventListener('focus', () => {
          state.focusedId = leaf.id;
          syncActiveAndDraw();
        });
        toggleBtn.addEventListener('blur', () => {
          if (state.focusedId === leaf.id) {
            state.focusedId = null;
            syncActiveAndDraw();
          }
        });
        toggleBtn.addEventListener('click', () => {
          if (state.mode === 'outline') {
            if (state.expandedLeafIds.has(leaf.id)) {
              state.expandedLeafIds.delete(leaf.id);
            } else {
              state.expandedLeafIds.add(leaf.id);
            }
          }
          state.selectedId = leaf.id;
          syncView();
        });

        leafRefs.set(leaf.id, { leafCard, toggleBtn, body, chevron });
        leavesWrap.append(leafCard);
      }

      groupRow.append(leavesWrap);
      branchChildren.append(groupRow);
    }

    branchRow.append(branchChildren);
    branchesWrap.append(branchRow);
  }

  rootRow.append(branchesWrap);
  canvasEl.replaceChildren(rootRow);
}

function getActiveChain() {
  const activeId = state.hoveredId || state.focusedId || state.selectedId;
  return activeId ? new Set(getAncestorIds(activeId)) : new Set();
}

function isNodeVisibleInSearch(id) {
  if (!state.searchQuery) return true;
  if (state.matchedIds.has(id)) return true;
  const leaves = descendantLeafMap.get(id) || [];
  return leaves.some((leafId) => state.matchedLeafIds.has(leafId));
}

function syncLeafStates() {
  const isOutline = state.mode === 'outline';
  const hasSearch = state.searchQuery.length > 0;
  stageEl.classList.toggle('is-outline', isOutline);

  btnModeFull.setAttribute('aria-pressed', String(!isOutline));
  btnModeOutline.setAttribute('aria-pressed', String(isOutline));

  for (const leafId of allLeafIds) {
    const refs = leafRefs.get(leafId);
    if (!refs) continue;
    const expanded = !isOutline || state.expandedLeafIds.has(leafId) || (hasSearch && state.matchedLeafIds.has(leafId));
    refs.leafCard.classList.toggle('is-expanded', expanded);
    refs.body.hidden = !expanded;
    refs.toggleBtn.setAttribute('aria-expanded', String(expanded));

    const nextChevron = createSvgIcon(expanded ? 'chevronDown' : 'chevronRight', 'ui-icon leaf-chevron');
    refs.chevron.replaceWith(nextChevron);
    refs.chevron = nextChevron;
  }
}

function syncActiveClasses() {
  const activeChain = getActiveChain();
  const hasSearch = state.searchQuery.length > 0;

  for (const id of allNodeIds) {
    const el = nodeElMap.get(id);
    if (!el) continue;
    el.classList.toggle('is-active', activeChain.has(id));
    el.classList.toggle('is-selected', id === state.selectedId);

    if (id !== 'root') {
      const matched = state.matchedIds.has(id) || state.matchedLeafIds.has(id);
      el.classList.toggle('is-match', hasSearch && matched);
      el.classList.toggle('is-dimmed', hasSearch && !isNodeVisibleInSearch(id));
    }
  }
}

function buildConnectorPath(x1, y1, x2, y2) {
  const dy = y2 - y1;
  if (Math.abs(dy) <= 1.5) {
    return `M ${x1.toFixed(1)},${y1.toFixed(1)} L ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }

  const midX = x1 + (x2 - x1) * 0.5;
  if (Math.abs(dy) < 16) {
    return `M ${x1.toFixed(1)},${y1.toFixed(1)} C ${midX.toFixed(1)},${y1.toFixed(1)} ${midX.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }

  const r = Math.min(8, Math.abs(x2 - x1) * 0.45, Math.abs(dy) * 0.45);
  const sy = dy > 0 ? 1 : -1;
  return [
    `M ${x1.toFixed(1)},${y1.toFixed(1)}`,
    `L ${(midX - r).toFixed(1)},${y1.toFixed(1)}`,
    `Q ${midX.toFixed(1)},${y1.toFixed(1)} ${midX.toFixed(1)},${(y1 + sy * r).toFixed(1)}`,
    `L ${midX.toFixed(1)},${(y2 - sy * r).toFixed(1)}`,
    `Q ${midX.toFixed(1)},${y2.toFixed(1)} ${(midX + r).toFixed(1)},${y2.toFixed(1)}`,
    `L ${x2.toFixed(1)},${y2.toFixed(1)}`,
  ].join(' ');
}

function drawLines() {
  if (!desktopMedia.matches) {
    linesSvg.replaceChildren();
    return;
  }

  const stageRect = stageEl.getBoundingClientRect();
  const width = Math.ceil(stageEl.clientWidth);
  const height = Math.ceil(stageEl.clientHeight);
  if (!width || !height) return;

  linesSvg.setAttribute('width', String(width));
  linesSvg.setAttribute('height', String(height));
  linesSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const activeChain = getActiveChain();
  const hasSearch = state.searchQuery.length > 0;
  const basePaths = [];
  const activePaths = [];

  for (const [parentId, childId] of parentChildPairs) {
    const pEl = nodeElMap.get(parentId);
    const cEl = nodeElMap.get(childId);
    if (!pEl || !cEl) continue;

    const pRect = pEl.getBoundingClientRect();
    const cRect = cEl.getBoundingClientRect();

    const x1 = pRect.right - stageRect.left;
    const y1 = pRect.top - stageRect.top + Math.min(22, pRect.height / 2);
    const x2 = cRect.left - stageRect.left;
    const y2 = cRect.top - stageRect.top + Math.min(22, cRect.height / 2);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', buildConnectorPath(x1, y1, x2, y2));
    path.setAttribute('class', 'tree-line');
    path.dataset.parent = parentId;
    path.dataset.child = childId;

    const isActive = activeChain.has(parentId) && activeChain.has(childId);
    if (isActive) {
      path.classList.add('is-active');
      activePaths.push(path);
    } else {
      if (hasSearch && !isNodeVisibleInSearch(childId)) {
        path.classList.add('is-dimmed');
      }
      basePaths.push(path);
    }
  }

  linesSvg.replaceChildren(...basePaths, ...activePaths);
}

let lineFrame = null;
function scheduleDrawLines() {
  if (lineFrame) cancelAnimationFrame(lineFrame);
  lineFrame = requestAnimationFrame(() => {
    lineFrame = null;
    drawLines();
  });
}

function syncActiveAndDraw() {
  syncActiveClasses();
  scheduleDrawLines();
}

function syncView() {
  syncLeafStates();
  syncActiveClasses();
  scheduleDrawLines();
}

function updateSearch(query, { jump = false } = {}) {
  const normalized = query.trim().toLowerCase();
  state.searchQuery = normalized;
  searchClearBtn.hidden = query.length === 0;

  if (!normalized) {
    state.matchedIds = new Set();
    state.matchedLeafIds = new Set();
    searchStatusEl.textContent = '';
    searchEmptyEl.hidden = true;
    syncView();
    return;
  }

  const matchedIds = new Set();
  const matchedLeafIds = new Set();

  for (const id of allNodeIds) {
    if (id === 'root') continue;
    if (searchTextMap.get(id).includes(normalized)) {
      matchedIds.add(id);
      for (const leafId of descendantLeafMap.get(id) || []) {
        matchedLeafIds.add(leafId);
      }
    }
  }

  state.matchedIds = matchedIds;
  state.matchedLeafIds = matchedLeafIds;
  const hitLeaves = allLeafIds.filter((id) => matchedLeafIds.has(id));
  searchStatusEl.textContent = `${hitLeaves.length}件`;
  searchEmptyEl.hidden = matchedIds.size > 0;

  if (jump && hitLeaves.length > 0) {
    const currentIdx = hitLeaves.indexOf(state.selectedId);
    const nextId = hitLeaves[(currentIdx + 1) % hitLeaves.length];
    state.selectedId = nextId;
    syncView();
    nodeElMap.get(nextId)?.scrollIntoView({
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
      block: 'center',
    });
    return;
  }

  syncView();
}

btnModeFull.addEventListener('click', () => {
  state.mode = 'full';
  syncView();
});

btnModeOutline.addEventListener('click', () => {
  state.mode = 'outline';
  syncView();
});

searchInput.addEventListener('input', () => {
  updateSearch(searchInput.value, { jump: false });
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    updateSearch(searchInput.value, { jump: true });
  } else if (event.key === 'Escape') {
    searchInput.value = '';
    updateSearch('');
  }
});

searchClearBtn.addEventListener('click', () => {
  searchInput.value = '';
  updateSearch('');
  searchInput.focus();
});

searchEmptyResetBtn.addEventListener('click', () => {
  searchInput.value = '';
  updateSearch('');
  searchInput.focus();
});

const resizeObserver = new ResizeObserver(() => {
  scheduleDrawLines();
});

desktopMedia.addEventListener('change', () => {
  scheduleDrawLines();
});

buildTreeDom();
syncView();
resizeObserver.observe(stageEl);

if (document.fonts?.ready) {
  document.fonts.ready.then(() => {
    scheduleDrawLines();
  });
}
