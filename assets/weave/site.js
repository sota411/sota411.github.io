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

// Both endpoints use the same hand-authored SVG commands. Only their coordinates
// change, so the curves can unfold without a morphing library or new path topology.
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
let previousProgress = -1;
let activeSection = '';

function render() {
  frame = 0;
  if (document.hidden) return;
  const moving = motionEnabled();
  const heroBounds = hero.getBoundingClientRect();
  const travel = Math.max(1, heroBounds.height - screen.offsetHeight);
  const progress = moving ? clamp(-heroBounds.top / travel) : 0;
  nav.classList.toggle('is-stuck', scrollY > 40);
  // Measure the destination too, so a fast scroll or deep link cannot skip the
  // observer threshold and leave the previous chapter highlighted.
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
    const mobile = innerWidth <= 700;
    firstName.style.transform = `translate(${-progress * (mobile ? 6 : 8)}vw, ${-progress * 65}px) rotate(${-progress * 3}deg)`;
    lastName.style.transform = `translate(${progress * (mobile ? 2 : 5)}vw, ${progress * 50}px)`;
    heroSig.style.transform = `translate(${-progress * (mobile ? 8 : 17)}vw, ${progress * (mobile ? 12 : 15)}vh) rotate(${-progress * 7}deg)`;
    previousProgress = progress;
  }
  hero.style.setProperty('--drift-x', `${moving ? pointerX : 0}px`);
  hero.style.setProperty('--drift-y', `${moving ? pointerY : 0}px`);
  for (const { element, inks, layers } of scenes) {
    const bounds = element.getBoundingClientRect();
    const sceneProgress = clamp((innerHeight - bounds.top) / (innerHeight + bounds.height));
    // Reset offscreen layers too: resizing and changing motion preferences must
    // not leave stale transforms on the next scene the visitor reaches.
    for (const [index, ink] of inks.entries()) {
      ink.style.strokeDasharray = '1';
      ink.style.strokeDashoffset = moving ? String(1 - clamp(sceneProgress * 1.7 - index * .09)) : '0';
    }
    for (const layer of layers) {
      const horizontal = layer.hasAttribute('data-float-x');
      const distance = Number(horizontal ? layer.dataset.floatX : layer.dataset.float);
      const offset = moving ? (sceneProgress - .5) * distance : 0;
      layer.style.transform = `${horizontal ? 'translateX' : 'translateY'}(${offset.toFixed(2)}px)`;
    }
  }
  updatePlayback();
}

function queueRender() {
  if (!frame) frame = requestAnimationFrame(render);
}

function applyMotionPreference() {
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
document.addEventListener('visibilitychange', () => { updatePlayback(); queueRender(); });
addEventListener('scroll', queueRender, { passive: true });
addEventListener('resize', () => { previousProgress = -1; queueRender(); }, { passive: true });
hero.addEventListener('pointermove', event => {
  if (!motionEnabled() || !finePointer.matches || event.pointerType === 'touch') return;
  pointerX = (event.clientX / innerWidth - .5) * 14;
  pointerY = (event.clientY / innerHeight - .5) * 10;
  queueRender();
}, { passive: true });
hero.addEventListener('pointerleave', () => { pointerX = pointerY = 0; queueRender(); });
applyMotionPreference();

for (const path of hero.querySelectorAll('[data-draw]')) {
  animate(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
    duration: 2200, delay: Number(path.dataset.delay), fill: 'backwards', easing: 'cubic-bezier(.42, 0, .18, 1)',
  });
}
for (const element of hero.querySelectorAll('[data-intro]')) {
  animate(element, [{ opacity: 0, translate: '0 50px' }, { opacity: 1, translate: '0 0' }], {
    duration: 1350, delay: Number(element.dataset.intro), fill: 'backwards', easing: ease,
  });
}
for (const [index, thread] of [...hero.querySelectorAll('.thread')].entries()) {
  animate(thread, [{ transform: 'translate(0, 0)' }, { transform: `translate(${index % 2 ? -5 : 5}px, 4px)` }, { transform: 'translate(0, 0)' }], {
    duration: 7000 + index * 700, iterations: Infinity, easing: 'ease-in-out',
  }, true);
}

// Content is present before JS runs. Entry motion never gates reading or links.
const revealObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    animate(target, [{ opacity: .35, translate: '0 45px' }, { opacity: 1, translate: '0 0' }], { duration: 1100, easing: ease });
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
    queueRender();
  });
}
