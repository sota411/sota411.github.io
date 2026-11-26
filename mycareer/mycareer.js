import { CAREER_META, CAREER_TREE } from './mycareer-data.js';

const STORAGE_KEY = 'mycareer-tree-v1';
const SVG_NS = 'http://www.w3.org/2000/svg';
const ICON_PATHS = {
  copy: [
    'M9 9h10v10H9z',
    'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  ],
  check: ['M20 6 9 17l-5-5'],
  chevronRight: ['m9 18 6-6-6-6'],
  chevronDown: ['m6 9 6 6 6-6'],
  plus: ['M12 5v14', 'M5 12h14'],
  edit: [
    'M12 20h9',
    'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z',
  ],
};

const EDITABLE_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function computeIsEditableHost() {
  try {
    const hostname = (window.location.hostname || '').toLowerCase();
    if (!EDITABLE_HOSTNAMES.has(hostname)) {
      return false;
    }
    const params = new URLSearchParams(window.location.search);
    return params.get('readonly') !== '1';
  } catch {
    return false;
  }
}

const IS_EDITABLE = computeIsEditableHost();

const desktopMedia = window.matchMedia('(min-width: 64em)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const toolbarEl = document.querySelector('.toolbar');
const btnOverview = document.querySelector('#btn-overview');
const btnExpandAll = document.querySelector('#btn-expand-all');
const btnCollapseAll = document.querySelector('#btn-collapse-all');
const searchInput = document.querySelector('#search-input');
const searchClearBtn = document.querySelector('#search-clear');
const searchNavEl = document.querySelector('#search-nav');
const searchStatusEl = document.querySelector('#search-status');
const searchPrevBtn = document.querySelector('#search-prev');
const searchNextBtn = document.querySelector('#search-next');
const searchEmptyEl = document.querySelector('#search-empty');
const searchEmptyResetBtn = document.querySelector('#search-empty-reset');
const btnDataModal = document.querySelector('#btn-data-modal');
const undoBannerEl = document.querySelector('#undo-banner');
const undoMessageEl = document.querySelector('#undo-message');
const btnUndo = document.querySelector('#btn-undo');
const btnUndoDismiss = document.querySelector('#btn-undo-dismiss');

const stageEl = document.querySelector('#tree-stage');
const innerEl = document.querySelector('#tree-inner');
const linesSvg = document.querySelector('#tree-lines');
const canvasEl = document.querySelector('#tree-canvas');

const editorDialog = document.querySelector('#node-editor-dialog');
const editorDialogTitle = document.querySelector('#editor-dialog-title');
const btnEditorClose = document.querySelector('#btn-editor-close');
const editorForm = document.querySelector('#node-editor-form');
const editorLabelInput = document.querySelector('#editor-label');
const editorParagraphsInput = document.querySelector('#editor-paragraphs');
const editorQuoteInput = document.querySelector('#editor-quote');
const editorErrorEl = document.querySelector('#editor-error');
const editorSecondaryActions = document.querySelector('#editor-secondary-actions');
const btnMoveUp = document.querySelector('#btn-move-up');
const btnMoveDown = document.querySelector('#btn-move-down');
const btnDeleteTrigger = document.querySelector('#btn-delete-trigger');
const editorDeleteConfirm = document.querySelector('#editor-delete-confirm');
const editorDeleteMessage = document.querySelector('#editor-delete-message');
const btnDeleteExecute = document.querySelector('#btn-delete-execute');
const btnDeleteCancel = document.querySelector('#btn-delete-cancel');
const btnEditorCancel = document.querySelector('#btn-editor-cancel');
const btnEditorSubmit = document.querySelector('#btn-editor-submit');

const dataDialog = document.querySelector('#data-dialog');
const btnDataClose = document.querySelector('#btn-data-close');
const dataStatusText = document.querySelector('#data-status-text');
const btnExportJs = document.querySelector('#btn-export-js');
const btnCopyJs = document.querySelector('#btn-copy-js');
const btnExportJson = document.querySelector('#btn-export-json');
const btnImportTrigger = document.querySelector('#btn-import-trigger');
const importFileInput = document.querySelector('#import-file-input');
const btnResetTrigger = document.querySelector('#btn-reset-trigger');
const dataResetConfirm = document.querySelector('#data-reset-confirm');
const btnResetExecute = document.querySelector('#btn-reset-execute');
const btnResetCancel = document.querySelector('#btn-reset-cancel');
const dataFeedbackEl = document.querySelector('#data-feedback');

let nodeMap = new Map();
let parentMap = new Map();
let parentChildPairs = [];
let searchTextMap = new Map();
let descendantMap = new Map();
let allNodeIds = [];

const rowElMap = new Map();
const nodeElMap = new Map();
const bodyElMap = new Map();
const childrenWrapElMap = new Map();
const toggleBtnMap = new Map();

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

function generateNodeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `node-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `node-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeNode(raw, seenIds = new Set()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('ノードのデータ形式が正しくありません。');
  }
  const label = typeof raw.label === 'string' ? raw.label.trim() : '';
  if (!label) {
    throw new Error('見出しが空のノードがあります。');
  }

  let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateNodeId();
  while (seenIds.has(id)) {
    id = generateNodeId();
  }
  seenIds.add(id);

  const normalized = { id, label };

  if (Array.isArray(raw.paragraphs)) {
    const paragraphs = raw.paragraphs
      .filter((p) => typeof p === 'string')
      .map((p) => p.trim())
      .filter(Boolean);
    if (paragraphs.length > 0) {
      normalized.paragraphs = paragraphs;
    }
  }

  if (typeof raw.quote === 'string' && raw.quote.trim()) {
    normalized.quote = raw.quote.trim();
  }

  if (typeof raw.copyText === 'string' && raw.copyText.trim()) {
    normalized.copyText = raw.copyText.trim();
  }

  if (Array.isArray(raw.children) && raw.children.length > 0) {
    normalized.children = raw.children.map((child) => normalizeNode(child, seenIds));
  }

  return normalized;
}

function cloneNode(node) {
  return normalizeNode(node, new Set());
}

function hasNodeBody(node) {
  return Boolean(
    (Array.isArray(node.paragraphs) && node.paragraphs.length > 0) ||
      (typeof node.quote === 'string' && node.quote.trim().length > 0),
  );
}

function hasNodeChildren(node) {
  return Boolean(Array.isArray(node.children) && node.children.length > 0);
}

function isNodeExpandable(node) {
  return hasNodeChildren(node) || hasNodeBody(node);
}

function getInitialCollapsedIds(tree) {
  const collapsed = new Set();
  const walk = (node, depth) => {
    const keepExpanded = depth === 0 || (depth === 1 && hasNodeChildren(node));
    if (!keepExpanded && isNodeExpandable(node)) {
      collapsed.add(node.id);
    }
    for (const child of node.children || []) {
      walk(child, depth + 1);
    }
  };
  walk(tree, 0);
  return collapsed;
}

function loadTreeFromStorage() {
  if (!IS_EDITABLE) {
    return { tree: cloneNode(CAREER_TREE), hasLocalEdits: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { tree: cloneNode(CAREER_TREE), hasLocalEdits: false };
    }
    const parsed = JSON.parse(raw);
    const tree = normalizeNode(parsed, new Set());
    return { tree, hasLocalEdits: true };
  } catch {
    return { tree: cloneNode(CAREER_TREE), hasLocalEdits: false };
  }
}

const initialData = loadTreeFromStorage();

const state = {
  tree: initialData.tree,
  hasLocalEdits: initialData.hasLocalEdits,
  collapsedIds: getInitialCollapsedIds(initialData.tree),
  selectedId: null,
  hoveredId: null,
  focusedId: null,
  searchQuery: '',
  searchHitIndex: -1,
  matchedIds: new Set(),
  directAndDescendantVisibleIds: new Set(),
  searchExpandedIds: new Set(),
  editorContext: null,
};

const MAX_UNDO = 20;
const undoStack = [];

function createSnapshot() {
  return {
    tree: cloneNode(state.tree),
    hasLocalEdits: state.hasLocalEdits,
    collapsedIds: new Set(state.collapsedIds),
    selectedId: state.selectedId,
  };
}

function showUndoBanner(message) {
  undoMessageEl.textContent = message;
  undoBannerEl.hidden = false;
}

function hideUndoBanner() {
  undoBannerEl.hidden = true;
  undoMessageEl.textContent = '';
}

function pushUndoSnapshot(message) {
  if (!IS_EDITABLE) return;
  undoStack.push({ message, snapshot: createSnapshot() });
  if (undoStack.length > MAX_UNDO) {
    undoStack.shift();
  }
  showUndoBanner(message);
}

function performUndo() {
  if (!IS_EDITABLE) return;
  const entry = undoStack.pop();
  if (!entry) return;
  const { snapshot } = entry;
  state.tree = cloneNode(snapshot.tree);
  state.hasLocalEdits = snapshot.hasLocalEdits;
  state.collapsedIds = new Set(snapshot.collapsedIds);
  state.selectedId = snapshot.selectedId;

  try {
    if (state.hasLocalEdits) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tree));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures
  }

  renderTree();
  if (state.searchQuery) {
    computeSearchState();
  }
  syncView();
  if (dataDialog.open) {
    updateDataDialogStatus();
  }

  if (undoStack.length > 0) {
    const nextTop = undoStack[undoStack.length - 1];
    showUndoBanner(`操作を取り消しました（残り${undoStack.length}件: ${nextTop.message}）`);
  } else {
    hideUndoBanner();
  }
}

function saveTreeToStorage() {
  if (!IS_EDITABLE) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tree));
    state.hasLocalEdits = true;
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function rebuildIndexes() {
  nodeMap = new Map();
  parentMap = new Map();
  parentChildPairs = [];
  searchTextMap = new Map();
  descendantMap = new Map();
  allNodeIds = [];

  const indexNode = (node, parentId) => {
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

    const descendants = [];
    for (const child of node.children || []) {
      descendants.push(child.id, ...indexNode(child, node.id));
    }
    descendantMap.set(node.id, descendants);
    return descendants;
  };

  indexNode(state.tree, null);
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

function collectSubtreeIds(node, result = []) {
  result.push(node.id);
  for (const child of node.children || []) {
    collectSubtreeIds(child, result);
  }
  return result;
}

function isNodeExpanded(id) {
  const node = nodeMap.get(id);
  if (!node || !isNodeExpandable(node)) return false;
  if (state.searchQuery) return state.searchExpandedIds.has(id);
  return !state.collapsedIds.has(id);
}

function attachCopyHandler(btn, textToCopy, label) {
  const setButtonState = (copied) => {
    btn.classList.toggle('is-copied', copied);
    btn.replaceChildren(createSvgIcon(copied ? 'check' : 'copy'));
    const statusLabel = copied ? 'コピーしました' : `${label}をコピー`;
    btn.setAttribute('aria-label', statusLabel);
    btn.setAttribute('title', copied ? 'コピーしました' : 'コピー');
  };
  setButtonState(false);

  let timer = null;
  btn.addEventListener('click', async (event) => {
    event.stopPropagation();
    if (timer) window.clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(textToCopy);
      setButtonState(true);
    } catch {
      btn.setAttribute('title', 'コピーできませんでした');
    }
    timer = window.setTimeout(() => setButtonState(false), 1800);
  });
}

function createActionIconButton(iconName, label, title, dataAttr, nodeId) {
  const btn = createEl('button', 'icon-btn');
  btn.type = 'button';
  btn.append(createSvgIcon(iconName));
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', title);
  btn.dataset[dataAttr] = nodeId;
  return btn;
}

function buildNodeRow(node, depth) {
  const isRoot = node.id === state.tree.id;
  const hasChildren = hasNodeChildren(node);
  const hasBody = hasNodeBody(node);
  const expandable = hasChildren || hasBody;

  const row = createEl('div', 'tree-row');
  row.dataset.rowId = node.id;
  row.dataset.depth = String(depth);
  rowElMap.set(node.id, row);

  const nodeEl = createEl('article', 'tree-node');
  nodeEl.dataset.nodeId = node.id;
  nodeEl.dataset.depth = String(depth);
  if (isRoot) nodeEl.classList.add('is-root');
  nodeEl.classList.add(hasChildren ? 'has-children' : 'is-leaf-node');
  if (hasBody) nodeEl.classList.add('has-body');
  nodeEl.classList.add(expandable ? 'is-expandable' : 'is-static');
  nodeElMap.set(node.id, nodeEl);

  const head = createEl('div', 'node-head');

  if (expandable) {
    const toggleBtn = createEl('button', 'node-toggle');
    toggleBtn.type = 'button';
    toggleBtn.dataset.toggleId = node.id;
    const chevronWrap = createEl('span', 'node-chevron-wrap');
    chevronWrap.append(createSvgIcon(hasChildren ? 'chevronRight' : 'chevronDown', 'ui-icon node-chevron'));
    const labelSpan = createEl('span', 'node-label', node.label);
    toggleBtn.append(chevronWrap, labelSpan);
    head.append(toggleBtn);
    toggleBtnMap.set(node.id, toggleBtn);

    toggleBtn.addEventListener('click', () => {
      toggleNodeExpanded(node.id);
    });
    toggleBtn.addEventListener('focus', () => {
      state.focusedId = node.id;
      syncActiveAndDraw();
    });
    toggleBtn.addEventListener('blur', () => {
      if (state.focusedId === node.id) {
        state.focusedId = null;
        syncActiveAndDraw();
      }
    });
  } else {
    const staticTitle = createEl('div', 'node-title-static');
    staticTitle.tabIndex = -1;
    staticTitle.append(createEl('span', 'node-label', node.label));
    head.append(staticTitle);
  }

  const textToCopy = node.copyText || node.quote || '';
  if (textToCopy) {
    const copyBtn = createEl('button', 'icon-btn copy-btn');
    copyBtn.type = 'button';
    copyBtn.dataset.copyId = node.id;
    attachCopyHandler(copyBtn, textToCopy, node.label);
    copyBtn.addEventListener('focus', () => {
      state.focusedId = node.id;
      syncActiveAndDraw();
    });
    copyBtn.addEventListener('blur', () => {
      if (state.focusedId === node.id) {
        state.focusedId = null;
        syncActiveAndDraw();
      }
    });
    head.append(copyBtn);
  }

  if (IS_EDITABLE) {
    const actions = createEl('div', 'node-actions');

    const addBtn = createActionIconButton(
      'plus',
      `「${node.label}」に子ブランチを追加`,
      '子ブランチを追加',
      'addChildId',
      node.id,
    );
    addBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      openCreateDialog(node.id, addBtn);
    });

    const editBtn = createActionIconButton(
      'edit',
      `「${node.label}」を編集`,
      '編集',
      'editId',
      node.id,
    );
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      openEditDialog(node.id, editBtn);
    });

    for (const actionBtn of [addBtn, editBtn]) {
      actionBtn.addEventListener('focus', () => {
        state.focusedId = node.id;
        syncActiveAndDraw();
      });
      actionBtn.addEventListener('blur', () => {
        if (state.focusedId === node.id) {
          state.focusedId = null;
          syncActiveAndDraw();
        }
      });
    }

    actions.append(addBtn, editBtn);
    head.append(actions);
  }
  nodeEl.append(head);

  if (hasBody) {
    const body = createEl('div', 'node-body');
    if (Array.isArray(node.paragraphs)) {
      for (const text of node.paragraphs) {
        body.append(createEl('p', '', text));
      }
    }
    if (node.quote) {
      body.append(createEl('blockquote', 'node-quote', node.quote));
    }
    bodyElMap.set(node.id, body);
    nodeEl.append(body);
  }

  nodeEl.addEventListener('mouseenter', () => {
    state.hoveredId = node.id;
    syncActiveAndDraw();
  });
  nodeEl.addEventListener('mouseleave', () => {
    if (state.hoveredId === node.id) {
      state.hoveredId = null;
      syncActiveAndDraw();
    }
  });

  row.append(nodeEl);

  if (hasChildren) {
    const childrenWrap = createEl('div', 'tree-children');
    for (const child of node.children) {
      childrenWrap.append(buildNodeRow(child, depth + 1));
    }
    childrenWrapElMap.set(node.id, childrenWrap);
    row.append(childrenWrap);
  }

  return row;
}

function renderTree() {
  rebuildIndexes();
  rowElMap.clear();
  nodeElMap.clear();
  bodyElMap.clear();
  childrenWrapElMap.clear();
  toggleBtnMap.clear();

  const rootRow = buildNodeRow(state.tree, 0);
  canvasEl.replaceChildren(rootRow);
}

function getActiveChain() {
  const activeId = state.hoveredId || state.focusedId || state.selectedId;
  if (!activeId || !nodeMap.has(activeId)) return new Set();
  return new Set(getAncestorIds(activeId));
}

function toggleNodeExpanded(id) {
  const node = nodeMap.get(id);
  if (!node || !isNodeExpandable(node)) return;

  if (state.searchQuery) {
    if (state.searchExpandedIds.has(id)) {
      state.searchExpandedIds.delete(id);
    } else {
      state.searchExpandedIds.add(id);
    }
  } else if (state.collapsedIds.has(id)) {
    state.collapsedIds.delete(id);
  } else {
    state.collapsedIds.add(id);
  }

  state.selectedId = id;
  syncView();
  if (state.searchQuery) {
    syncSearchNav();
  }
}

function syncExpansionStates() {
  let expandableCount = 0;
  let expandedCount = 0;
  const overviewCollapsed = getInitialCollapsedIds(state.tree);
  let isOverviewState = !state.searchQuery;

  for (const id of allNodeIds) {
    const node = nodeMap.get(id);
    const rowEl = rowElMap.get(id);
    const nodeEl = nodeElMap.get(id);
    const bodyEl = bodyElMap.get(id);
    const childrenWrapEl = childrenWrapElMap.get(id);
    const toggleBtn = toggleBtnMap.get(id);
    if (!node || !rowEl || !nodeEl) continue;

    const expandable = isNodeExpandable(node);
    const expanded = isNodeExpanded(id);

    if (expandable) {
      expandableCount += 1;
      if (expanded) expandedCount += 1;
      if (expanded === overviewCollapsed.has(id)) {
        isOverviewState = false;
      }
    }

    nodeEl.classList.toggle('is-expanded', expandable && expanded);
    nodeEl.classList.toggle('is-collapsed', expandable && !expanded);

    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(expanded));
    }

    if (bodyEl) {
      bodyEl.hidden = !expanded;
    }

    const showChildren = hasNodeChildren(node) && expanded;
    rowEl.classList.toggle('has-visible-children', showChildren);
    if (childrenWrapEl) {
      childrenWrapEl.hidden = !showChildren;
    }
  }

  const allExpanded = expandableCount > 0 && expandedCount === expandableCount;
  const allCollapsed = expandableCount > 0 && expandedCount === 0;
  btnOverview.setAttribute('aria-pressed', String(isOverviewState && expandableCount > 0 && !allExpanded && !allCollapsed));
  btnExpandAll.setAttribute('aria-pressed', String(allExpanded));
  btnCollapseAll.setAttribute('aria-pressed', String(allCollapsed));
  btnDataModal.classList.toggle('has-local-edits', state.hasLocalEdits);
  const dataLabel = state.hasLocalEdits ? 'データ（このブラウザに編集あり）' : 'データの保存と書き出し';
  btnDataModal.setAttribute('aria-label', dataLabel);
  btnDataModal.setAttribute('title', dataLabel);
}

function syncActiveClasses() {
  const activeChain = getActiveChain();
  const hasSearch = state.searchQuery.length > 0;

  for (const id of allNodeIds) {
    const nodeEl = nodeElMap.get(id);
    if (!nodeEl) continue;
    nodeEl.classList.toggle('is-active', activeChain.has(id));
    nodeEl.classList.toggle('is-selected', id === state.selectedId);

    if (id !== state.tree.id) {
      const matched = state.matchedIds.has(id);
      const visible = state.directAndDescendantVisibleIds.has(id);
      nodeEl.classList.toggle('is-match', hasSearch && matched);
      nodeEl.classList.toggle('is-dimmed', hasSearch && !visible);
    } else {
      nodeEl.classList.remove('is-match', 'is-dimmed');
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

function updateStageScrollShadows() {
  if (!desktopMedia.matches) {
    stageEl.classList.remove('has-scroll-left', 'has-scroll-right');
    return;
  }
  const maxScroll = stageEl.scrollWidth - stageEl.clientWidth;
  if (maxScroll <= 2) {
    stageEl.classList.remove('has-scroll-left', 'has-scroll-right');
    return;
  }
  stageEl.classList.toggle('has-scroll-left', stageEl.scrollLeft > 2);
  stageEl.classList.toggle('has-scroll-right', stageEl.scrollLeft < maxScroll - 2);
}

function getConnectorAnchorY(el, rect, baseRect) {
  const chevronWrap = el.querySelector('.node-chevron-wrap');
  if (chevronWrap && chevronWrap.offsetParent !== null) {
    const cr = chevronWrap.getBoundingClientRect();
    return cr.top - baseRect.top + cr.height / 2;
  }
  const fs = parseFloat(getComputedStyle(el).fontSize) || 14;
  return rect.top - baseRect.top + Math.min(rect.height / 2, fs * 1.5);
}

function drawLines() {
  if (!desktopMedia.matches) {
    linesSvg.replaceChildren();
    linesSvg.removeAttribute('width');
    linesSvg.removeAttribute('height');
    linesSvg.removeAttribute('viewBox');
    updateStageScrollShadows();
    return;
  }

  // Reset prior SVG dimensions before measuring so narrower viewports shrink cleanly
  linesSvg.setAttribute('width', '0');
  linesSvg.setAttribute('height', '0');

  const baseRect = innerEl.getBoundingClientRect();
  const width = Math.ceil(Math.max(innerEl.clientWidth, canvasEl.scrollWidth));
  const height = Math.ceil(Math.max(innerEl.clientHeight, canvasEl.scrollHeight));
  if (!width || !height) {
    updateStageScrollShadows();
    return;
  }

  linesSvg.setAttribute('width', String(width));
  linesSvg.setAttribute('height', String(height));
  linesSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const activeChain = getActiveChain();
  const hasSearch = state.searchQuery.length > 0;
  const basePaths = [];
  const activePaths = [];

  for (const [parentId, childId] of parentChildPairs) {
    if (!isNodeExpanded(parentId)) continue;
    const pEl = nodeElMap.get(parentId);
    const cEl = nodeElMap.get(childId);
    if (!pEl || !cEl || pEl.offsetParent === null || cEl.offsetParent === null) continue;

    const pRect = pEl.getBoundingClientRect();
    const cRect = cEl.getBoundingClientRect();
    if (pRect.width <= 0 || cRect.width <= 0) continue;

    const x1 = pRect.right - baseRect.left;
    const y1 = getConnectorAnchorY(pEl, pRect, baseRect);
    const x2 = cRect.left - baseRect.left;
    const y2 = getConnectorAnchorY(cEl, cRect, baseRect);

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
      if (hasSearch && !state.directAndDescendantVisibleIds.has(childId)) {
        path.classList.add('is-dimmed');
      }
      basePaths.push(path);
    }
  }

  linesSvg.replaceChildren(...basePaths, ...activePaths);
  updateStageScrollShadows();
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
  syncExpansionStates();
  syncActiveClasses();
  scheduleDrawLines();
}

function syncSearchNav(orderedHits = allNodeIds.filter((id) => state.matchedIds.has(id))) {
  if (!state.searchQuery) {
    searchNavEl.hidden = true;
    searchStatusEl.textContent = '';
    searchPrevBtn.hidden = true;
    searchNextBtn.hidden = true;
    state.searchHitIndex = -1;
    return;
  }

  searchNavEl.hidden = false;
  if (orderedHits.length === 0) {
    searchStatusEl.textContent = '0件';
    searchPrevBtn.hidden = true;
    searchNextBtn.hidden = true;
    state.searchHitIndex = -1;
    return;
  }

  searchPrevBtn.hidden = false;
  searchNextBtn.hidden = false;
  searchPrevBtn.disabled = orderedHits.length <= 1;
  searchNextBtn.disabled = orderedHits.length <= 1;

  const idx = orderedHits.indexOf(state.selectedId);
  state.searchHitIndex = idx;
  searchStatusEl.textContent =
    idx >= 0 ? `${idx + 1} / ${orderedHits.length}件` : `${orderedHits.length}件`;
}

function computeSearchState() {
  if (!state.searchQuery) {
    state.matchedIds = new Set();
    state.directAndDescendantVisibleIds = new Set();
    state.searchExpandedIds = new Set();
    searchEmptyEl.hidden = true;
    syncSearchNav([]);
    return [];
  }

  const matchedIds = new Set();
  const visibleIds = new Set();
  const expandedIds = new Set();

  for (const id of allNodeIds) {
    if (id === state.tree.id) continue;
    const text = searchTextMap.get(id) || '';
    if (text.includes(state.searchQuery)) {
      matchedIds.add(id);
      visibleIds.add(id);

      const ancestors = getAncestorIds(id);
      for (const ancestorId of ancestors) {
        visibleIds.add(ancestorId);
        if (ancestorId !== id) {
          expandedIds.add(ancestorId);
        }
      }

      const node = nodeMap.get(id);
      if (node && hasNodeBody(node)) {
        expandedIds.add(id);
      }

      for (const descendantId of descendantMap.get(id) || []) {
        visibleIds.add(descendantId);
      }
    }
  }

  state.matchedIds = matchedIds;
  state.directAndDescendantVisibleIds = visibleIds;
  state.searchExpandedIds = expandedIds;

  const orderedHits = allNodeIds.filter((id) => matchedIds.has(id));
  searchEmptyEl.hidden = orderedHits.length > 0;
  syncSearchNav(orderedHits);
  return orderedHits;
}

function stepSearchHit(step) {
  if (!state.searchQuery) return;
  const hits = allNodeIds.filter((id) => state.matchedIds.has(id));
  if (hits.length === 0) return;

  const currentIdx = hits.indexOf(state.selectedId);
  const nextIdx =
    currentIdx === -1
      ? step >= 0
        ? 0
        : hits.length - 1
      : (currentIdx + step + hits.length) % hits.length;
  const nextId = hits[nextIdx];
  state.searchHitIndex = nextIdx;
  state.selectedId = nextId;

  for (const ancestorId of getAncestorIds(nextId)) {
    if (ancestorId !== nextId) state.searchExpandedIds.add(ancestorId);
  }
  const targetNode = nodeMap.get(nextId);
  if (targetNode && hasNodeBody(targetNode)) {
    state.searchExpandedIds.add(nextId);
  }

  syncView();
  syncSearchNav(hits);
  nodeElMap.get(nextId)?.scrollIntoView({
    behavior: reducedMotion.matches ? 'auto' : 'smooth',
    block: 'center',
    inline: 'nearest',
  });
}

function updateSearch(query, { step = 0 } = {}) {
  const normalized = query.trim().toLowerCase();
  state.searchQuery = normalized;
  searchClearBtn.hidden = query.length === 0;

  const hits = computeSearchState();
  syncView();

  if (step !== 0 && hits.length > 0) {
    stepSearchHit(step);
  }
}

function clearSearch({ focusInput = false } = {}) {
  searchInput.value = '';
  updateSearch('');
  if (focusInput) searchInput.focus();
}

function showOverviewNodes() {
  state.collapsedIds = getInitialCollapsedIds(state.tree);
  if (state.searchQuery) {
    state.searchExpandedIds.clear();
    for (const id of allNodeIds) {
      const node = nodeMap.get(id);
      if (node && isNodeExpandable(node) && !state.collapsedIds.has(id)) {
        state.searchExpandedIds.add(id);
      }
    }
  }
  syncView();
}

function expandAllNodes() {
  state.collapsedIds.clear();
  if (state.searchQuery) {
    for (const id of allNodeIds) {
      if (isNodeExpandable(nodeMap.get(id))) {
        state.searchExpandedIds.add(id);
      }
    }
  }
  syncView();
}

function collapseAllNodes() {
  for (const id of allNodeIds) {
    if (isNodeExpandable(nodeMap.get(id))) {
      state.collapsedIds.add(id);
    }
  }
  if (state.searchQuery) {
    state.searchExpandedIds.clear();
  }
  syncView();
}

function parseParagraphsInput(text) {
  return text
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function syncOrderButtons(nodeId) {
  const parentId = parentMap.get(nodeId);
  const parent = parentId ? nodeMap.get(parentId) : null;
  if (!parent || !Array.isArray(parent.children)) {
    btnMoveUp.disabled = true;
    btnMoveDown.disabled = true;
    return;
  }
  const index = parent.children.findIndex((child) => child.id === nodeId);
  btnMoveUp.disabled = index <= 0;
  btnMoveDown.disabled = index < 0 || index >= parent.children.length - 1;
}

let lastTriggerEl = null;

function openCreateDialog(parentId, triggerEl = null) {
  if (!IS_EDITABLE) return;
  const parent = nodeMap.get(parentId);
  if (!parent) return;

  lastTriggerEl = triggerEl;
  state.editorContext = { mode: 'create', parentId };
  editorDialogTitle.textContent = `「${parent.label}」に子ブランチを追加`;
  btnEditorSubmit.textContent = '追加';
  editorLabelInput.value = '';
  editorParagraphsInput.value = '';
  editorQuoteInput.value = '';
  editorErrorEl.hidden = true;
  editorErrorEl.textContent = '';
  editorSecondaryActions.hidden = true;
  editorDeleteConfirm.hidden = true;

  editorDialog.showModal();
  editorLabelInput.focus();
}

function openEditDialog(nodeId, triggerEl = null) {
  if (!IS_EDITABLE) return;
  const node = nodeMap.get(nodeId);
  if (!node) return;

  lastTriggerEl = triggerEl;
  state.editorContext = { mode: 'edit', nodeId };
  const isRoot = nodeId === state.tree.id;
  editorDialogTitle.textContent = isRoot ? '中心テーマを編集' : 'ノードを編集';
  btnEditorSubmit.textContent = '保存';
  editorLabelInput.value = node.label;
  editorParagraphsInput.value = Array.isArray(node.paragraphs) ? node.paragraphs.join('\n\n') : '';
  editorQuoteInput.value = node.quote || '';
  editorErrorEl.hidden = true;
  editorErrorEl.textContent = '';

  editorSecondaryActions.hidden = isRoot;
  editorDeleteConfirm.hidden = true;
  if (!isRoot) {
    syncOrderButtons(nodeId);
  }

  editorDialog.showModal();
  editorLabelInput.focus();
}

function closeEditorDialog() {
  if (editorDialog.open) {
    editorDialog.close();
  }
  state.editorContext = null;
  if (lastTriggerEl && document.contains(lastTriggerEl)) {
    lastTriggerEl.focus();
  }
  lastTriggerEl = null;
}

function handleEditorSubmit(event) {
  event.preventDefault();
  if (!state.editorContext) return;

  const label = editorLabelInput.value.trim();
  if (!label) {
    editorErrorEl.textContent = '見出しを入力してください。';
    editorErrorEl.hidden = false;
    editorLabelInput.focus();
    return;
  }

  const paragraphs = parseParagraphsInput(editorParagraphsInput.value);
  const quote = editorQuoteInput.value.trim();

  if (state.editorContext.mode === 'create') {
    const parent = nodeMap.get(state.editorContext.parentId);
    if (!parent) return;

    pushUndoSnapshot(`「${label}」を追加しました`);

    let newId = generateNodeId();
    while (nodeMap.has(newId)) {
      newId = generateNodeId();
    }

    const newNode = { id: newId, label };
    if (paragraphs.length > 0) newNode.paragraphs = paragraphs;
    if (quote) {
      newNode.quote = quote;
      newNode.copyText = quote;
    }

    if (!Array.isArray(parent.children)) {
      parent.children = [];
    }
    parent.children.push(newNode);

    state.collapsedIds.delete(parent.id);
    if (hasNodeBody(newNode)) {
      state.collapsedIds.delete(newNode.id);
    }
    state.selectedId = newNode.id;

    saveTreeToStorage();
    renderTree();
    if (state.searchQuery) {
      computeSearchState();
      for (const ancestorId of getAncestorIds(newNode.id)) {
        if (ancestorId !== newNode.id) state.searchExpandedIds.add(ancestorId);
        state.directAndDescendantVisibleIds.add(ancestorId);
      }
      if (hasNodeBody(newNode)) state.searchExpandedIds.add(newNode.id);
      state.directAndDescendantVisibleIds.add(newNode.id);
    }
    syncView();

    editorDialog.close();
    state.editorContext = null;
    lastTriggerEl = null;

    const createdEl = nodeElMap.get(newNode.id);
    createdEl?.scrollIntoView({
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
    createdEl?.querySelector('[data-edit-id]')?.focus();
    return;
  }

  const node = nodeMap.get(state.editorContext.nodeId);
  if (!node) return;

  pushUndoSnapshot(`「${node.label}」を編集しました`);

  const wasStatic = !isNodeExpandable(node);
  node.label = label;
  if (paragraphs.length > 0) {
    node.paragraphs = paragraphs;
  } else {
    delete node.paragraphs;
  }

  if (quote) {
    node.quote = quote;
    node.copyText = quote;
  } else {
    delete node.quote;
    delete node.copyText;
  }

  if (wasStatic && isNodeExpandable(node)) {
    state.collapsedIds.delete(node.id);
  } else if (!isNodeExpandable(node)) {
    state.collapsedIds.delete(node.id);
  }

  state.selectedId = node.id;
  const targetEditId = node.id;

  saveTreeToStorage();
  renderTree();
  if (state.searchQuery) computeSearchState();
  syncView();

  editorDialog.close();
  state.editorContext = null;
  lastTriggerEl = null;

  nodeElMap.get(targetEditId)?.querySelector('[data-edit-id]')?.focus();
}

function moveEditedNode(delta) {
  if (!state.editorContext || state.editorContext.mode !== 'edit') return;
  const nodeId = state.editorContext.nodeId;
  const parentId = parentMap.get(nodeId);
  const parent = parentId ? nodeMap.get(parentId) : null;
  if (!parent || !Array.isArray(parent.children)) return;

  const index = parent.children.findIndex((child) => child.id === nodeId);
  const targetIndex = index + delta;
  if (index < 0 || targetIndex < 0 || targetIndex >= parent.children.length) return;

  pushUndoSnapshot('並び順を変更しました');

  const [moved] = parent.children.splice(index, 1);
  parent.children.splice(targetIndex, 0, moved);

  saveTreeToStorage();
  renderTree();
  if (state.searchQuery) computeSearchState();
  syncView();
  syncOrderButtons(nodeId);
}

function requestDeleteInDialog() {
  if (!state.editorContext || state.editorContext.mode !== 'edit') return;
  const node = nodeMap.get(state.editorContext.nodeId);
  if (!node || node.id === state.tree.id) return;

  const descendantCount = (descendantMap.get(node.id) || []).length;
  editorDeleteMessage.textContent =
    descendantCount > 0
      ? `「${node.label}」と配下 ${descendantCount} 件を削除しますか？`
      : `「${node.label}」を削除しますか？`;
  editorDeleteConfirm.hidden = false;
  btnDeleteCancel.focus();
}

function executeDeleteInDialog() {
  if (!state.editorContext || state.editorContext.mode !== 'edit') return;
  const nodeId = state.editorContext.nodeId;
  const parentId = parentMap.get(nodeId);
  const parent = parentId ? nodeMap.get(parentId) : null;
  const targetNode = nodeMap.get(nodeId);
  if (!parent || !Array.isArray(parent.children) || !targetNode) return;

  pushUndoSnapshot(`「${targetNode.label}」を削除しました`);

  const removedIds = new Set(collectSubtreeIds(targetNode));
  parent.children = parent.children.filter((child) => child.id !== nodeId);
  if (parent.children.length === 0) {
    delete parent.children;
    if (!isNodeExpandable(parent)) {
      state.collapsedIds.delete(parent.id);
    }
  }

  for (const id of removedIds) {
    state.collapsedIds.delete(id);
    state.searchExpandedIds.delete(id);
  }
  if (removedIds.has(state.selectedId)) {
    state.selectedId = parent.id;
  }

  saveTreeToStorage();
  renderTree();
  if (state.searchQuery) computeSearchState();
  syncView();

  editorDialog.close();
  state.editorContext = null;
  lastTriggerEl = null;

  nodeElMap.get(parent.id)?.querySelector('[data-edit-id]')?.focus();
}

function serializeAsJsModule(tree) {
  return [
    `export const CAREER_META = ${JSON.stringify(CAREER_META, null, 2)};`,
    '',
    `export const CAREER_TREE = ${JSON.stringify(tree, null, 2)};`,
    '',
  ].join('\n');
}

function showDataFeedback(message, isError = false) {
  dataFeedbackEl.textContent = message;
  dataFeedbackEl.classList.toggle('is-error', isError);
  dataFeedbackEl.hidden = false;
}

function updateDataDialogStatus() {
  dataStatusText.textContent = state.hasLocalEdits
    ? 'このブラウザに編集内容を保存中（リポジトリへ反映するには下の書き出しから差し替えてください）'
    : 'リポジトリの初期データを表示中';
  btnResetTrigger.disabled = !state.hasLocalEdits;
}

function openDataDialog() {
  if (!IS_EDITABLE) return;
  updateDataDialogStatus();
  dataResetConfirm.hidden = true;
  dataFeedbackEl.hidden = true;
  dataFeedbackEl.textContent = '';
  dataDialog.showModal();
}

function closeDataDialog() {
  if (dataDialog.open) {
    dataDialog.close();
  }
  btnDataModal.focus();
}

function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extractBalancedObjectLiteral(source, startIndex) {
  let depth = 0;
  let inString = null;
  let escaped = false;

  for (let i = startIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = ch;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startIndex, i + 1);
      }
    }
  }
  return null;
}

function parseImportedDataText(rawText) {
  const text = rawText.trim();
  if (!text) {
    throw new Error('ファイルが空です。');
  }

  let parsed = null;
  if (text.startsWith('{')) {
    parsed = JSON.parse(text);
  } else {
    const markerMatch = text.match(/export\s+const\s+CAREER_TREE\s*=\s*/);
    if (!markerMatch || markerMatch.index === undefined) {
      throw new Error('JSONファイル、またはこのページから書き出した mycareer-data.js を選択してください。');
    }
    const braceStart = text.indexOf('{', markerMatch.index + markerMatch[0].length);
    if (braceStart < 0) {
      throw new Error('CAREER_TREE のオブジェクト定義が見つかりません。');
    }
    const literal = extractBalancedObjectLiteral(text, braceStart);
    if (!literal) {
      throw new Error('CAREER_TREE の括弧対応を解析できませんでした。');
    }
    parsed = JSON.parse(literal);
  }

  const candidateTree =
    parsed && typeof parsed === 'object' && parsed.tree && !parsed.label ? parsed.tree : parsed;
  if (!candidateTree || typeof candidateTree !== 'object' || Array.isArray(candidateTree)) {
    throw new Error('ツリー構造のオブジェクトが見つかりません。');
  }
  const importedTree = normalizeNode({ ...candidateTree, id: 'root' }, new Set());
  return importedTree;
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const rawText = await file.text();
    const importedTree = parseImportedDataText(rawText);
    pushUndoSnapshot(`「${file.name}」を読み込みました`);
    state.tree = importedTree;
    state.collapsedIds = getInitialCollapsedIds(state.tree);
    state.selectedId = null;
    saveTreeToStorage();
    renderTree();
    clearSearch();
    updateDataDialogStatus();
    dataResetConfirm.hidden = true;
    showDataFeedback(`「${file.name}」を読み込みました。`);
  } catch (err) {
    showDataFeedback(err instanceof Error ? err.message : '読み込みに失敗しました。', true);
  } finally {
    importFileInput.value = '';
  }
}

function resetToDefaultData() {
  pushUndoSnapshot('初期データに戻しました');
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal failures
  }
  state.tree = cloneNode(CAREER_TREE);
  state.hasLocalEdits = false;
  state.collapsedIds = getInitialCollapsedIds(state.tree);
  state.selectedId = null;
  renderTree();
  clearSearch();
  updateDataDialogStatus();
  dataResetConfirm.hidden = true;
  showDataFeedback('初期データへ戻しました。');
}

function isEditableTarget(target) {
  return Boolean(
    target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'),
  );
}

function focusNode(targetId) {
  const toggle = toggleBtnMap.get(targetId);
  if (toggle && toggle.offsetParent !== null) {
    state.selectedId = targetId;
    syncActiveAndDraw();
    toggle.focus();
    return;
  }
  const editBtn = nodeElMap.get(targetId)?.querySelector('[data-edit-id]');
  if (editBtn && editBtn.offsetParent !== null) {
    state.selectedId = targetId;
    syncActiveAndDraw();
    editBtn.focus();
    return;
  }
  const staticTitle = nodeElMap.get(targetId)?.querySelector('.node-title-static');
  if (staticTitle && staticTitle.offsetParent !== null) {
    state.selectedId = targetId;
    syncActiveAndDraw();
    staticTitle.focus();
  }
}

btnOverview.addEventListener('click', showOverviewNodes);
btnExpandAll.addEventListener('click', expandAllNodes);
btnCollapseAll.addEventListener('click', collapseAllNodes);

searchInput.addEventListener('input', () => {
  updateSearch(searchInput.value, { step: 0 });
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    updateSearch(searchInput.value, { step: event.shiftKey ? -1 : 1 });
  } else if (event.key === 'Escape') {
    clearSearch();
  }
});

searchPrevBtn.addEventListener('click', () => {
  stepSearchHit(-1);
});

searchNextBtn.addEventListener('click', () => {
  stepSearchHit(1);
});

searchClearBtn.addEventListener('click', () => {
  clearSearch({ focusInput: true });
});

searchEmptyResetBtn.addEventListener('click', () => {
  clearSearch({ focusInput: true });
});

btnUndo.addEventListener('click', performUndo);
btnUndoDismiss.addEventListener('click', hideUndoBanner);

canvasEl.addEventListener('keydown', (event) => {
  if (editorDialog.open || dataDialog.open || isEditableTarget(event.target)) return;
  const nodeEl = event.target instanceof Element ? event.target.closest('.tree-node') : null;
  const nodeId = nodeEl?.dataset.nodeId;
  if (!nodeId || !nodeMap.has(nodeId)) return;

  const node = nodeMap.get(nodeId);
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    if (hasNodeChildren(node)) {
      if (!isNodeExpanded(nodeId)) {
        toggleNodeExpanded(nodeId);
      } else {
        focusNode(node.children[0].id);
      }
    } else if (hasNodeBody(node) && !isNodeExpanded(nodeId)) {
      toggleNodeExpanded(nodeId);
    }
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    if ((hasNodeChildren(node) || hasNodeBody(node)) && isNodeExpanded(nodeId)) {
      toggleNodeExpanded(nodeId);
    } else {
      const parentId = parentMap.get(nodeId);
      if (parentId) focusNode(parentId);
    }
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const parentId = parentMap.get(nodeId);
    const parent = parentId ? nodeMap.get(parentId) : null;
    if (!parent || !Array.isArray(parent.children)) return;
    const index = parent.children.findIndex((child) => child.id === nodeId);
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const sibling = parent.children[index + delta];
    if (sibling) focusNode(sibling.id);
  } else if (event.key === 'Home') {
    event.preventDefault();
    focusNode(state.tree.id);
  }
});

document.addEventListener('keydown', (event) => {
  if (editorDialog.open || dataDialog.open || isEditableTarget(event.target)) return;
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    searchInput.focus();
    searchInput.select();
  } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
    if (undoStack.length > 0) {
      event.preventDefault();
      performUndo();
    }
  }
});

stageEl.addEventListener('scroll', updateStageScrollShadows, { passive: true });

btnEditorClose.addEventListener('click', closeEditorDialog);
btnEditorCancel.addEventListener('click', closeEditorDialog);
editorDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeEditorDialog();
});
editorForm.addEventListener('submit', handleEditorSubmit);
editorForm.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    editorForm.requestSubmit();
  }
});

btnMoveUp.addEventListener('click', () => moveEditedNode(-1));
btnMoveDown.addEventListener('click', () => moveEditedNode(1));
btnDeleteTrigger.addEventListener('click', requestDeleteInDialog);
btnDeleteCancel.addEventListener('click', () => {
  editorDeleteConfirm.hidden = true;
  btnDeleteTrigger.focus();
});
btnDeleteExecute.addEventListener('click', executeDeleteInDialog);

btnDataModal.addEventListener('click', openDataDialog);
btnDataClose.addEventListener('click', closeDataDialog);
dataDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeDataDialog();
});
dataDialog.addEventListener('click', (event) => {
  if (event.target === dataDialog) {
    closeDataDialog();
  }
});

btnExportJs.addEventListener('click', () => {
  triggerFileDownload('mycareer-data.js', serializeAsJsModule(state.tree), 'text/javascript;charset=utf-8');
  showDataFeedback('mycareer-data.js をダウンロードしました。');
});

btnCopyJs.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(serializeAsJsModule(state.tree));
    showDataFeedback('mycareer-data.js の内容をコピーしました。');
  } catch {
    showDataFeedback('クリップボードへのコピーに失敗しました。', true);
  }
});

btnExportJson.addEventListener('click', () => {
  const payload = JSON.stringify({ meta: CAREER_META, tree: state.tree }, null, 2) + '\n';
  triggerFileDownload('mycareer-tree.json', payload, 'application/json;charset=utf-8');
  showDataFeedback('mycareer-tree.json をダウンロードしました。');
});

btnImportTrigger.addEventListener('click', () => {
  importFileInput.click();
});

importFileInput.addEventListener('change', () => {
  handleImportFile(importFileInput.files?.[0] || null);
});

btnResetTrigger.addEventListener('click', () => {
  if (!state.hasLocalEdits) return;
  dataResetConfirm.hidden = false;
  btnResetCancel.focus();
});

btnResetCancel.addEventListener('click', () => {
  dataResetConfirm.hidden = true;
  btnResetTrigger.focus();
});

btnResetExecute.addEventListener('click', resetToDefaultData);

const resizeObserver = new ResizeObserver(() => {
  scheduleDrawLines();
});

desktopMedia.addEventListener('change', () => {
  scheduleDrawLines();
});

if (btnDataModal) {
  btnDataModal.hidden = !IS_EDITABLE;
}
toolbarEl?.setAttribute('aria-label', IS_EDITABLE ? '表示と編集と検索の操作' : '表示と検索の操作');
document.documentElement.classList.toggle('is-readonly', !IS_EDITABLE);

renderTree();
syncView();
resizeObserver.observe(innerEl);

if (document.fonts?.ready) {
  document.fonts.ready.then(() => {
    scheduleDrawLines();
  });
}
