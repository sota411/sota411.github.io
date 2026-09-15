import { bindRig } from "./sig-rig.js";

const scene = document.querySelector("#ambient-scene");
const figure = document.querySelector(".ambient-figure");
const toggle = document.querySelector("#motion-toggle");
const status = document.querySelector("#background-status");
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = preference.matches;
let pending = false;
let pose;

function render() {
  pending = false;
  if (reduced) return;
  const distance = Math.max(
    1,
    document.documentElement.scrollHeight - innerHeight,
  );
  const progress = Math.max(0, Math.min(1, scrollY / distance));
  pose(progress);
  scene.dataset.position = (progress * 9).toFixed(6);
  scene.style.setProperty("--scene-progress", progress);
  scene.style.setProperty("--camera-x", Math.sin(progress * Math.PI * 2) * 3);
  scene.style.setProperty("--camera-y", 0);
  scene.style.setProperty(
    "--camera-scale",
    1 + Math.sin(progress * Math.PI) * 0.08,
  );
  scene.style.setProperty(
    "--camera-roll",
    Math.sin(progress * Math.PI * 2) * -4,
  );
  scene.style.setProperty("--orbit", progress * 160);
  scene.style.setProperty(
    "--impact",
    Math.max(0, 1 - Math.abs(progress - 0.37) / 0.1),
  );
  scene.style.setProperty(
    "--landing",
    Math.max(0, 1 - Math.abs(progress - 0.79) / 0.1),
  );
}

function schedule() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(render);
  }
}

function setMotion(value) {
  reduced = value;
  toggle.setAttribute("aria-pressed", String(value));
  toggle.textContent = value ? "動きを再開する" : "動きを止める";
  if (!value) schedule();
}

async function loadRig() {
  const response = await fetch("img/sig/rig.svg");
  if (!response.ok)
    throw new Error("Character SVG loading failed: " + response.status);
  const documentSvg = new DOMParser().parseFromString(
    await response.text(),
    "image/svg+xml",
  );
  if (
    documentSvg.querySelector("parsererror") ||
    documentSvg.documentElement.localName !== "svg"
  ) {
    throw new Error("Invalid character SVG");
  }
  const svg = document.importNode(documentSvg.documentElement, true);
  const animate = bindRig(svg);
  animate(0);
  figure.append(svg);
  document.querySelector(".scene-frame--base").hidden = true;
  return animate;
}

loadRig().then(
  (animate) => {
    pose = animate;
    toggle.hidden = false;
    scene.dataset.ready = "true";
    setMotion(reduced);
    toggle.addEventListener("click", () => setMotion(!reduced));
    preference.addEventListener("change", (event) => setMotion(event.matches));
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    addEventListener("pageshow", schedule);
  },
  (error) => {
    status.textContent =
      "背景の動きを読み込めませんでした。ページを再読み込みしてください。";
    status.hidden = false;
    console.error("Could not load character animation", error);
  },
);
