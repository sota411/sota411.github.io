import { CAREER_TREE } from './mycareer-data.js';

const COL_GAP = 80;
const ROW_GAP = 16;
const BRANCH_GAP = 36;
const WORLD_PADDING = 128;
const FIT_MARGIN = 40;
const MIN_SCALE = 0.25;
const MAX_SCALE = 2.0;

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICON_PATHS = {
  minus: ['M5 12h14'],
  chevronRight: ['m9 18 6-6-6-6'],
  arrowRight: ['M5 12h14', 'm12 5 7 7-7 7'],
  arrowUpRight: ['M7 17 17 7', 'M7 7h10v10'],
  copy: [
    'M9 9h10v10H9z',
    'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  ],
  check: ['M20 6 9 17l-5-5'],
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileMedia = window.matchMedia('(max-width: 960px)');

const workspaceEl = document.querySelector('#workspace');
const viewportEl = document.querySelector('#map-viewport');
const worldEl = document.querySelector('#map-world');
const edgesSvg = document.querySelector('#map-edges');
const nodesLayer = document.querySelector('#map-nodes');
const detailBackdrop = document.querySelector('#detail-backdrop');
const detailPanel = document.querySelector('#detail-panel');
const detailBreadcrumbs = document.querySelector('#detail-breadcrumbs');
const detailBody = document.querySelector('#detail-body');
const detailCloseBtn = document.querySelector('#detail-close');
const panelToggleBtn = document.querySelector('#panel-toggle');
const searchInput = document.querySelector('#search-input');
const searchClearBtn = document.querySelector('#search-clear');
const searchStatusEl = document.querySelector('#search-status');
const searchEmptyEl = document.querySelector('#search-empty');
const searchEmptyResetBtn = document.querySelector('#search-empty-reset');
const overviewBtn = document.querySelector('#btn-collapse-overview');
const expandAllBtn = document.querySelector('#btn-expand-all');
const zoomOutBtn = document.querySelector('#zoom-out');
const zoomResetBtn = document.querySelector('#zoom-reset');
const zoomInBtn = document.querySelector('#zoom-in');
const fitViewBtn = document.querySelector('#fit-view');
const focusSelectedBtn = document.querySelector('#focus-selected');

const nodeMap = new Map();
const parentMap = new Map();
const depthMap = new Map();
const sideMap = new Map();
const searchTextMap = new Map();
const allNodeIds = [];

function createSvgIcon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ui-icon');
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

function extractSearchableText(node) {
  const chunks = [node.label];
  if (node.copyText?.text) chunks.push(node.copyText.text);
  if (Array.isArray(node.sections)) {
    for (const sec of node.sections) {
      if (sec.title) chunks.push(sec.title);
      if (sec.text) chunks.push(sec.text);
      if (Array.isArray(sec.items)) {
        for (const item of sec.items) {
          if (typeof item === 'string') {
            chunks.push(item);
          } else if (item && typeof item === 'object') {
            chunks.push(item.label || '', item.value || '');
          }
        }
      }
    }
  }
  return chunks.join(' ').toLowerCase();
}

function indexTree(node, parentId, depth, inheritedSide) {
  const side = depth === 0 ? 'center' : node.side || inheritedSide;
  nodeMap.set(node.id, node);
  parentMap.set(node.id, parentId);
  depthMap.set(node.id, depth);
  sideMap.set(node.id, side);
  searchTextMap.set(node.id, extractSearchableText(node));
  allNodeIds.push(node.id);

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      indexTree(child, node.id, depth + 1, side);
    }
  }
}

indexTree(CAREER_TREE, null, 0, 'center');

function getDefaultExpandedIds() {
  const expanded = new Set(['root']);
  for (const branch of CAREER_TREE.children || []) {
    expanded.add(branch.id);
  }
  return expanded;
}

function getAllExpandableIds() {
  const expanded = new Set();
  for (const id of allNodeIds) {
    const node = nodeMap.get(id);
    if (node.children && node.children.length > 0) {
      expanded.add(id);
    }
  }
  return expanded;
}

function getAncestorIds(id) {
  const chain = [];
  let cur = id;
  while (cur) {
    chain.unshift(cur);
    cur = parentMap.get(cur) || null;
  }
  return chain;
}

function expandAncestors(id, targetSet) {
  let cur = parentMap.get(id) || null;
  while (cur) {
    targetSet.add(cur);
    cur = parentMap.get(cur) || null;
  }
}

const initialHashId = decodeURIComponent(window.location.hash.replace(/^#/, ''));
const initialSelectedId = nodeMap.has(initialHashId) ? initialHashId : 'root';

const state = {
  expandedIds: getDefaultExpandedIds(),
  selectedId: initialSelectedId,
  searchQuery: '',
  matchedIds: new Set(),
  panelOpen: !mobileMedia.matches || Boolean(initialHashId && nodeMap.has(initialHashId)),
  userMovedCamera: false,
  view: { x: 0, y: 0, scale: 1 },
  positions: new Map(),
  contentBounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  visibleIds: [],
};

if (initialSelectedId !== 'root') {
  expandAncestors(initialSelectedId, state.expandedIds);
}

function createEl(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

function applyPanelState() {
  const isMobile = mobileMedia.matches;
  workspaceEl.classList.toggle('is-panel-closed', !state.panelOpen);
  panelToggleBtn.setAttribute('aria-expanded', String(state.panelOpen));
  detailBackdrop.hidden = !(isMobile && state.panelOpen);
  detailPanel.hidden = !state.panelOpen;
}

function applyViewTransform(animate = false) {
  if (animate && !reducedMotion.matches) {
    worldEl.classList.add('is-animating');
  } else {
    worldEl.classList.remove('is-animating');
  }
  const { x, y, scale } = state.view;
  worldEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  zoomResetBtn.textContent = `${Math.round(scale * 100)}%`;
}

function fitToView(animate = false) {
  const vw = viewportEl.clientWidth;
  const vh = viewportEl.clientHeight;
  if (!vw || !vh) return;

  const { minX, minY, maxX, maxY } = state.contentBounds;
  const contentW = Math.max(200, maxX - minX);
  const contentH = Math.max(160, maxY - minY);

  const availW = Math.max(120, vw - FIT_MARGIN * 2);
  const availH = Math.max(120, vh - FIT_MARGIN * 2);

  let scale = Math.min(availW / contentW, availH / contentH, 1.12);
  scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));

  const x = (vw - contentW * scale) / 2 - minX * scale;
  const y = (vh - contentH * scale) / 2 - minY * scale;

  state.view = { x, y, scale };
  applyViewTransform(animate);
}

function focusNode(id, animate = true) {
  if (!state.positions.has(id)) {
    expandAncestors(id, state.expandedIds);
    renderMap();
  }
  const pos = state.positions.get(id);
  const vw = viewportEl.clientWidth;
  const vh = viewportEl.clientHeight;
  if (!pos || !vw || !vh) return;

  let scale = state.view.scale;
  if (scale < 0.72) {
    scale = 0.88;
  }

  const centerX = pos.x + pos.width / 2;
  const centerY = pos.y + pos.height / 2;

  state.view = {
    x: vw / 2 - centerX * scale,
    y: vh / 2 - centerY * scale,
    scale,
  };
  state.userMovedCamera = true;
  applyViewTransform(animate);
}

function zoomAt(clientX, clientY, factor) {
  const rect = viewportEl.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;

  const oldScale = state.view.scale;
  const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, oldScale * factor));
  if (nextScale === oldScale) return;

  const worldX = (mx - state.view.x) / oldScale;
  const worldY = (my - state.view.y) / oldScale;

  state.view = {
    x: mx - worldX * nextScale,
    y: my - worldY * nextScale,
    scale: nextScale,
  };
  state.userMovedCamera = true;
  applyViewTransform(false);
}

function getVisibleChildren(node) {
  if (!node.children || node.children.length === 0) return [];
  if (!state.expandedIds.has(node.id)) return [];
  return node.children;
}

function buildNodeElement(node, depth, side, activeChain) {
  const wrap = createEl('div', `node-wrap depth-${Math.min(depth, 3)} side-${side}`);
  wrap.dataset.id = node.id;
  wrap.setAttribute('role', 'treeitem');
  wrap.setAttribute('aria-level', String(depth + 1));

  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isExpanded = state.expandedIds.has(node.id);
  if (hasChildren) {
    wrap.setAttribute('aria-expanded', String(isExpanded));
  }
  wrap.setAttribute('aria-selected', String(node.id === state.selectedId));

  if (node.id === state.selectedId) wrap.classList.add('is-selected');
  if (activeChain.has(node.id)) wrap.classList.add('is-active-path');

  const matchesSearch = state.matchedIds.has(node.id);
  const hasSearch = state.searchQuery.length > 0;
  if (matchesSearch) wrap.classList.add('is-match');
  if (hasSearch && !matchesSearch) wrap.classList.add('is-dimmed');

  const card = createEl('button', 'node-card');
  card.type = 'button';
  card.dataset.nodeBtn = node.id;
  card.append(createEl('span', 'node-title', node.label));

  card.addEventListener('click', (event) => {
    if (suppressNextClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressNextClick = false;
      return;
    }
    selectNode(node.id, { openPanel: true });
  });

  wrap.append(card);

  if (hasChildren && depth > 0) {
    const toggle = createEl('button', 'node-toggle');
    toggle.type = 'button';
    if (isExpanded) {
      toggle.append(createSvgIcon('minus'));
    } else {
      toggle.textContent = String(node.children.length);
    }
    toggle.setAttribute(
      'aria-label',
      `${node.label}の下位項目を${isExpanded ? '閉じる' : '開く'}（${node.children.length}件）`,
    );
    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleExpand(node.id);
    });
    wrap.append(toggle);
  }

  return wrap;
}

function measureSubtree(node, elMap) {
  const el = elMap.get(node.id);
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  const visibleChildren = getVisibleChildren(node);
  const childTrees = visibleChildren.map((child) => measureSubtree(child, elMap));

  let subtreeHeight = height;
  if (childTrees.length > 0) {
    const gap = node.id === 'root' ? BRANCH_GAP : ROW_GAP;
    const childrenSum =
      childTrees.reduce((sum, item) => sum + item.subtreeHeight, 0) +
      gap * (childTrees.length - 1);
    subtreeHeight = Math.max(height, childrenSum);
  }

  return { node, width, height, subtreeHeight, children: childTrees };
}

function placeSubtree(tree, anchorX, centerY, direction, positions) {
  const x = direction === 'right' ? anchorX : anchorX - tree.width;
  const y = centerY - tree.height / 2;

  positions.set(tree.node.id, {
    x,
    y,
    width: tree.width,
    height: tree.height,
  });

  if (tree.children.length === 0) return;

  const childrenTotal =
    tree.children.reduce((sum, item) => sum + item.subtreeHeight, 0) +
    ROW_GAP * (tree.children.length - 1);

  let cursorY = centerY - childrenTotal / 2;
  const nextAnchorX = direction === 'right' ? x + tree.width + COL_GAP : x - COL_GAP;

  for (const childTree of tree.children) {
    const childCenterY = cursorY + childTree.subtreeHeight / 2;
    placeSubtree(childTree, nextAnchorX, childCenterY, direction, positions);
    cursorY += childTree.subtreeHeight + ROW_GAP;
  }
}

function renderMap() {
  const activeFocusedNodeId = document.activeElement?.dataset?.nodeBtn || null;
  const activeChain = new Set(getAncestorIds(state.selectedId));
  const elMap = new Map();
  const visibleList = [];
  const fragment = document.createDocumentFragment();

  function collectVisible(node) {
    const depth = depthMap.get(node.id);
    const side = sideMap.get(node.id);
    const el = buildNodeElement(node, depth, side, activeChain);
    elMap.set(node.id, el);
    visibleList.push(node.id);
    fragment.append(el);
    for (const child of getVisibleChildren(node)) {
      collectVisible(child);
    }
  }

  collectVisible(CAREER_TREE);
  nodesLayer.replaceChildren(fragment);

  const rootEl = elMap.get('root');
  const rootWidth = rootEl.offsetWidth;
  const rootHeight = rootEl.offsetHeight;

  const rawPositions = new Map();
  rawPositions.set('root', {
    x: -rootWidth / 2,
    y: -rootHeight / 2,
    width: rootWidth,
    height: rootHeight,
  });

  const visibleBranches = getVisibleChildren(CAREER_TREE);
  const leftTrees = [];
  const rightTrees = [];

  for (const branch of visibleBranches) {
    const measured = measureSubtree(branch, elMap);
    if (sideMap.get(branch.id) === 'left') {
      leftTrees.push(measured);
    } else {
      rightTrees.push(measured);
    }
  }

  const placeSideGroup = (trees, direction) => {
    if (trees.length === 0) return;
    const totalHeight =
      trees.reduce((sum, t) => sum + t.subtreeHeight, 0) + BRANCH_GAP * (trees.length - 1);
    let cursorY = -totalHeight / 2;
    const startAnchorX = direction === 'right' ? rootWidth / 2 + COL_GAP : -rootWidth / 2 - COL_GAP;

    for (const branchTree of trees) {
      const centerY = cursorY + branchTree.subtreeHeight / 2;
      placeSubtree(branchTree, startAnchorX, centerY, direction, rawPositions);
      cursorY += branchTree.subtreeHeight + BRANCH_GAP;
    }
  };

  placeSideGroup(leftTrees, 'left');
  placeSideGroup(rightTrees, 'right');

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [id, pos] of rawPositions) {
    const node = nodeMap.get(id);
    const side = sideMap.get(id);
    const hasToggle = Boolean(node.children && node.children.length > 0 && id !== 'root');
    const leftPad = hasToggle && side === 'left' ? 36 : 0;
    const rightPad = hasToggle && side === 'right' ? 36 : 0;

    if (pos.x - leftPad < minX) minX = pos.x - leftPad;
    if (pos.y < minY) minY = pos.y;
    if (pos.x + pos.width + rightPad > maxX) maxX = pos.x + pos.width + rightPad;
    if (pos.y + pos.height > maxY) maxY = pos.y + pos.height;
  }

  const offsetX = WORLD_PADDING - minX;
  const offsetY = WORLD_PADDING - minY;
  const worldWidth = Math.ceil(maxX - minX + WORLD_PADDING * 2);
  const worldHeight = Math.ceil(maxY - minY + WORLD_PADDING * 2);

  const normalizedPositions = new Map();
  for (const [id, pos] of rawPositions) {
    const nx = pos.x + offsetX;
    const ny = pos.y + offsetY;
    normalizedPositions.set(id, {
      x: nx,
      y: ny,
      width: pos.width,
      height: pos.height,
    });
    const el = elMap.get(id);
    el.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
  }

  state.positions = normalizedPositions;
  state.visibleIds = visibleList;
  state.contentBounds = {
    minX: minX + offsetX,
    minY: minY + offsetY,
    maxX: maxX + offsetX,
    maxY: maxY + offsetY,
  };

  worldEl.style.width = `${worldWidth}px`;
  worldEl.style.height = `${worldHeight}px`;

  edgesSvg.setAttribute('width', String(worldWidth));
  edgesSvg.setAttribute('height', String(worldHeight));
  edgesSvg.setAttribute('viewBox', `0 0 ${worldWidth} ${worldHeight}`);

  const hasSearch = state.searchQuery.length > 0;
  const edgeFrag = document.createDocumentFragment();

  for (const id of visibleList) {
    if (id === 'root') continue;
    const parentId = parentMap.get(id);
    const parentPos = normalizedPositions.get(parentId);
    const childPos = normalizedPositions.get(id);
    if (!parentPos || !childPos) continue;

    const side = sideMap.get(id);
    const y1 = parentPos.y + parentPos.height / 2;
    const y2 = childPos.y + childPos.height / 2;
    const x1 = side === 'right' ? parentPos.x + parentPos.width : parentPos.x;
    const x2 = side === 'right' ? childPos.x : childPos.x + childPos.width;

    const dx = Math.abs(x2 - x1) * 0.5;
    const c1x = side === 'right' ? x1 + dx : x1 - dx;
    const c2x = side === 'right' ? x2 - dx : x2 + dx;

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute(
      'd',
      `M ${x1.toFixed(1)},${y1.toFixed(1)} C ${c1x.toFixed(1)},${y1.toFixed(1)} ${c2x.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
    );
    path.setAttribute('class', 'edge-path');
    path.dataset.edgeTarget = id;

    if (activeChain.has(id) && activeChain.has(parentId)) {
      path.classList.add('is-active');
    }
    if (hasSearch && !state.matchedIds.has(id)) {
      path.classList.add('is-dimmed');
    }

    edgeFrag.append(path);
  }

  edgesSvg.replaceChildren(edgeFrag);

  if (activeFocusedNodeId && elMap.has(activeFocusedNodeId)) {
    elMap.get(activeFocusedNodeId).querySelector('.node-card')?.focus({ preventScroll: true });
  }

  updateExpandControlButtons();
}

function updateExpandControlButtons() {
  const allExpanded = allNodeIds.every((id) => {
    const node = nodeMap.get(id);
    return !node.children || node.children.length === 0 || state.expandedIds.has(id);
  });
  const defaults = getDefaultExpandedIds();
  const isOverview =
    state.expandedIds.size === defaults.size &&
    [...defaults].every((id) => state.expandedIds.has(id));

  overviewBtn.setAttribute('aria-pressed', String(isOverview));
  expandAllBtn.setAttribute('aria-pressed', String(allExpanded));
}

function renderDetail() {
  const node = nodeMap.get(state.selectedId) || CAREER_TREE;
  const ancestors = getAncestorIds(node.id);

  const crumbFrag = document.createDocumentFragment();
  ancestors.forEach((ancestorId, index) => {
    const item = nodeMap.get(ancestorId);
    if (index > 0) {
      const sep = createEl('span', 'crumb-sep');
      sep.append(createSvgIcon('chevronRight'));
      crumbFrag.append(sep);
    }
    if (index === ancestors.length - 1) {
      crumbFrag.append(createEl('span', 'crumb-current', item.label));
    } else {
      const btn = createEl('button', 'crumb-btn', item.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        selectNode(ancestorId, { focus: true });
      });
      crumbFrag.append(btn);
    }
  });
  detailBreadcrumbs.replaceChildren(crumbFrag);

  const frag = document.createDocumentFragment();
  const hero = createEl('div', 'detail-hero');
  hero.append(createEl('h2', 'detail-title', node.label));

  if (node.copyText) {
    const labelText = node.copyText.label || 'コピー';
    const copyBtn = createEl('button', 'copy-button');
    copyBtn.type = 'button';
    const setCopyButtonState = (copied, text) => {
      copyBtn.classList.toggle('is-copied', copied);
      copyBtn.replaceChildren(createSvgIcon(copied ? 'check' : 'copy'), createEl('span', '', text));
    };
    setCopyButtonState(false, labelText);

    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(node.copyText.text);
        setCopyButtonState(true, 'コピーしました');
      } catch {
        setCopyButtonState(false, 'コピーできませんでした');
      }
      window.setTimeout(() => setCopyButtonState(false, labelText), 1800);
    });
    hero.append(copyBtn);
  }

  frag.append(hero);

  if (Array.isArray(node.sections)) {
    for (const sec of node.sections) {
      const block = createEl('section', 'detail-block');
      if (sec.title) {
        block.append(createEl('h3', '', sec.title));
      }

      if (sec.kind === 'quote') {
        block.append(createEl('blockquote', 'detail-quote', sec.text));
      } else if (sec.kind === 'list' && Array.isArray(sec.items)) {
        const listEl = createEl(sec.ordered ? 'ol' : 'ul', 'detail-list');
        for (const text of sec.items) {
          listEl.append(createEl('li', '', text));
        }
        block.append(listEl);
      } else if (sec.text) {
        block.append(createEl('p', '', sec.text));
      }

      frag.append(block);
    }
  }

  if (node.children && node.children.length > 0) {
    const childSec = createEl('section', 'detail-links-section');
    childSec.append(createEl('h3', '', `含まれる項目（${node.children.length}件）`));
    const chips = createEl('div', 'detail-chips');
    for (const child of node.children) {
      const chip = createEl('button', 'jump-chip');
      chip.type = 'button';
      chip.append(createEl('span', '', child.label));
      chip.append(createSvgIcon('arrowRight'));
      chip.addEventListener('click', () => {
        state.expandedIds.add(node.id);
        selectNode(child.id, { focus: true });
      });
      chips.append(chip);
    }
    childSec.append(chips);
    frag.append(childSec);
  }

  if (Array.isArray(node.relatedIds) && node.relatedIds.length > 0) {
    const relItems = node.relatedIds.map((id) => nodeMap.get(id)).filter(Boolean);
    if (relItems.length > 0) {
      const relSec = createEl('section', 'detail-links-section');
      relSec.append(createEl('h3', '', 'つながる項目'));
      const chips = createEl('div', 'detail-chips');
      for (const target of relItems) {
        const chip = createEl('button', 'jump-chip');
        chip.type = 'button';
        chip.append(createEl('span', '', target.label));
        chip.append(createSvgIcon('arrowUpRight'));
        chip.addEventListener('click', () => {
          expandAncestors(target.id, state.expandedIds);
          selectNode(target.id, { focus: true });
        });
        chips.append(chip);
      }
      relSec.append(chips);
      frag.append(relSec);
    }
  }

  detailBody.replaceChildren(frag);
  detailBody.scrollTop = 0;
}

function selectNode(id, { focus = false, openPanel = false } = {}) {
  if (!nodeMap.has(id)) return;
  state.selectedId = id;
  expandAncestors(id, state.expandedIds);

  if (openPanel && !state.panelOpen) {
    state.panelOpen = true;
    applyPanelState();
  }

  const nextHash = `#${encodeURIComponent(id)}`;
  if (window.location.hash !== nextHash) {
    history.replaceState(null, '', nextHash);
  }

  renderMap();
  renderDetail();
  if (focus) {
    focusNode(id, true);
  }
}

function toggleExpand(id) {
  if (state.expandedIds.has(id)) {
    state.expandedIds.delete(id);
  } else {
    state.expandedIds.add(id);
  }
  renderMap();
}

function updateSearch(query, { jumpToFirst = false } = {}) {
  const normalized = query.trim().toLowerCase();
  state.searchQuery = normalized;
  searchClearBtn.hidden = query.length === 0;

  if (!normalized) {
    state.matchedIds = new Set();
    searchStatusEl.textContent = '';
    searchEmptyEl.hidden = true;
    renderMap();
    return;
  }

  const matched = [];
  for (const id of allNodeIds) {
    if (searchTextMap.get(id).includes(normalized)) {
      matched.push(id);
    }
  }

  state.matchedIds = new Set(matched);
  searchStatusEl.textContent = `${matched.length}件`;
  searchEmptyEl.hidden = matched.length > 0;

  if (matched.length > 0) {
    for (const id of matched) {
      expandAncestors(id, state.expandedIds);
    }
    if (jumpToFirst || !state.matchedIds.has(state.selectedId)) {
      state.selectedId = matched[0];
      renderDetail();
      renderMap();
      focusNode(matched[0], jumpToFirst);
      return;
    }
  }

  renderMap();
}

function getNextSiblingId(currentId, delta) {
  const parentId = parentMap.get(currentId);
  if (!parentId) return null;
  const parent = nodeMap.get(parentId);
  const siblings =
    parentId === 'root'
      ? (parent.children || []).filter((c) => sideMap.get(c.id) === sideMap.get(currentId))
      : parent.children || [];
  const idx = siblings.findIndex((c) => c.id === currentId);
  if (idx === -1 || siblings.length <= 1) return null;
  const nextIdx = (idx + delta + siblings.length) % siblings.length;
  return siblings[nextIdx].id;
}

function handleArrowNavigation(key) {
  const currentId = state.selectedId;
  const currentNode = nodeMap.get(currentId);
  const side = sideMap.get(currentId);

  let targetId = null;

  if (key === 'ArrowDown') {
    targetId = getNextSiblingId(currentId, 1);
  } else if (key === 'ArrowUp') {
    targetId = getNextSiblingId(currentId, -1);
  } else if (key === 'ArrowRight') {
    if (currentId === 'root') {
      targetId = (currentNode.children || []).find((c) => sideMap.get(c.id) === 'right')?.id || null;
    } else if (side === 'right') {
      if (currentNode.children && currentNode.children.length > 0) {
        state.expandedIds.add(currentId);
        targetId = currentNode.children[0].id;
      }
    } else {
      targetId = parentMap.get(currentId);
    }
  } else if (key === 'ArrowLeft') {
    if (currentId === 'root') {
      targetId = (currentNode.children || []).find((c) => sideMap.get(c.id) === 'left')?.id || null;
    } else if (side === 'left') {
      if (currentNode.children && currentNode.children.length > 0) {
        state.expandedIds.add(currentId);
        targetId = currentNode.children[0].id;
      }
    } else {
      targetId = parentMap.get(currentId);
    }
  }

  if (targetId && nodeMap.has(targetId)) {
    selectNode(targetId, { focus: true });
    nodesLayer.querySelector(`[data-node-btn="${CSS.escape(targetId)}"]`)?.focus({ preventScroll: true });
  }
}

/* Pointer pan & pinch-zoom */
const pointers = new Map();
let panStart = null;
let pinchStart = null;
let suppressNextClick = false;

viewportEl.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (pointers.size === 1) {
    panStart = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      viewX: state.view.x,
      viewY: state.view.y,
      moved: false,
      startedOnControl: Boolean(event.target.closest('button')),
    };
    pinchStart = null;
  } else if (pointers.size === 2) {
    const [p1, p2] = [...pointers.values()];
    pinchStart = {
      dist: Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1,
      midX: (p1.x + p2.x) / 2,
      midY: (p1.y + p2.y) / 2,
      scale: state.view.scale,
      viewX: state.view.x,
      viewY: state.view.y,
    };
    panStart = null;
    suppressNextClick = true;
  }
});

window.addEventListener('pointermove', (event) => {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (pointers.size === 2 && pinchStart) {
    const [p1, p2] = [...pointers.values()];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    const rect = viewportEl.getBoundingClientRect();

    const nextScale = Math.max(
      MIN_SCALE,
      Math.min(MAX_SCALE, pinchStart.scale * (dist / pinchStart.dist)),
    );
    const localStartX = pinchStart.midX - rect.left;
    const localStartY = pinchStart.midY - rect.top;
    const worldX = (localStartX - pinchStart.viewX) / pinchStart.scale;
    const worldY = (localStartY - pinchStart.viewY) / pinchStart.scale;

    state.view = {
      x: midX - rect.left - worldX * nextScale,
      y: midY - rect.top - worldY * nextScale,
      scale: nextScale,
    };
    state.userMovedCamera = true;
    applyViewTransform(false);
    return;
  }

  if (pointers.size === 1 && panStart && panStart.pointerId === event.pointerId) {
    const dx = event.clientX - panStart.clientX;
    const dy = event.clientY - panStart.clientY;
    if (!panStart.moved && Math.hypot(dx, dy) > 6) {
      panStart.moved = true;
      viewportEl.classList.add('is-panning');
      if (panStart.startedOnControl) {
        suppressNextClick = true;
      }
    }
    if (panStart.moved) {
      state.view.x = panStart.viewX + dx;
      state.view.y = panStart.viewY + dy;
      state.userMovedCamera = true;
      applyViewTransform(false);
    }
  }
});

function endPointer(event) {
  pointers.delete(event.pointerId);
  if (panStart && panStart.pointerId === event.pointerId) {
    if (panStart.moved) {
      window.setTimeout(() => {
        suppressNextClick = false;
      }, 40);
    }
    panStart = null;
    viewportEl.classList.remove('is-panning');
  }
  if (pointers.size < 2) {
    pinchStart = null;
  }
}

window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);

viewportEl.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAt(event.clientX, event.clientY, factor);
  },
  { passive: false },
);

overviewBtn.addEventListener('click', () => {
  state.expandedIds = getDefaultExpandedIds();
  expandAncestors(state.selectedId, state.expandedIds);
  state.userMovedCamera = false;
  renderMap();
  fitToView(true);
});

expandAllBtn.addEventListener('click', () => {
  state.expandedIds = getAllExpandableIds();
  state.userMovedCamera = false;
  renderMap();
  fitToView(true);
});

searchInput.addEventListener('input', () => {
  updateSearch(searchInput.value, { jumpToFirst: false });
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && state.matchedIds.size > 0) {
    event.preventDefault();
    const list = [...state.matchedIds];
    const currentIndex = list.indexOf(state.selectedId);
    const nextId = list[(currentIndex + 1) % list.length];
    selectNode(nextId, { focus: true });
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

panelToggleBtn.addEventListener('click', () => {
  state.panelOpen = !state.panelOpen;
  applyPanelState();
  if (!state.userMovedCamera) {
    requestAnimationFrame(() => fitToView(false));
  }
});

detailCloseBtn.addEventListener('click', () => {
  state.panelOpen = false;
  applyPanelState();
  if (!state.userMovedCamera) {
    requestAnimationFrame(() => fitToView(false));
  }
});

detailBackdrop.addEventListener('click', () => {
  state.panelOpen = false;
  applyPanelState();
});

zoomOutBtn.addEventListener('click', () => {
  const rect = viewportEl.getBoundingClientRect();
  zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / 1.2);
});

zoomInBtn.addEventListener('click', () => {
  const rect = viewportEl.getBoundingClientRect();
  zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1.2);
});

zoomResetBtn.addEventListener('click', () => {
  const rect = viewportEl.getBoundingClientRect();
  zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / state.view.scale);
});

fitViewBtn.addEventListener('click', () => {
  state.userMovedCamera = false;
  fitToView(true);
});

focusSelectedBtn.addEventListener('click', () => {
  focusNode(state.selectedId, true);
});

document.addEventListener('keydown', (event) => {
  const inInput =
    document.activeElement &&
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);

  if (event.key === 'Escape') {
    if (mobileMedia.matches && state.panelOpen) {
      state.panelOpen = false;
      applyPanelState();
      return;
    }
    if (!inInput && state.searchQuery) {
      searchInput.value = '';
      updateSearch('');
    }
    return;
  }

  if (inInput) return;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    const insideMap = viewportEl.contains(document.activeElement) || document.activeElement === document.body;
    if (insideMap) {
      event.preventDefault();
      handleArrowNavigation(event.key);
    }
  } else if (event.key === '+' || event.key === '=') {
    const rect = viewportEl.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1.18);
  } else if (event.key === '-' || event.key === '_') {
    const rect = viewportEl.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / 1.18);
  } else if (event.key === '0') {
    state.userMovedCamera = false;
    fitToView(true);
  }
});

let resizeTimer = null;
const resizeObserver = new ResizeObserver(() => {
  if (resizeTimer) cancelAnimationFrame(resizeTimer);
  resizeTimer = requestAnimationFrame(() => {
    if (!state.userMovedCamera) {
      fitToView(false);
    }
  });
});

mobileMedia.addEventListener('change', (event) => {
  state.panelOpen = !event.matches;
  applyPanelState();
  if (!state.userMovedCamera) {
    requestAnimationFrame(() => fitToView(false));
  }
});

/* Initial mount */
applyPanelState();
renderMap();
renderDetail();
fitToView(false);
resizeObserver.observe(viewportEl);

if (document.fonts?.ready) {
  document.fonts.ready.then(() => {
    renderMap();
    if (!state.userMovedCamera) {
      fitToView(false);
    }
  });
}
