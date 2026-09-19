const root = document.documentElement;
const hero = document.querySelector('.weave-hero');
const screen = hero.querySelector('.hero-screen');
const nav = document.querySelector('.site-nav');
const motionButton = document.querySelector('#motion-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.22, .7, .16, 1)';
const clamp = value => Math.max(0, Math.min(1, value));
const animations = new Map();
let userPaused = false;
let frame = 0;
const motionEnabled = () => !userPaused && !reducedMotion.matches;
// Keep the page height stable when the visitor pauses halfway down the page.
if (!reducedMotion.matches) root.dataset.scrollScene = '';

function animate(element, keyframes, options, ambient = false) {
  if (!motionEnabled() && !ambient) return;
  const animation = element.animate(keyframes, options);
  animations.set(animation, { element, ambient });
  animation.addEventListener('finish', () => animations.delete(animation), { once: true });
  animation.addEventListener('cancel', () => animations.delete(animation), { once: true });
  if (!motionEnabled() || document.hidden) animation.pause();
  return animation;
}

function updatePlayback() {
  for (const [animation, { element, ambient }] of animations) {
    const bounds = element.getBoundingClientRect();
    if (!motionEnabled() && !ambient) animation.finish();
    else if (!motionEnabled() || document.hidden || bounds.bottom < 0 || bounds.top > innerHeight) animation.pause();
    else animation.play();
  }
}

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

const firstName = hero.querySelector('.hero-name-first');
const lastName = hero.querySelector('.hero-name-last');
const scenes = [...document.querySelectorAll('[data-scene]')].map(element => ({
  element,
  layers: [...element.querySelectorAll('[data-float], [data-float-x]')],
}));
const sections = [...document.querySelectorAll('#home, #works, #about, #internship, #articles, #contact')];
const workProjects = [...document.querySelectorAll('.project')];
const workProgress = document.querySelector('.works-progress');
const journey = document.querySelector('.journey-lines');
let previousProgress = -1;
let activeSection = '';
let layoutDirty = true;
let pageHeight = 1;
function layoutJourney() {
  const bounds = document.querySelector('#main').getBoundingClientRect();
  pageHeight = bounds.height + document.querySelector('.site-footer').offsetHeight;
  const width = bounds.width;
  journey.setAttribute('viewBox', `0 0 ${width} ${pageHeight}`);
  journey.style.height = `${pageHeight}px`;
  const chapters = [...document.querySelectorAll('.content-section')];
  for (const [strand, path] of [...journey.querySelectorAll('path')].entries()) {
    const shift = (strand - 2) * width * .032;
    const points = [[width * (.64 + strand * .06), 0], [width * (.28 + strand * .1), screen.offsetHeight * .8]];
    for (const [index, chapter] of chapters.entries()) {
      const box = chapter.getBoundingClientRect();
      points.push([width * (index % 2 ? .12 : .88) + shift, box.top - bounds.top + Math.min(box.height * .8, innerHeight * .88)]);
    }
    points.push([width * (.28 + strand * .12), pageHeight + 20]);
    let d = `M${points[0][0]} ${points[0][1]}`;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      const [px, py] = points[i - 1];
      const bend = Math.min(width * .28, (y - py) * .24) * (strand % 2 ? -1 : 1);
      d += ` C${px + bend} ${py + (y - py) * .46} ${x - bend} ${py + (y - py) * .54} ${x} ${y}`;
    }
    path.setAttribute('d', d);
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
  if (layoutDirty) layoutJourney();
  const moving = motionEnabled();
  const heroBounds = hero.getBoundingClientRect();
  const travel = Math.max(1, heroBounds.height - screen.offsetHeight);
  const progress = moving ? clamp(-heroBounds.top / travel) : 0;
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
  if (progress !== previousProgress) {
    firstName.style.transform = `translateY(${-progress * 24}px)`;
    lastName.style.transform = `translateY(${-progress * 12}px)`;
    previousProgress = progress;
  }
  for (const scene of colorScenes) {
    const travel = Math.max(1, scene.element.offsetHeight - scene.stage.offsetHeight);
    // The complete composition enters as ink. Color starts only after it pins,
    // then stays in view until the wash finishes. Every layer shares this phase.
    if (reducedMotion.matches) scene.progress = 0;
    else if (!userPaused) scene.progress = clamp(((scrollY - scene.top) / travel - .16) / .72);
    scene.stage.style.setProperty('--letter-progress', `${(scene.progress * 100).toFixed(2)}%`);
  }
  for (const scan of scans) updateScan(scan, scan.scene.progress);
  for (const { element, layers } of scenes) {
    const bounds = element.getBoundingClientRect();
    const sceneProgress = clamp((innerHeight * .94 - bounds.top) / (innerHeight * .90));
    for (const layer of layers) {
      const horizontal = layer.hasAttribute('data-float-x');
      const distance = Number(horizontal ? layer.dataset.floatX : layer.dataset.float);
      const limit = horizontal ? Math.min(Math.abs(distance), 120) : Math.min(Math.abs(distance), 48);
      const offset = moving ? (sceneProgress - .5) * limit * Math.sign(distance) : 0;
      layer.style.transform = `${horizontal ? 'translateX' : 'translateY'}(${offset.toFixed(2)}px)`;
    }
  }
  if (workProgress && workProjects.length) {
    const visible = workProjects.reduce((best, project, index) => {
      const distance = Math.abs(project.getBoundingClientRect().top - 100);
      return distance < best.distance ? { project, index, distance } : best;
    }, { project: workProjects[0], index: 0, distance: Infinity });
    workProgress.querySelector('.works-progress-current').textContent = String(visible.index + 1).padStart(2, '0');
    workProgress.classList.toggle('is-active', activeSection === 'works');
    workProgress.querySelector('i').style.transform = `scaleX(${(visible.index + 1) / workProjects.length})`;
  }
  journey.style.clipPath = moving ? `inset(0 0 ${Math.max(0, 100 - (scrollY + innerHeight) / pageHeight * 100)}% 0)` : 'none';
  updatePlayback();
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
  previousProgress = -1;
  render();
}
motionButton.hidden = false;
motionButton.addEventListener('click', () => { userPaused = !userPaused; applyMotionPreference(); });
reducedMotion.addEventListener('change', applyMotionPreference);
document.addEventListener('visibilitychange', () => {
  updatePlayback(); queueRender();
});
addEventListener('scroll', queueRender, { passive: true });
addEventListener('resize', () => { layoutDirty = true; previousProgress = -1; queueRender(); }, { passive: true });
new ResizeObserver(() => { layoutDirty = true; queueRender(); }).observe(document.querySelector('#main'));
applyMotionPreference();
for (const element of hero.querySelectorAll('[data-intro]')) {
  animate(element, [{ opacity: .3, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], {
    duration: 1000, delay: Number(element.dataset.intro), fill: 'backwards', easing: ease,
  });
}
// Content is present before JS runs. Entry motion never gates reading or links.
const revealObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    animate(target, [{ opacity: .4, translate: '0 20px' }, { opacity: 1, translate: '0 0' }], { duration: 800, easing: ease });
    revealObserver.unobserve(target);
  }
}, { threshold: .12 });
document.querySelectorAll('[data-reveal]').forEach(element => revealObserver.observe(element));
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
