const root = document.documentElement;
const hero = document.querySelector('.weave-hero');
const screen = hero.querySelector('.hero-screen');
const nav = document.querySelector('.site-nav');
const motionButton = document.querySelector('#motion-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const ease = 'cubic-bezier(.22, .7, .16, 1)';
const clamp = value => Math.max(0, Math.min(1, value));
const animations = new Map();
let userPaused = false;
let frame = 0;
let pointerX = 0;
let pointerY = 0;
let introStart = null;
let introDone = scrollY > 40 || (location.hash && !['#home', '#main'].includes(location.hash));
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
const scans = [...document.querySelectorAll('[data-sig]')].map(element => {
  const ink = element.querySelector('.sig-ink');
  const color = element.querySelector('.sig-color');
  if (!ink || !color) throw new Error(`Missing paired artwork for Sig ${element.dataset.sig}.`);
  const [x, y] = element.dataset.scanOrigin.split(',').map(Number);
  if (![x, y].every(Number.isFinite)) throw new Error('A scan needs a numeric origin.');
  const svg = svgElement('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'scan-definitions' });
  const defs = svgElement('defs');
  const paths = {};
  for (const layer of ['ink', 'color']) {
    const id = `scan-${element.dataset.sig}-${layer}`;
    const mask = svgElement('mask', { id, maskUnits: 'objectBoundingBox', maskContentUnits: 'objectBoundingBox', x: '-20%', y: '-20%', width: '140%', height: '140%', 'mask-type': 'alpha' });
    const filter = svgElement('filter', { id: `${id}-soft`, x: '-100%', y: '-100%', width: '300%', height: '300%', 'color-interpolation-filters': 'sRGB' });
    filter.append(svgElement('feGaussianBlur', { stdDeviation: layer === 'color' ? '.013' : '.003' }));
    const path = svgElement('path', { fill: 'white', filter: `url(#${id}-soft)`, d: wavePath(1, x, y) });
    mask.append(path);
    defs.append(filter, mask);
    paths[layer] = path;
  }
  svg.append(defs);
  element.append(svg);
  element.dataset.scan = 'pending';
  const scan = { element, ink, color, paths, x, y, progress: -1, ready: false, scene: element.closest('[data-scene]') };
  Promise.all([ink.decode(), color.decode()]).then(() => {
    scan.ready = true;
    ink.style.maskImage = `url(#scan-${element.dataset.sig}-ink)`;
    color.style.maskImage = `url(#scan-${element.dataset.sig}-color)`;
    element.dataset.scan = 'ready';
    if (element.dataset.sig === '17' && !introDone && motionEnabled()) introStart = performance.now();
    render(performance.now());
  }, error => {
    element.dataset.scan = 'failed';
    console.error(`Could not load the watercolor layers for Sig ${element.dataset.sig}. The original ink remains visible.`, error);
  });
  return scan;
});
function updateScan(scan, progress) {
  if (!scan.ready || Math.abs(progress - scan.progress) < .0005) return;
  scan.progress = progress;
  // About 400ms separate ink and pigment during the 3-second opening.
  scan.paths.ink.setAttribute('d', wavePath(clamp(progress / .79), scan.x, scan.y));
  scan.paths.color.setAttribute('d', wavePath(clamp((progress - .135) / .865), scan.x, scan.y));
  scan.element.style.setProperty('--wash-progress', progress.toFixed(4));
}

// Matching SVG commands let the curves unfold by interpolating coordinates.
const number = /-?\d+(?:\.\d+)?/g;
const morphs = [...hero.querySelectorAll('[data-morph]')].map(path => {
  const start = path.getAttribute('d');
  const end = path.dataset.end;
  if (start.replace(number, '#') !== end.replace(number, '#')) throw new Error('The woven path endpoints must have matching SVG commands.');
  return { path, start, from: start.match(number).map(Number), to: end.match(number).map(Number) };
});
const firstName = hero.querySelector('.hero-name-first');
const lastName = hero.querySelector('.hero-name-last');
const heroSig = hero.querySelector('.sig-figure');
const scenes = [...document.querySelectorAll('[data-scene]')].map(element => ({
  element,
  inks: [...element.querySelectorAll('[data-scene-ink]')],
  layers: [...element.querySelectorAll('[data-float], [data-float-x]')],
}));
const sections = [...document.querySelectorAll('#home, #works, #about, #internship, #articles, #contact')];
const journey = document.querySelector('.journey-lines');
let previousProgress = -1;
let activeSection = '';
let layoutDirty = true;
let pageHeight = 1;
function layoutJourney() {
  const bounds = document.querySelector('#main').getBoundingClientRect();
  pageHeight = bounds.height;
  const width = bounds.width;
  journey.setAttribute('viewBox', `0 0 ${width} ${pageHeight}`);
  const anchors = [.78, .24, .90, .09, .82, .23];
  for (const [strand, path] of [...journey.querySelectorAll('path')].entries()) {
    const points = sections.map((section, i) => [width * clamp(anchors[i] + (strand - 1) * .065), section.getBoundingClientRect().top - bounds.top + Math.min(section.offsetHeight * .6, innerHeight * .7)]);
    points.push([width * (.75 + strand * .055), pageHeight]);
    let d = `M${points[0][0]} 0 L${points[0][0]} ${points[0][1]}`;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      const [px, py] = points[i - 1];
      const mid = (py + y) / 2;
      d += ` C${px} ${mid} ${x} ${mid} ${x} ${y}`;
    }
    path.setAttribute('d', d);
  }
  layoutDirty = false;
}
function render(now = performance.now()) {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (document.hidden) return;
  if (layoutDirty) layoutJourney();
  const moving = motionEnabled();
  if (!moving || scrollY > 40) introDone = true;
  const introProgress = introDone || introStart === null ? 1 : clamp((now - introStart) / 3000);
  if (introProgress === 1 && introStart !== null) introDone = true;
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
    for (const { path, start, from, to } of morphs) {
      let index = 0;
      path.setAttribute('d', start.replace(number, () => {
        const value = from[index] + (to[index] - from[index]) * progress;
        index++;
        return value.toFixed(2);
      }));
    }
    firstName.style.transform = `translateY(${-progress * 24}px)`;
    lastName.style.transform = `translateY(${-progress * 12}px)`;
    heroSig.style.transform = `translate(${-progress * 24}px, ${progress * 18}px)`;
    previousProgress = progress;
  }
  hero.style.setProperty('--drift-x', `${moving ? pointerX : 0}px`);
  hero.style.setProperty('--drift-y', `${moving ? pointerY : 0}px`);
  for (const path of hero.querySelectorAll('[data-draw]')) {
    const delay = Number(path.dataset.delay) / 6000;
    path.style.strokeDashoffset = moving ? String(1 - clamp((introProgress - delay) / .65)) : '0';
  }
  for (const scan of scans) {
    let amount = 1;
    if (moving) {
      if (scan.element === heroSig) amount = introProgress;
      else amount = clamp((innerHeight * .94 - scan.scene.getBoundingClientRect().top) / (innerHeight * .90));
    }
    updateScan(scan, amount);
  }
  for (const { element, inks, layers } of scenes) {
    const bounds = element.getBoundingClientRect();
    const sceneProgress = clamp((innerHeight * .94 - bounds.top) / (innerHeight * .90));
    for (const [index, ink] of inks.entries()) {
      ink.style.strokeDasharray = '1';
      ink.style.strokeDashoffset = moving ? String(1 - clamp(sceneProgress * 1.4 - index * .08)) : '0';
    }
    for (const layer of layers) {
      const horizontal = layer.hasAttribute('data-float-x');
      const distance = Number(horizontal ? layer.dataset.floatX : layer.dataset.float);
      const limit = horizontal ? Math.min(Math.abs(distance), 120) : Math.min(Math.abs(distance), 48);
      const offset = moving ? (sceneProgress - .5) * limit * Math.sign(distance) : 0;
      layer.style.transform = `${horizontal ? 'translateX' : 'translateY'}(${offset.toFixed(2)}px)`;
    }
  }
  journey.style.clipPath = moving ? `inset(0 0 ${Math.max(0, 100 - (scrollY + innerHeight) / pageHeight * 100)}% 0)` : 'none';
  updatePlayback();
  if (!introDone && introStart !== null && moving) queueRender();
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
  render(performance.now());
}
motionButton.hidden = false;
motionButton.addEventListener('click', () => { userPaused = !userPaused; applyMotionPreference(); });
reducedMotion.addEventListener('change', applyMotionPreference);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && introStart !== null) introDone = true;
  updatePlayback(); queueRender();
});
addEventListener('scroll', queueRender, { passive: true });
addEventListener('resize', () => { layoutDirty = true; previousProgress = -1; queueRender(); }, { passive: true });
new ResizeObserver(() => { layoutDirty = true; queueRender(); }).observe(document.querySelector('#main'));
hero.addEventListener('pointermove', event => {
  if (!motionEnabled() || !finePointer.matches || event.pointerType === 'touch') return;
  pointerX = (event.clientX / innerWidth - .5) * 20;
  pointerY = (event.clientY / innerHeight - .5) * 14;
  queueRender();
}, { passive: true });
hero.addEventListener('pointerleave', () => { pointerX = pointerY = 0; queueRender(); });
nav.addEventListener('click', () => { introDone = true; queueRender(); });
applyMotionPreference();
for (const element of hero.querySelectorAll('[data-intro]')) {
  animate(element, [{ opacity: .3, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], {
    duration: 1000, delay: Number(element.dataset.intro), fill: 'backwards', easing: ease,
  });
}
for (const [index, thread] of [...hero.querySelectorAll('.thread')].entries()) {
  animate(thread, [{ transform: 'translate(0, 0)' }, { transform: `translate(${index % 2 ? -4 : 4}px, 3px)` }, { transform: 'translate(0, 0)' }], {
    duration: 8000 + index * 700, iterations: Infinity, easing: 'ease-in-out',
}, true);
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
