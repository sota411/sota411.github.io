const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionButton = document.querySelector('#motion-toggle');
const menu = document.querySelector('#site-menu');
const nav = document.querySelector('.site-nav');
const workspace = document.querySelector('.workspace-track');
const internshipTrack = document.querySelector('.internship-track');
const internshipStage = document.querySelector('.internship-stage');
const projects = [...document.querySelectorAll('.project')];
const internships = [...document.querySelectorAll('.internship')];
const steps = [...document.querySelectorAll('.internship-steps a')];
const files = [...document.querySelectorAll('.file-link')];
const textReveals = [...document.querySelectorAll('.text-reveal, .article-text-reveal')];
const footer = document.querySelector('.site-footer');
const clamp = n => Math.max(0, Math.min(1, n));
const titleMetrics = document.createElement('canvas').getContext('2d');
if (!titleMetrics) throw new Error('Project title measurement requires a 2D context.');
const projectTitles = projects.map(project => {
  const title = project.querySelector('h3');
  const text = title.textContent;
  const line = document.createElement('span');
  line.className = 'project-title-text';
  line.setAttribute('aria-hidden', 'true');
  const glyphs = Array.from(text, character => {
    const glyph = document.createElement('span');
    glyph.className = 'project-title-glyph';
    glyph.append(character);
    const baseline = document.createElement('span');
    baseline.className = 'project-title-baseline';
    glyph.append(baseline);
    line.append(glyph);
    return { character, glyph, baseline };
  });
  title.setAttribute('aria-label', text);
  title.replaceChildren(line);
  return { title, line, glyphs };
});

function fitProjectTitles() {
  projectTitles.forEach(({ title }) => title.style.removeProperty('font-size'));
  const sizes = projectTitles.map(({ title, line }) => {
    const size = parseFloat(getComputedStyle(title).fontSize);
    return size * Math.min(1, title.clientWidth / line.getBoundingClientRect().width);
  });
  projectTitles.forEach(({ title }, i) => { title.style.fontSize = `${sizes[i]}px`; });
  const shifts = projectTitles.flatMap(({ title, glyphs }) => {
    const style = getComputedStyle(title);
    titleMetrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return glyphs.map(({ character, glyph, baseline }) => ({
      glyph,
      // Measure ink, not the line box: CJK strokes and Latin descenders differ.
      shift: glyph.getBoundingClientRect().bottom - baseline.getBoundingClientRect().bottom
        - titleMetrics.measureText(character).actualBoundingBoxDescent,
    }));
  });
  shifts.forEach(({ glyph, shift }) => { glyph.style.translate = `0 ${shift}px`; });
}
let paused = false;
let frame = 0;
let activeInternship = -1;
let trackTop = 0;
let trackTravel = 1;
let internshipPinned = false;
let dirty = true;
if (!reducedMotion.matches) root.dataset.scrollScene = '';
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
  const [x, y] = element.dataset.scanOrigin.split(',').map(Number);
  const color = element.querySelector('.sig-color');
  const images = [...element.querySelectorAll('img')];
  if (!color || images.length !== 2 || ![x, y].every(Number.isFinite)) throw new Error('A watercolor needs two images and a numeric origin.');
  const id = `scan-${element.dataset.sig}`;
  const svg = svgElement('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'scan-definitions' });
  const defs = svgElement('defs');
  const mask = svgElement('mask', { id, maskUnits: 'objectBoundingBox', maskContentUnits: 'objectBoundingBox', x: '-20%', y: '-20%', width: '140%', height: '140%', 'mask-type': 'alpha' });
  const filter = svgElement('filter', { id: `${id}-soft`, x: '-100%', y: '-100%', width: '300%', height: '300%', 'color-interpolation-filters': 'sRGB' });
  filter.append(svgElement('feGaussianBlur', { stdDeviation: '.013' }));
  const path = svgElement('path', { fill: 'white', filter: `url(#${id}-soft)`, d: wavePath(0, x, y) });
  mask.append(path); defs.append(filter, mask); svg.append(defs); element.append(svg);
  const scan = { element, x, y, path, progress: 0, ready: false, hero: !!element.closest('.hero-orbit') };
  images.forEach(image => { image.loading = 'eager'; });
  Promise.all(images.map(image => image.decode())).then(() => {
    color.style.maskImage = `url(#${id})`;
    element.dataset.scan = 'ready';
    scan.ready = true;
    queueRender();
  }, error => {
    element.dataset.scan = 'failed';
    console.error(`Could not load watercolor ${id}.`, error);
  });
  return scan;
});
function measure() {
  fitProjectTitles();
  const pinned = getComputedStyle(internshipStage).position === 'sticky';
  if (pinned !== internshipPinned) activeInternship = -1;
  internshipPinned = pinned;
  trackTop = scrollY + internshipTrack.getBoundingClientRect().top;
  trackTravel = Math.max(1, internshipTrack.offsetHeight - internshipStage.offsetHeight);
  dirty = false;
}
function selectInternship(index) {
  if (index === activeInternship) return;
  activeInternship = index;
  internships.forEach((internship, i) => {
    internship.classList.toggle('is-active', i === index);
    internship.inert = internshipPinned && i !== index;
    if (internshipPinned && i !== index) internship.setAttribute('aria-hidden', 'true');
    else internship.removeAttribute('aria-hidden');
    if (i === index) steps[i].setAttribute('aria-current', 'true');
    else steps[i].removeAttribute('aria-current');
  });
}
function render(force = false) {
  frame = 0;
  if (document.hidden) return;
  if (dirty) measure();
  nav.classList.toggle('is-scrolled', scrollY > 100);
  if (!paused || reducedMotion.matches || force === true) {
    const progress = reducedMotion.matches ? 1 : clamp(scrollY / (innerHeight * .67));
    const smallScreen = innerWidth <= 700;
    const scale = smallScreen ? 1 : .27 + .73 * progress;
    workspace.style.setProperty('--window-scale', scale);
    workspace.style.setProperty('--window-y', `${(innerHeight * .95 - 96) * (1 - progress)}px`);
    workspace.style.setProperty('--preview-top', `${innerHeight * .95}px`);
    workspace.style.setProperty('--preview-opacity', 1 - progress);
    root.style.setProperty('--hero-shift', `${reducedMotion.matches ? 0 : -Math.min(scrollY, innerHeight) * .2}px`);
    root.style.setProperty('--hero-opacity', reducedMotion.matches ? 1 : 1 - clamp(progress * 1.5));
    const entering = internshipPinned ? clamp((scrollY - trackTop) / (innerHeight * .4)) : 0;
    internshipStage.style.setProperty('--stage-bleed', `${entering * (smallScreen ? 20 : 40)}px`);
    internshipStage.style.setProperty('--stage-radius', `${24 * (1 - entering)}px`);
    for (const text of textReveals) {
      const progress = clamp((innerHeight * .88 - text.getBoundingClientRect().top) / (innerHeight * .2));
      text.style.setProperty('--text-progress', (1 - (1 - progress) ** 3).toFixed(4));
    }
    const footerBounds = footer.getBoundingClientRect();
    const footerTravel = Math.min(footerBounds.height, innerHeight);
    const footerProgress = clamp((innerHeight - footerBounds.top) / footerTravel);
    footer.style.setProperty('--footer-y', `${-footerTravel * (1 - footerProgress)}px`);
    for (const scan of scans) {
      const bounds = scan.element.getBoundingClientRect();
      scan.progress = reducedMotion.matches ? 0 : scan.hero ? clamp(scrollY / (innerHeight * .8)) : clamp((innerHeight * .45 - bounds.top) / (innerHeight * .35));
    }
  }
  for (const scan of scans) {
    if (!scan.ready) continue;
    scan.path.setAttribute('d', wavePath(scan.progress, scan.x, scan.y));
    scan.element.style.setProperty('--wash-progress', scan.progress.toFixed(4));
    scan.element.toggleAttribute('data-painted', scan.progress > 0);
  }
  const index = Math.min(internships.length - 1, Math.floor(clamp((scrollY - trackTop) / trackTravel) * internships.length));
  selectInternship(index);
  const selectedFile = Math.min(files.length - 1, Math.floor(clamp((scrollY - innerHeight * .67) / (workspace.offsetHeight - innerHeight * 1.67)) * files.length));
  files.forEach((file, i) => file.classList.toggle('is-selected', scrollY > innerHeight * .75 && i === selectedFile));
}
function queueRender() {
  if (!frame) frame = requestAnimationFrame(render);
}
function scrollToTarget(hash, behavior = 'instant') {
  if (!hash || reducedMotion.matches) return false;
  if (dirty) measure();
  const index = internships.findIndex(internship => `#${internship.id}` === hash);
  const project = projects.find(project => `#${project.id}` === hash);
  if (index < 0 && !project && !['#works', '#project-details', '#internship'].includes(hash)) return false;
  // Sticky cards report their pinned position; navigation needs their original position.
  const projectTop = project ? scrollY + project.parentElement.getBoundingClientRect().top
    + projects.slice(0, projects.indexOf(project)).reduce((height, item) => height + item.offsetHeight, 0) : 0;
  const top = hash === '#works' ? innerHeight * .67
    : index >= 0 && internshipPinned ? trackTop + trackTravel * (index + .12) / internships.length
    : hash === '#internship' ? trackTop
    : project ? projectTop - 100
    : scrollY + document.querySelector(hash).getBoundingClientRect().top - 100;
  scrollTo({ top, behavior });
  return true;
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (menu.matches(':popover-open')) menu.hidePopover();
  // Explicit navigation reveals the destination even when scroll motion is paused.
  if (paused) requestAnimationFrame(() => render(true));
  if (scrollToTarget(link.hash, paused || event.detail === 0 ? 'instant' : 'smooth')) {
    event.preventDefault();
    history.pushState(null, '', link.hash);
    if (event.detail === 0) {
      render();
      const target = document.querySelector(link.hash);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }
});
addEventListener('hashchange', () => scrollToTarget(location.hash));
function applyMotionPreference() {
  if (reducedMotion.matches) delete root.dataset.scrollScene;
  else root.dataset.scrollScene = '';
  root.dataset.motion = paused || reducedMotion.matches ? 'off' : 'on';
  motionButton.setAttribute('aria-pressed', String(paused || reducedMotion.matches));
  motionButton.textContent = paused || reducedMotion.matches ? 'Motion off　▷' : 'Motion on　Ⅱ';
  motionButton.disabled = reducedMotion.matches;
  motionButton.title = reducedMotion.matches ? '端末の設定に合わせて動きを抑えています' : '';
  activeInternship = -1;
  dirty = true;
  render();
}
motionButton.hidden = false;
motionButton.addEventListener('click', () => { paused = !paused; applyMotionPreference(); });
reducedMotion.addEventListener('change', applyMotionPreference);
addEventListener('scroll', queueRender, { passive: true });
addEventListener('resize', () => { dirty = true; queueRender(); }, { passive: true });
document.fonts.addEventListener('loadingdone', () => { dirty = true; queueRender(); });
document.fonts.ready.then(() => { dirty = true; queueRender(); });
// The nonblocking font stylesheet may arrive after the initial fonts.ready promise.
addEventListener('load', () => document.fonts.ready.then(() => { dirty = true; queueRender(); }), { once: true });
document.addEventListener('visibilitychange', queueRender);
new ResizeObserver(() => { dirty = true; queueRender(); }).observe(document.querySelector('#main'));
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
    if (!expanded) document.querySelector('#articles-list').scrollIntoView({ behavior: 'instant' });
    dirty = true; queueRender();
  });
}
applyMotionPreference();
requestAnimationFrame(() => scrollToTarget(location.hash));
