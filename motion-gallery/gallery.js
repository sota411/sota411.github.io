const grid = document.querySelector('#grid');
const search = document.querySelector('#search');
const collectionSelect = document.querySelector('#collection');
const sections = document.querySelector('#sections');
const directions = document.querySelector('#directions');
const directionLabels = { new: '今回の実サイト', image: '画像が主役', type: '文字と余白', play: '遊び心', previous: '前回の候補' };
const dialog = document.querySelector('dialog');
const media = document.querySelector('#media');
const mediaError = document.querySelector('#media-error');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let section = '';
let direction = 'new';

function openPreview(item, collection) {
  document.querySelector('#preview-title').textContent = item.title;
  document.querySelector('#preview-collection').textContent = collection.name;
  document.querySelector('#original').href = item.url;
  const caseStudy = document.querySelector('#case-study');
  caseStudy.hidden = !item.caseStudy;
  if (item.caseStudy) caseStudy.href = item.caseStudy;
  document.querySelector('#preview-note').textContent = item.preview.type === 'video'
    ? (item.caseStudy ? '制作チームが公開した紹介動画です。実際の操作は元のサイトで試せます。' : '公式のプレビュー動画です。再生・停止は動画のボタンから操作できます。')
    : `${item.preview.kind}を埋め込んでいます。表示できない場合は、元のページを開いてください。`;
  mediaError.hidden = true;
  const element = document.createElement(item.preview.type === 'video' ? 'video' : 'iframe');
  if (item.preview.type === 'video') {
    element.controls = true;
    element.muted = true;
    element.playsInline = true;
    element.autoplay = !reducedMotion.matches;
    element.poster = item.preview.poster;
    element.addEventListener('error', () => { mediaError.hidden = false; });
  } else {
    element.title = `${item.title} — ${item.preview.kind}`;
    element.referrerPolicy = 'no-referrer';
    element.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
  }
  element.src = item.preview.src;
  media.replaceChildren(element);
  dialog.showModal();
}

document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => media.replaceChildren());

async function init() {
  const response = await fetch('catalog.json');
  if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
  const { collections, items, checkedAt } = await response.json();
  const sites = items.filter(item => item.direction).length;
  document.querySelector('#summary').textContent = `${sites} NEW SITES / 3 DIRECTIONS / ${checkedAt}`;

  const cards = items.map(item => {
    const collection = collections.find(entry => entry.id === item.collection);
    const card = document.querySelector('#card-template').content.firstElementChild.cloneNode(true);
    const button = card.querySelector('.preview-button');
    card.dataset.id = item.id;
    const image = card.querySelector('img');
    image.src = item.preview.poster;
    image.addEventListener('error', () => { image.hidden = true; card.querySelector('.preview-error').hidden = false; });
    button.setAttribute('aria-label', `${item.title}のプレビューを開く`);
    card.querySelector('.preview-kind').textContent = item.preview.type === 'video' ? (item.caseStudy ? '▶ 作者の紹介動画' : '▶ 公式動画') : `${item.preview.kind} / 操作可`;
    card.querySelector('.collection-name').textContent = collection.name;
    card.querySelector('.tags').textContent = item.sections.join(' · ');
    card.querySelector('h2').textContent = item.title;
    card.querySelector('.description').textContent = item.description;
    if (item.direction) {
      const label = card.querySelector('.direction-name');
      label.textContent = directionLabels[item.direction];
      label.hidden = false;
      const lookFor = card.querySelector('.look-for');
      lookFor.textContent = `見るところ：${item.lookFor}`;
      lookFor.hidden = false;
      const caseLink = card.querySelector('.case-link');
      caseLink.href = item.caseStudy;
      caseLink.hidden = false;
    }
    const link = card.querySelector('.source-link');
    link.href = item.url;
    link.textContent = `${item.url.replace('https://', '')} ↗`;
    link.setAttribute('aria-label', `${item.title}の元ページを新しいタブで開く`);
    button.addEventListener('click', () => openPreview(item, collection));
    if (item.preview.type === 'video') {
      button.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
        const video = document.createElement('video');
        video.className = 'hover-video';
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.setAttribute('aria-hidden', 'true');
        video.src = item.preview.src;
        button.append(video);
        video.play().catch(() => video.remove()); // The still preview and explicit player remain available.
      });
      button.addEventListener('pointerleave', () => button.querySelector('video')?.remove());
      button.addEventListener('click', () => button.querySelector('video')?.remove());
    }
    grid.append(card);
    return { card, item, text: `${item.title} ${collection.name} ${item.description} ${item.lookFor || ''} ${item.sections.join(' ')}`.toLowerCase() };
  });

  function filter() {
    const query = search.value.trim().toLowerCase();
    for (const { card, item, text } of cards) {
      const matchesDirection = direction === 'new' ? Boolean(item.direction) : direction === 'previous' ? !item.direction : item.direction === direction;
      card.hidden = !matchesDirection || Boolean((section && !item.sections.includes(section)) || (collectionSelect.value && item.collection !== collectionSelect.value) || !text.includes(query));
      if (card.hidden) card.querySelector('video')?.remove();
    }
    const visible = cards.filter(({ card }) => !card.hidden).length;
    document.querySelector('#count').textContent = `${visible} 件 · ${directionLabels[direction]}`;
    document.querySelector('#collection-field').hidden = direction !== 'previous';
    document.querySelector('#empty').hidden = visible !== 0;
    for (const button of sections.children) button.setAttribute('aria-pressed', String(button.dataset.section === section));
    for (const button of directions.children) button.setAttribute('aria-pressed', String(button.dataset.direction === direction));
  }
  for (const [value, label] of Object.entries(directionLabels)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset.direction = value;
    button.addEventListener('click', () => { direction = value; collectionSelect.value = ''; filter(); });
    directions.append(button);
  }
  for (const name of ['', 'Hero', 'About', 'Works', 'Notes', 'Experience', 'Contact', 'Footer']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name || 'すべて';
    button.dataset.section = name;
    button.addEventListener('click', () => { section = name; filter(); });
    sections.append(button);
  }
  for (const collection of collections) {
    if (collection.id !== 'sites') collectionSelect.add(new Option(collection.name, collection.id));
    const entry = document.createElement('div');
    const link = document.createElement('a');
    link.href = collection.url;
    link.textContent = `${collection.name} ↗`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    entry.append(link);
    for (const text of [collection.format, collection.access]) {
      const detail = document.createElement('p');
      detail.textContent = text;
      entry.append(detail);
    }
    document.querySelector('#collection-list').append(entry);
  }
  search.addEventListener('input', filter);
  collectionSelect.addEventListener('change', filter);
  document.querySelector('#reset').addEventListener('click', () => { section = ''; direction = 'new'; search.value = ''; collectionSelect.value = ''; filter(); search.focus(); });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) document.querySelectorAll('video').forEach(video => video.pause()); });
  filter();
}

init().catch(error => { document.querySelector('#load-error').hidden = false; document.querySelector('#summary').textContent = '読み込みエラー'; console.error(error); });
