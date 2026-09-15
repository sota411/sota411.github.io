const root = document.documentElement;
const story = document.querySelector("#scroll-story");
const stage = document.querySelector(".story-stage");
const image = document.querySelector(".story-image");
const picker = document.querySelector(".frame-picker");
const buttons = [...picker.querySelectorAll("button")];
const chapters = [...document.querySelectorAll("[data-chapter]")];
const counter = document.querySelector("#frame-count");
const toggle = document.querySelector("#motion-toggle");
const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
let reduced = preference.matches;
let start = 0;
let distance = 1;
let pending = false;

function render() {
  pending = false;
  if (reduced) return;
  const progress = Math.max(
    0,
    Math.min(1, (window.scrollY - start) / distance),
  );
  const frame = Math.min(8, Math.floor(progress * 9));
  stage.style.setProperty("--progress", progress);
  if (story.dataset.frame === String(frame) && image.style.transform) return;
  story.dataset.frame = String(frame);
  image.style.transform = `translate(${(-(frame % 3) * 100) / 3}%, ${(-Math.floor(frame / 3) * 100) / 3}%)`;
  counter.textContent = String(frame + 1).padStart(2, "0");
  buttons.forEach((button, index) => {
    if (index === frame) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  chapters.forEach((chapter, index) => {
    chapter.hidden = index !== Math.floor(frame / 3);
  });
}

function schedule() {
  if (!pending) {
    pending = true;
    window.requestAnimationFrame(render);
  }
}

function measure() {
  start = story.getBoundingClientRect().top + window.scrollY;
  distance = Math.max(1, story.offsetHeight - stage.offsetHeight);
  schedule();
}

function setMotion(value, preservePosition = true) {
  // Keep the reader's current content in view when the long intro collapses.
  const oldEnd = start + story.offsetHeight;
  const oldY = window.scrollY;
  reduced = value;
  root.classList.toggle("motion-reduced", reduced);
  toggle.setAttribute("aria-pressed", String(reduced));
  toggle.textContent = reduced ? "動きを有効にする" : "動きを減らす";
  picker.hidden = reduced;
  if (reduced) {
    image.style.removeProperty("transform");
    chapters.forEach((chapter, index) => {
      chapter.hidden = index !== 0;
    });
  }
  measure();
  if (!preservePosition) return;
  if (oldY >= oldEnd)
    window.scrollTo(0, oldY + start + story.offsetHeight - oldEnd);
  else if (oldY > start) window.scrollTo(0, start);
}

image.decode().then(
  () => {
    root.classList.add("motion-ready");
    toggle.hidden = false;
    setMotion(reduced, false);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("pageshow", measure);
    new ResizeObserver(measure).observe(stage);
    preference.addEventListener("change", (event) => setMotion(event.matches));
    toggle.addEventListener("click", () => setMotion(!reduced));
    buttons.forEach((button, index) =>
      button.addEventListener("click", () => {
        window.scrollTo({
          top: start + (distance * (index + 0.25)) / 9,
          behavior: "instant",
        });
      }),
    );
    // Enabling the pinned intro changes anchor positions after image decoding.
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  },
  (error) => {
    document.querySelector(".art-error").hidden = false;
    console.error("Portfolio illustration failed to decode", error);
  },
);
