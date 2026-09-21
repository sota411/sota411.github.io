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
const graphemes = new Intl.Segmenter('ja', { granularity: 'grapheme' });
const textFills = [...document.querySelectorAll('[data-text-fill]')].map(element => {
  element.setAttribute('aria-label', element.textContent);
  const characters = Array.from(graphemes.segment(element.textContent), ({ segment }) => {
    const character = document.createElement('span');
    character.className = 'text-fill-char';
    character.textContent = segment;
    character.setAttribute('aria-hidden', 'true');
    return character;
  });
  element.replaceChildren(...characters);
  return { element, characters };
});
const titleMetrics = document.createElement('canvas').getContext('2d');
if (!titleMetrics) throw new Error('Project title measurement requires a 2D context.');
const projectTitles = projects.map(project => {
  const title = project.querySelector('h3');
  const text = title.textContent;
  const line = document.createElement('span');
  line.className = 'project-title-text';
  const runs = text.split(/(\p{Script=Han}+)/u).filter(Boolean).map(text => {
    const run = document.createElement('span');
    run.className = 'project-title-run';
    run.textContent = text;
    line.append(run);
    return run;
  });
  title.setAttribute('aria-label', text);
  title.replaceChildren(line);
  return { title, line, runs };
});

function fitProjectTitles() {
  projectTitles.forEach(({ title }) => title.style.removeProperty('font-size'));
  const sizes = projectTitles.map(({ title, line }) => {
    const size = parseFloat(getComputedStyle(title).fontSize);
    return size * Math.min(1, title.clientWidth / line.getBoundingClientRect().width);
  });
  projectTitles.forEach(({ title }, i) => { title.style.fontSize = `${sizes[i]}px`; });
  projectTitles.forEach(({ title, runs }) => {
    const style = getComputedStyle(title);
    titleMetrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    // Align script runs by their ink, preserving the baseline throughout each run.
    runs.forEach(run => {
      const descent = titleMetrics.measureText(run.textContent).actualBoundingBoxDescent;
      run.style.setProperty('--title-descent', `${Math.ceil(Math.max(0, descent)) + 1}px`);
    });
  });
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
  const updateMotion = !paused || reducedMotion.matches || force === true;
  if (updateMotion) {
    const progress = reducedMotion.matches ? 1 : clamp(scrollY / (innerHeight * .67));
    const smallScreen = innerWidth <= 700;
    const scale = smallScreen ? 1 : .27 + .73 * progress;
    const previewTop = 96 + (innerHeight + 72 - 96) * (1 - progress);
    workspace.style.setProperty('--window-scale', scale);
    workspace.style.setProperty('--window-y', `${previewTop - 96}px`);
    workspace.style.setProperty('--preview-top', `${previewTop}px`);
    workspace.style.setProperty('--preview-opacity', 1 - progress);
    root.style.setProperty('--hero-shift', `${reducedMotion.matches ? 0 : -Math.min(scrollY, innerHeight) * .2}px`);
    root.style.setProperty('--hero-opacity', reducedMotion.matches ? 1 : 1 - clamp(progress * 1.5));
    const entering = internshipPinned ? clamp((scrollY - trackTop) / (innerHeight * .4)) : 0;
    internshipStage.style.setProperty('--stage-bleed', `${entering * (smallScreen ? 20 : 40)}px`);
    internshipStage.style.setProperty('--stage-radius', `${24 * (1 - entering)}px`);
  }
  // Update window geometry before measuring the content revealed inside it.
  renderFinderDemo(force);
  if (updateMotion) {
    for (const { element, characters } of textFills) {
      const top = layoutTop(element) - scrollY;
      const progress = clamp((innerHeight * .88 - top) / (innerHeight * .35 + element.offsetHeight));
      characters.forEach((character, index) => character.classList.toggle('is-filled', index < progress * characters.length));
    }
    for (const text of textReveals) {
      const progress = clamp((innerHeight * .88 - text.getBoundingClientRect().top) / (innerHeight * .2));
      text.style.setProperty('--text-progress', (1 - (1 - progress) ** 3).toFixed(4));
    }
    const footerBounds = footer.getBoundingClientRect();
    const footerTravel = Math.min(footerBounds.height, innerHeight);
    const footerProgress = clamp((innerHeight - footerBounds.top) / footerTravel);
    footer.style.setProperty('--footer-y', `${-footerTravel * (1 - footerProgress)}px`);
    for (const scan of scans) {
      // The opening window changes visual coordinates, not the watercolor's scroll position.
      const top = aboutWindow.contains(scan.element)
        ? aboutWindow.offsetTop + scan.element.offsetTop - scrollY
        : scan.element.getBoundingClientRect().top;
      scan.progress = reducedMotion.matches ? 0 : scan.hero ? clamp(scrollY / (innerHeight * .8)) : clamp((innerHeight * .45 - top) / (innerHeight * .35));
    }
  }
  for (const scan of scans) {
    if (!scan.ready) continue;
    scan.path.setAttribute('d', wavePath(scan.progress, scan.x, scan.y));
    scan.element.style.setProperty('--wash-progress', scan.progress.toFixed(4));
    scan.element.toggleAttribute('data-painted', scan.progress > 0);
  }
  const internshipPosition = clamp((scrollY - trackTop) / trackTravel) * internships.length;
  steps.forEach((step, index) => {
    step.style.setProperty('--step-progress', `${(clamp(internshipPosition - index) * 100).toFixed(2)}%`);
  });
  selectInternship(Math.min(internships.length - 1, Math.floor(internshipPosition)));
}
function queueRender() {
  if (!frame) frame = requestAnimationFrame(render);
}
function layoutTop(element) {
  let top = 0;
  for (; element; element = element.offsetParent) top += element.offsetTop;
  return top;
}
function scrollToTarget(hash, behavior = 'instant') {
  const target = document.getElementById(hash.slice(1));
  if (!target) return false;
  if (hash === '#about') directAboutNavigation = true;
  if (dirty) measure();
  const index = internships.findIndex(internship => `#${internship.id}` === hash);
  const project = projects.find(project => `#${project.id}` === hash);
  // Anchor positions must not follow the opening window's temporary transform.
  const targetTop = layoutTop(target);
  // Sticky cards report their pinned position; navigation needs their original position.
  const projectTop = project ? scrollY + project.parentElement.getBoundingClientRect().top
    + projects.slice(0, projects.indexOf(project)).reduce((height, item) => height + item.offsetHeight, 0) : 0;
  const top = reducedMotion.matches ? targetTop - 100
    : hash === '#works' ? innerHeight * .67
    : index >= 0 && internshipPinned ? trackTop + trackTravel * (index + .12) / internships.length
    : hash === '#internship' ? trackTop
    : project ? projectTop - 100
    : targetTop - 100;
  scrollTo({ top, behavior: reducedMotion.matches ? 'instant' : behavior });
  return true;
}
document.addEventListener('click', event => {
  if (event.defaultPrevented) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (menu.matches(':popover-open')) menu.hidePopover();
  // Explicit navigation reveals the destination even when scroll motion is paused.
  if (paused) requestAnimationFrame(() => render(true));
  if (scrollToTarget(link.hash, paused || event.detail === 0 ? 'instant' : 'smooth')) {
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    if (event.detail === 0) {
      render();
      const target = document.querySelector(link.hash);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }
});
addEventListener('hashchange', () => {
  directAboutNavigation = location.hash === '#about';
  scrollToTarget(location.hash);
  queueRender();
});

const finder = document.querySelector('.finder');
const finderHome = document.querySelector('#finder-home');
const finderProjects = document.querySelector('#finder-projects');
const finderBack = document.querySelector('.finder-back');
const finderProjectLinks = [...finder.querySelectorAll('[data-finder-open]')];
const finderMenu = document.querySelector('#finder-context-menu');
const finderOpen = finderMenu.querySelector('button');
const finderPanel = document.querySelector('.workspace-panel');
const finderDemo = document.querySelector('.finder-demo');
const finderDemoMenu = finderDemo.querySelector('.finder-demo-menu');
const finderPointer = finderDemo.querySelector('.finder-demo-pointer');
const finderAbout = finderHome.querySelector('[href="#about"]');
const aboutWindow = document.querySelector('.about-window');
let finderDemoSuppressed = false;
let directAboutNavigation = location.hash === '#about';
function renderFinderDemo(force) {
  if (reducedMotion.matches || paused && force !== true) {
    finderDemo.hidden = true;
    finderAbout.classList.remove('is-demo-target');
    aboutWindow.classList.remove('is-opening');
    return;
  }
  const start = innerHeight * .75;
  const progress = clamp((scrollY - start) / (workspace.offsetHeight - innerHeight - start));
  const ease = value => value * value * (3 - 2 * value);
  if (progress === 0) finderDemoSuppressed = false;
  // A deep link skips the first opening only; returning to Finder restores the scene.
  if (progress < .8 && finderPanel.classList.contains('is-exited')) directAboutNavigation = false;
  const direct = progress >= .8 && (finderDemoSuppressed || directAboutNavigation || aboutWindow.matches(':focus-within'));
  const opening = direct ? 1 : ease(clamp((progress - .8) / .2));
  finderPanel.classList.toggle('is-exited', opening === 1);
  aboutWindow.classList.toggle('is-opening', opening > 0 && opening < 1);
  aboutWindow.style.setProperty('--about-transform', 'none');
  aboutWindow.style.setProperty('--about-clip', opening === 1 ? 'none' : 'inset(50%)');
  if (opening > 0 && opening < 1) {
    const folder = finderAbout.querySelector('.folder-icon').getBoundingClientRect();
    const scale = folder.width / aboutWindow.offsetWidth * (1 - opening) + opening;
    const height = (folder.height * (1 - opening) + innerHeight * opening) / scale;
    const x = folder.left * (1 - opening);
    const y = (folder.top - aboutWindow.offsetTop + scrollY) * (1 - opening);
    const radius = 12 * (1 - opening) / scale;
    aboutWindow.style.setProperty('--about-transform', `translate(${x}px, ${y}px) scale(${scale})`);
    aboutWindow.style.setProperty('--about-clip', `inset(0 0 ${Math.max(0, aboutWindow.offsetHeight - height)}px 0 round ${radius}px)`);
    aboutWindow.style.setProperty('--about-window-height', `${height}px`);
    aboutWindow.style.setProperty('--about-radius', `${radius}px`);
    aboutWindow.style.setProperty('--about-border-width', `${1 / scale}px`);
    aboutWindow.style.setProperty('--about-chrome-y', `${-100 * clamp((opening - .85) / .15)}%`);
  }
  const visible = !finderDemoSuppressed && !finderHome.hidden && !finder.matches(':focus-within') && progress > 0 && progress < .8;
  finderDemo.hidden = !visible;
  finderAbout.classList.toggle('is-demo-target', visible && progress >= .27);
  if (!visible) return;
  const panel = finderPanel.getBoundingClientRect();
  const folder = finderAbout.querySelector('.folder-icon').getBoundingClientRect();
  const x = folder.left - panel.left + folder.width * .65;
  const y = folder.top - panel.top + folder.height * .7;
  const menuX = Math.max(16, Math.min(x + 12, panel.width - finderDemoMenu.offsetWidth - 16));
  const menuY = Math.max(16, Math.min(y + 16, panel.height - finderDemoMenu.offsetHeight - 16));
  const approach = ease(clamp(progress / .27));
  const select = ease(clamp((progress - .43) / .16));
  const press = clamp((progress - .7) / .08);
  finderDemo.dataset.step = progress < .32 ? 'approach' : progress < .59 ? 'menu' : progress < .7 ? 'hover' : 'press';
  finderDemoMenu.style.left = `${menuX}px`;
  finderDemoMenu.style.top = `${menuY}px`;
  finderDemoMenu.style.opacity = clamp((progress - .32) / .06);
  finderDemoMenu.style.transform = `scale(${.96 + .04 * clamp((progress - .32) / .06)})`;
  finderPointer.style.left = `${panel.width * .78 * (1 - approach) + x * approach + (menuX + 42 - x) * select}px`;
  finderPointer.style.top = `${panel.height * .73 * (1 - approach) + y * approach + (menuY + 19 - y) * select}px`;
  finderPointer.style.opacity = clamp(progress / .08);
  finderPointer.style.setProperty('--cursor-scale', 1 - .16 * Math.sin(press * Math.PI));
}
function stopFinderDemo() {
  finderDemoSuppressed = true;
  finderDemo.hidden = true;
  finderAbout.classList.remove('is-demo-target');
}
finder.addEventListener('pointerdown', stopFinderDemo);
finder.addEventListener('keydown', stopFinderDemo);
finder.addEventListener('focusin', () => {
  stopFinderDemo();
  if (finderPanel.classList.contains('is-exited') || aboutWindow.classList.contains('is-opening')) scrollToTarget('#works');
});
let contextTarget;
function showFinderProjects(open) {
  finderHome.hidden = open;
  finderProjects.hidden = !open;
  finderBack.disabled = !open;
  finder.querySelector('.finder-title').textContent = `Sota411 — ${open ? 'Projects' : 'Portfolio'}`;
  finder.querySelectorAll('[data-finder-count]').forEach(el => {
    el.textContent = open ? `${files.length} projects` : `${finderHome.children.length} folders`;
  });
  finder.querySelector('[data-finder-path]').textContent = open ? 'Sota411 › Projects' : 'Sota411';
  finderProjectLinks.forEach(link => link.setAttribute('aria-expanded', String(open)));
  finder.querySelector('.finder-sidebar [data-finder-open]').classList.toggle('sidebar-current', open);
  (open ? finderProjects : finderHome).scrollTop = 0;
  (open ? files[0] : finderHome.querySelector('[data-finder-open]')).focus({preventScroll:true});
}
finderProjectLinks.forEach(link => {
  link.setAttribute('aria-controls', 'finder-projects');
  link.setAttribute('aria-expanded', 'false');
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showFinderProjects(true);
  });
});
finderBack.hidden = false;
finderBack.addEventListener('click', () => showFinderProjects(false));
function openFinderMenu(target, x, y) {
  if (menu.matches(':popover-open')) menu.hidePopover();
  contextTarget?.classList.remove('is-context-target');
  contextTarget = target;
  target.focus({preventScroll:true});
  target.classList.add('is-context-target');
  finderMenu.setAttribute('aria-label', `${target.textContent.trim()}の操作`);
  finderMenu.showPopover({source:target});
  const bounds = finderMenu.getBoundingClientRect();
  finderMenu.style.left = `${Math.max(8, Math.min(x, innerWidth - bounds.width - 8))}px`;
  finderMenu.style.top = `${Math.max(8, Math.min(y, innerHeight - bounds.height - 8))}px`;
  finderOpen.focus({preventScroll:true});
}
finder.addEventListener('contextmenu', event => {
  const target = event.target.closest('.folder-link, .file-link');
  if (!target) return;
  event.preventDefault();
  openFinderMenu(target, event.clientX, event.clientY);
});
finder.addEventListener('keydown', event => {
  const target = event.target.closest('.folder-link, .file-link');
  if (!target || !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return;
  event.preventDefault();
  const bounds = target.getBoundingClientRect();
  openFinderMenu(target, bounds.left + 16, bounds.top + 48);
});
finderMenu.addEventListener('beforetoggle', event => {
  if (event.newState === 'closed') contextTarget?.classList.remove('is-context-target');
});
finderMenu.addEventListener('keydown', event => {
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) event.preventDefault();
  if (event.key === 'Escape' || event.key === 'Tab') {
    if (event.key === 'Escape') event.preventDefault();
    finderMenu.hidePopover();
    contextTarget.focus({preventScroll:true});
  }
});
finderOpen.addEventListener('click', () => {
  finderMenu.hidePopover();
  contextTarget.click();
  if (!contextTarget.hasAttribute('data-finder-open')) {
    const target = document.querySelector(contextTarget.hash);
    target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
});
const closeFinderMenu = () => {
  if (finderMenu.matches(':popover-open')) finderMenu.hidePopover();
};
// Auto popovers can dismiss on the pointerup of the right-click that opened them.
document.addEventListener('pointerdown', event => {
  if (!finderMenu.contains(event.target)) closeFinderMenu();
});
addEventListener('scroll', closeFinderMenu, {capture:true,passive:true});
addEventListener('resize', closeFinderMenu, {passive:true});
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
