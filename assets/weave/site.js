const root = document.documentElement;
const nav = document.querySelector('.site-nav');
const motionButton = document.querySelector('#motion-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = value => Math.max(0, Math.min(1, value));
let userPaused = false;
let frame = 0;
const motionEnabled = () => !userPaused && !reducedMotion.matches;
// Keep the page height stable when the visitor pauses halfway down the page.
if (!reducedMotion.matches) root.dataset.scrollScene = '';

// Both layers share the original coordinates. Only visibility changes.
const svgNS = 'http://www.w3.org/2000/svg';
function svgElement(name, attributes = {}) {
  const element = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}
function wavePath(progress, x, y) {
  if (progress <= 0) return 'M0 0Z';
  if (progress >= 1) return 'M-1-1H2V2H-1Z';
  const radius = progress * (Math.hypot(Math.max(x, 1 - x), Math.max(y, 1 - y)) + .06);
  const points = Array.from({ length: 64 }, (_, i) => {
    const angle = i / 64 * Math.PI * 2;
    const ripple = 1 + .034 * Math.sin(angle * 3 + .8) + .019 * Math.sin(angle * 7 - .4);
    return `${(x + Math.cos(angle) * radius * ripple).toFixed(4)} ${(y + Math.sin(angle) * radius * ripple).toFixed(4)}`;
  });
  return `M${points.join('L')}Z`;
}
const colorScenes = [...document.querySelectorAll('[data-color-scene]')].map(element => ({
  element, stage: element.querySelector('.art-stage'), top: 0, progress: 0,
}));
const scans = [...document.querySelectorAll('[data-sig], [data-landscape]')].map(element => {
  const id = element.dataset.sig || element.dataset.landscape;
  const ink = element.querySelector('.sig-ink, .landscape-ink');
  const color = element.querySelector('.sig-color, .landscape-color');
  if (!ink || !color) throw new Error(`Missing paired artwork for ${id}.`);
  const [x, y] = element.dataset.scanOrigin.split(',').map(Number);
  if (![x, y].every(Number.isFinite)) throw new Error('A scan needs a numeric origin.');
  const svg = svgElement('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'scan-definitions' });
  const defs = svgElement('defs');
  const maskId = `scan-${id}-color`;
  const mask = svgElement('mask', { id: maskId, maskUnits: 'objectBoundingBox', maskContentUnits: 'objectBoundingBox', x: '-20%', y: '-20%', width: '140%', height: '140%', 'mask-type': 'alpha' });
  const filter = svgElement('filter', { id: `${maskId}-soft`, x: '-100%', y: '-100%', width: '300%', height: '300%', 'color-interpolation-filters': 'sRGB' });
  filter.append(svgElement('feGaussianBlur', { stdDeviation: '.013' }));
  const path = svgElement('path', { fill: 'white', filter: `url(#${maskId}-soft)`, d: wavePath(0, x, y) });
  mask.append(path);
  defs.append(filter, mask);
  svg.append(defs);
  element.append(svg);
  element.dataset.scan = 'pending';
  const scene = colorScenes.find(scene => scene.element === element.closest('[data-color-scene]'));
  if (!scene) throw new Error(`Missing scroll scene for ${id}.`);
  return { element, color, path, x, y, scene, maskId, progress: -1, ready: false, loading: false };
});
function prepareScene(scene) {
  for (const scan of scans.filter(scan => scan.scene === scene && !scan.loading)) {
    scan.loading = true;
    const images = [...scan.element.querySelectorAll('img')];
    // Hidden paint layers need the same head start as the visible ink layer.
    for (const image of images) image.loading = 'eager';
    Promise.all(images.map(image => image.decode())).then(() => {
      scan.ready = true;
      scan.color.style.maskImage = `url(#${scan.maskId})`;
      scan.element.dataset.scan = 'ready';
      render();
    }, error => {
      scan.element.dataset.scan = 'failed';
      console.error(`Could not load the watercolor layers for ${scan.maskId}. The original ink remains visible.`, error);
    });
  }
}
const preparationObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    const index = colorScenes.findIndex(scene => scene.element === target);
    prepareScene(colorScenes[index]);
    if (colorScenes[index + 1]) prepareScene(colorScenes[index + 1]);
    preparationObserver.unobserve(target);
  }
}, { rootMargin: '100% 0px' });
colorScenes.forEach(scene => preparationObserver.observe(scene.element));
function updateScan(scan, progress) {
  if (!scan.ready || Math.abs(progress - scan.progress) < .0005) return;
  scan.progress = progress;
  scan.path.setAttribute('d', wavePath(progress, scan.x, scan.y));
  scan.element.style.setProperty('--wash-progress', progress.toFixed(4));
  scan.element.toggleAttribute('data-painted', progress > 0);
}

const sections = [...document.querySelectorAll('#home, #works, #about, #internship, #articles, #contact')];
const galleryScene = colorScenes.find(scene => scene.element.classList.contains('works-track'));
const gallery = document.querySelector('.project-grid');
const projects = [...gallery.querySelectorAll('.project')];
const galleryMotion = matchMedia('(min-width: 1051px) and (min-height: 650px)');
gallery.addEventListener('focusin', event => {
  if (gallery.scrollWidth > gallery.clientWidth) {
    event.target.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }
});
let galleryProgress = 0;
let activeSection = '';
let layoutDirty = true;
function measureLayout() {
  // Use untransformed layout coordinates so resizing and reverse scrolling agree.
  const positions = [[.05, .25, -7], [.96, .23, 6], [.12, .64, 5], [.9, .63, -5]];
  const scale = Math.min(.78, galleryScene.stage.clientHeight * .25 / gallery.offsetHeight);
  gallery.style.setProperty('--scatter-scale', scale);
  for (const [index, project] of projects.entries()) {
    const [x, y, angle] = positions[index];
    project.style.setProperty('--scatter-x', `${(galleryScene.stage.clientWidth - project.offsetWidth) * x - gallery.offsetLeft - project.offsetLeft}px`);
    project.style.setProperty('--scatter-y', `${galleryScene.stage.clientHeight * y - gallery.offsetTop + gallery.offsetHeight * .35 - project.offsetHeight * (1 - scale) / 2}px`);
    project.style.setProperty('--scatter-angle', `${angle}deg`);
  }
  // Exclude animated transforms so reverse scrolling restores exactly the same phase.
  for (const scene of colorScenes) {
    let top = 0;
    for (let node = scene.element; node; node = node.offsetParent) top += node.offsetTop;
    scene.top = top;
  }
  layoutDirty = false;
}
function render() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (document.hidden) return;
  if (layoutDirty) measureLayout();
  nav.classList.toggle('is-stuck', scrollY > 40);
  // Measure destinations too, so a deep link cannot skip the active chapter.
  let sectionId = 'home';
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= innerHeight * .35) sectionId = section.id === 'internship' ? 'about' : section.id;
  }
  if (sectionId !== activeSection) {
    activeSection = sectionId;
    nav.querySelectorAll('.nav-links a').forEach(link => {
      if (link.hash === `#${activeSection}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  for (const scene of colorScenes) {
    const inline = scene.element.hasAttribute('data-inline-scene') || (scene === galleryScene && !galleryMotion.matches);
    // The notes' wash spans the illustration, independently of expanded articles.
    const travel = inline ? scene.stage.offsetHeight * .4 : Math.max(1, scene.element.offsetHeight - scene.stage.offsetHeight);
    const start = scene.top - (inline ? nav.offsetHeight : 0);
    if (reducedMotion.matches) scene.progress = 0;
    else if (!userPaused) {
      const phase = (scrollY - start) / travel;
      // Paint the central drawing before the surrounding projects move across it.
      scene.progress = scene === galleryScene && galleryMotion.matches
        ? clamp((phase - .06) / .3)
        : clamp((phase - .16) / .72);
    }
  }
  for (const scan of scans) updateScan(scan, scan.scene.progress);
  if (!reducedMotion.matches && !userPaused) {
    const travel = Math.max(1, galleryScene.element.offsetHeight - galleryScene.stage.offsetHeight);
    galleryProgress = clamp(((scrollY - galleryScene.top) / travel - .38) / .5);
  }
  galleryScene.stage.style.setProperty('--gallery-progress', galleryProgress.toFixed(5));
  gallery.style.setProperty('--spread', (1 - galleryProgress).toFixed(5));
}

function queueRender() {
  if (!frame) frame = requestAnimationFrame(render);
}

function applyMotionPreference() {
  if (reducedMotion.matches) delete root.dataset.scrollScene;
  else root.dataset.scrollScene = '';
  root.dataset.motion = motionEnabled() ? 'on' : 'off';
  motionButton.setAttribute('aria-pressed', String(!motionEnabled()));
  motionButton.setAttribute('aria-label', motionEnabled() ? 'アニメーションを停止する' : 'アニメーションを再開する');
  motionButton.querySelector('.motion-label').textContent = motionEnabled() ? 'Motion on' : 'Motion off';
  motionButton.querySelector('.motion-symbol').textContent = motionEnabled() ? 'Ⅱ' : '▷';
  motionButton.disabled = reducedMotion.matches;
  motionButton.title = reducedMotion.matches ? '端末の設定に合わせて動きを抑えています' : '';
  layoutDirty = true;
  render();
}
motionButton.hidden = false;
motionButton.addEventListener('click', () => { userPaused = !userPaused; applyMotionPreference(); });
reducedMotion.addEventListener('change', applyMotionPreference);
document.addEventListener('visibilitychange', () => {
  queueRender();
});
addEventListener('scroll', queueRender, { passive: true });
addEventListener('resize', () => { layoutDirty = true; queueRender(); }, { passive: true });
new ResizeObserver(() => { layoutDirty = true; queueRender(); }).observe(document.querySelector('#main'));
applyMotionPreference();
const notes = [...document.querySelectorAll('.article-card')];
const moreNotes = document.querySelector('.more-notes');
if (notes.length > 3) {
  moreNotes.hidden = false;
  notes.slice(3).forEach(note => { note.hidden = true; });
  moreNotes.addEventListener('click', () => {
    const expanded = moreNotes.getAttribute('aria-expanded') !== 'true';
    notes.slice(3).forEach(note => { note.hidden = !expanded; });
    moreNotes.setAttribute('aria-expanded', String(expanded));
    moreNotes.textContent = expanded ? '記事を閉じる −' : 'すべての記事を表示 ＋';
    if (!expanded) document.querySelector('#articles-list').scrollIntoView({ behavior: motionEnabled() ? 'smooth' : 'instant' });
    layoutDirty = true; queueRender();
  });
}
