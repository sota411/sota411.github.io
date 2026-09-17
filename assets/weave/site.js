const root = document.documentElement;
const hero = document.querySelector('.weave-hero');
const nav = document.querySelector('.site-nav');
const motionButton = document.querySelector('#motion-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const animations = new Map();
const ease = 'cubic-bezier(.22, .7, .16, 1)';
let userPaused = false;
let heroVisible = true;
let frame = 0;
let targetX = 0;
let targetY = 0;
let driftX = 0;
let driftY = 0;

const motionEnabled = () => !userPaused && !reducedMotion.matches;

function animate(element, frames, options, { ambient = false, inHero = false } = {}) {
  if (!motionEnabled() && !ambient) return;
  const animation = element.animate(frames, options);
  animations.set(animation, { ambient, inHero });
  animation.addEventListener('finish', () => animations.delete(animation), { once: true });
  animation.addEventListener('cancel', () => animations.delete(animation), { once: true });
  if (document.hidden || (inHero && !heroVisible) || !motionEnabled()) animation.pause();
  return animation;
}

function updatePlayback() {
  for (const [animation, { ambient, inHero }] of animations) {
    if (!motionEnabled() && !ambient) {
      animation.finish();
    } else if (!motionEnabled() || document.hidden || (inHero && !heroVisible)) {
      animation.pause();
    } else {
      animation.play();
    }
  }
}

function applyMotionPreference() {
  root.dataset.motion = motionEnabled() ? 'on' : 'off';
  motionButton.setAttribute('aria-pressed', String(!motionEnabled()));
  motionButton.setAttribute('aria-label', motionEnabled() ? 'アニメーションを停止する' : 'アニメーションを再開する');
  motionButton.querySelector('.motion-label').textContent = motionEnabled() ? 'Motion on' : 'Motion off';
  motionButton.querySelector('.motion-symbol').textContent = motionEnabled() ? 'Ⅱ' : '▷';
  motionButton.disabled = reducedMotion.matches;
  motionButton.title = reducedMotion.matches ? '端末の設定に合わせて動きを抑えています' : '';
  if (!motionEnabled()) {
    cancelAnimationFrame(frame);
    frame = 0;
    targetX = targetY = driftX = driftY = 0;
    hero.style.setProperty('--drift-x', '0px');
    hero.style.setProperty('--drift-y', '0px');
  }
  updatePlayback();
}

motionButton.hidden = false;
motionButton.addEventListener('click', () => {
  userPaused = !userPaused;
  applyMotionPreference();
});
reducedMotion.addEventListener('change', applyMotionPreference);
document.addEventListener('visibilitychange', updatePlayback);
applyMotionPreference();

// Six strands arrive at different times; their paper-coloured beds make the weave.
for (const path of document.querySelectorAll('[data-draw]')) {
  const length = path.getTotalLength();
  const delay = Number(path.dataset.delay);
  for (const stroke of [path.previousElementSibling, path]) {
    stroke.style.strokeDasharray = `${length} ${length}`;
    animate(stroke, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], {
      duration: 2600, delay, easing: 'cubic-bezier(.42, 0, .18, 1)', fill: 'backwards',
    }, { inHero: true });
  }
}
document.querySelectorAll('[data-stitch]').forEach((stitch, index) => {
  animate(stitch, [{ opacity: 0 }, { opacity: 1 }], {
    duration: 550, delay: 1450 + index * 300, fill: 'backwards', easing: ease,
  }, { inHero: true });
});
for (const element of document.querySelectorAll('[data-intro]')) {
  animate(element, [{ opacity: 0, transform: 'translateY(13px)' }, { opacity: 1, transform: 'translateY(0)' }], {
    duration: 1100, delay: Number(element.dataset.intro), easing: ease, fill: 'backwards',
  }, { inHero: true });
}
document.querySelectorAll('.thread').forEach((thread, index) => {
  const horizontal = thread.dataset.axis === 'y';
  const offset = horizontal ? 'translateY(-2.5px)' : 'translateX(2px)';
  animate(thread, [{ transform: 'translate(0, 0)' }, { transform: offset }, { transform: 'translate(0, 0)' }], {
    duration: 7600 + index * 570, delay: 4000 + index * 230, iterations: Infinity, easing: 'ease-in-out',
  }, { ambient: true, inHero: true });
});

// A little tension, release and settling, on both hover and keyboard focus.
const plucks = new Map();
function setActiveProject(project) {
  if (!project) {
    delete hero.dataset.activeInk;
    return;
  }
  if (hero.dataset.activeInk === project.dataset.ink) return;
  hero.dataset.activeInk = project.dataset.ink;
  if (!motionEnabled()) return;
  hero.querySelectorAll(`.thread[data-ink="${project.dataset.ink}"]`).forEach(thread => {
    const axis = thread.dataset.axis === 'x' ? 'X' : 'Y';
    thread.querySelectorAll('path').forEach(path => {
      plucks.get(path)?.cancel();
      const animation = animate(path, [
        { transform: `translate${axis}(0px)` },
        { transform: `translate${axis}(-4px)`, offset: .22 },
        { transform: `translate${axis}(2px)`, offset: .48 },
        { transform: `translate${axis}(-.8px)`, offset: .72 },
        { transform: `translate${axis}(0px)` },
      ], { duration: 1050, easing: 'ease-out' }, { inHero: true });
      plucks.set(path, animation);
    });
  });
}
for (const project of document.querySelectorAll('.hero-work')) {
  project.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') setActiveProject(project);
  });
  project.addEventListener('pointerleave', () => setActiveProject(document.activeElement.closest?.('.hero-work')));
  project.addEventListener('focusin', () => setActiveProject(project));
  project.addEventListener('focusout', event => setActiveProject(event.relatedTarget?.closest?.('.hero-work')));
}

function renderDrift() {
  frame = 0;
  if (!motionEnabled() || !heroVisible || document.hidden) return;
  driftX += (targetX - driftX) * .075;
  driftY += (targetY - driftY) * .075;
  hero.style.setProperty('--drift-x', `${driftX.toFixed(2)}px`);
  hero.style.setProperty('--drift-y', `${(driftY - Math.min(scrollY * .015, 11)).toFixed(2)}px`);
  if (Math.abs(targetX - driftX) + Math.abs(targetY - driftY) > .025) frame = requestAnimationFrame(renderDrift);
}
function queueDrift() {
  if (!frame && motionEnabled() && heroVisible && !document.hidden) frame = requestAnimationFrame(renderDrift);
}
hero.addEventListener('pointermove', event => {
  if (!finePointer.matches || event.pointerType === 'touch') return;
  const rect = hero.getBoundingClientRect();
  targetX = ((event.clientX - rect.left) / rect.width - .5) * 5;
  targetY = ((event.clientY - rect.top) / rect.height - .5) * 4;
  queueDrift();
}, { passive: true });
hero.addEventListener('pointerleave', () => { targetX = targetY = 0; queueDrift(); });
function onScroll() {
  const stuck = hero.getBoundingClientRect().bottom <= 0;
  nav.classList.toggle('is-stuck', stuck);
  nav.querySelector('.nav-home').tabIndex = stuck ? 0 : -1;
  queueDrift();
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll, { passive: true });
onScroll();
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  updatePlayback();
}, { threshold: 0 }).observe(hero);

// Animate only when content enters the view; content is never hidden waiting for JS.
const revealObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const element = entry.target;
    if (element.matches('[data-scroll-line]')) {
      const length = element.getTotalLength();
      element.style.strokeDasharray = `${length} ${length}`;
      animate(element, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: 1450, easing: ease });
    } else {
      animate(element, [{ opacity: .25, transform: 'translateY(22px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 850, easing: ease });
    }
    revealObserver.unobserve(element);
  }
}, { threshold: .12 });
document.querySelectorAll('[data-reveal], [data-scroll-line]').forEach(element => revealObserver.observe(element));

const navObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    nav.querySelectorAll('.nav-links a').forEach(link => {
      if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
}, { rootMargin: '-20% 0px -65% 0px' });
document.querySelectorAll('#works, #about, #articles, #contact').forEach(section => navObserver.observe(section));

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
    if (!expanded) document.querySelector('#articles').scrollIntoView({ behavior: motionEnabled() ? 'smooth' : 'instant' });
  });
}
