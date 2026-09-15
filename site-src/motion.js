import { bindParts } from "./sig-parts.js";

const scene = document.querySelector("#ambient-scene");
const stage = document.querySelector(".poster-stage");
const toggle = document.querySelector("#motion-toggle");
const status = document.querySelector("#background-status");
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = preference.matches;
let pending = false;
let layers;
let poseSig;

function phase(p, start, end) {
  const t = Math.max(0, Math.min(1, (p - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function render() {
  pending = false;
  if (reduced) return;
  const distance = Math.max(
    1,
    document.documentElement.scrollHeight - innerHeight,
  );
  const p = Math.max(0, Math.min(1, scrollY / distance));
  scene.dataset.position = (p * 9).toFixed(6);
  poseSig(p);
  const a = phase(p, 0, 0.7),
    b = phase(p, 0.08, 0.95);
  const c = phase(p, 0, 1),
    d = phase(p, 0.2, 1);
  // Far disc, orbit bands and near planes have separate motion and timing.
  layers.disc.setAttribute(
    "transform",
    `translate(${160 * a} ${-700 * a}) scale(${1 + 0.1 * a})`,
  );
  layers.rim.setAttribute(
    "transform",
    `translate(${-40 * b} ${-300 * b}) rotate(${-75 * b} 1300 -50)`,
  );
  layers.arc.setAttribute(
    "transform",
    `translate(${90 * c} ${120 * Math.sin(Math.PI * c) - 320 * c}) rotate(${100 * c} 1300 -50)`,
  );
  layers.arc.setAttribute("r", 684 - 80 * Math.sin(Math.PI * c));
  layers.hairline.setAttribute(
    "transform",
    `translate(${-30 * d} ${-80 * d}) rotate(${-140 * d} 1300 -50)`,
  );
  layers.hairline.setAttribute("r", 707 + 90 * d);
  layers.ribbon.setAttribute(
    "d",
    `M${830 - 90 * b} ${1100 - 270 * b} L${1630 + 90 * c} ${670 - 480 * c} L1830 ${1220 - 50 * b}Z`,
  );
  layers.floor.setAttribute(
    "transform",
    `translate(${100 * d} ${-410 * d}) rotate(${-10 * d} 1350 900)`,
  );
  layers.cut.setAttribute(
    "d",
    `M${970 + 150 * d} ${1130 - 350 * c} L1670 ${779 - 510 * b} L${1677 + 10 * b} ${789 - 430 * b} L${992 + 220 * d} ${1170 - 210 * c}Z`,
  );
  layers.rail.setAttribute(
    "transform",
    `translate(${-70 * c} ${-550 * c}) rotate(${9 * c} 1350 900)`,
  );
  layers.shadow.setAttribute(
    "transform",
    `translate(${1170 - 50 * b} ${646 + 25 * b}) rotate(${-9 + 50 * b}) scale(${1 - 0.4 * b})`,
  );
  layers.traveler.setAttribute(
    "transform",
    `translate(${1185 - 50 * b} ${495 + 25 * b}) scale(.76) rotate(${-22 * b} 75 110)`,
  );
  layers["rim-tail"].setAttribute(
    "transform",
    `translate(${160 * c} ${-160 * c}) rotate(${65 * c} 1300 -50)`,
  );
  layers["arc-tail"].setAttribute(
    "transform",
    `translate(${-80 * a} ${140 * a}) rotate(${-110 * a} 1300 -50)`,
  );
  layers.splinter.setAttribute(
    "transform",
    `translate(${-240 * b} ${-360 * b}) rotate(${95 * b} 1520 800)`,
  );
  layers.sliver.setAttribute(
    "transform",
    `translate(${100 * c} ${-170 * c}) rotate(${-65 * c} 1280 790)`,
  );
  layers.chip.setAttribute(
    "transform",
    `translate(${-160 * d} ${210 * d}) rotate(${240 * d} 1430 662)`,
  );
  layers.seam.setAttribute(
    "transform",
    `translate(${-120 * a} ${-420 * a}) rotate(${12 * a} 1470 950)`,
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

async function loadPoster() {
  const response = await fetch("img/sig/poster-stage.svg");
  if (!response.ok)
    throw new Error("Poster loading failed: " + response.status);
  const documentSvg = new DOMParser().parseFromString(
    await response.text(),
    "image/svg+xml",
  );
  if (
    documentSvg.querySelector("parsererror") ||
    documentSvg.documentElement.localName !== "svg"
  ) {
    throw new Error("Invalid poster SVG");
  }
  const svg = document.importNode(documentSvg.documentElement, true);
  const result = {};
  for (const name of [
    "disc",
    "rim",
    "arc",
    "hairline",
    "ribbon",
    "floor",
    "cut",
    "rail",
    "shadow",
    "traveler",
    "rim-tail",
    "arc-tail",
    "splinter",
    "sliver",
    "chip",
    "seam",
  ]) {
    result[name] = svg.querySelector("#poster-" + name);
    if (!result[name]) throw new Error("Missing poster layer: " + name);
  }
  poseSig = bindParts(svg);
  stage.append(svg);
  document.querySelector(".scene-frame--base").hidden = true;
  return result;
}

loadPoster().then(
  (result) => {
    layers = result;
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
    console.error("Could not load poster background", error);
  },
);
