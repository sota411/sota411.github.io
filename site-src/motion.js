const scene = document.querySelector("#ambient-scene");
const figure = document.querySelector(".ambient-figure");
const toggle = document.querySelector("#motion-toggle");
const status = document.querySelector("#background-status");
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = preference.matches;
let pending = false;
let frames = [];
let currentFrame = 0;
// x (vw), y (vh), scale, camera roll: anticipation, leap, spin, strike, landing.
const camera = [
  [0, 0, 1.1, -8],
  [-8, 12, 0.85, -18],
  [9, -18, 0.95, 16],
  [-12, -5, 1.3, -24],
  [8, -12, 1.08, 28],
  [-6, 8, 1.18, -14],
  [-15, -5, 1.55, 8],
  [8, -12, 1.1, -16],
  [-8, 14, 0.9, 10],
  [0, 0, 1.1, -8],
];

function render() {
  pending = false;
  if (reduced) return;
  const distance = Math.max(
    1,
    document.documentElement.scrollHeight - innerHeight,
  );
  const position = Math.max(0, Math.min(9, (scrollY / distance) * 9));
  const index = Math.min(8, Math.floor(position));
  const fraction = position - index;
  const eased = fraction * fraction * (3 - 2 * fraction);
  const values = camera[index].map(
    (value, i) => value + (camera[index + 1][i] - value) * eased,
  );
  ["--camera-x", "--camera-y", "--camera-scale", "--camera-roll"].forEach(
    (name, i) => scene.style.setProperty(name, values[i]),
  );
  const frame = Math.round(position);
  if (frame !== currentFrame) {
    frames[currentFrame].hidden = true;
    frames[frame].hidden = false;
    currentFrame = frame;
  }
  scene.dataset.frame = frame;
  scene.dataset.position = position.toFixed(6);
  scene.style.setProperty("--scene-progress", position / 9);
  scene.style.setProperty("--orbit", position * 85);
  // One broad wipe at each drawing change, never a timed flashing loop.
  const wipe = Math.max(0, 1 - Math.abs((position % 1) - 0.5) / 0.17);
  const impact = Math.max(0, 1 - Math.abs(position - 6) / 0.8);
  const landing = Math.max(0, 1 - Math.abs(position - 8) / 0.7);
  scene.style.setProperty("--wipe", wipe);
  scene.style.setProperty("--impact", impact);
  scene.style.setProperty("--landing", landing);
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

async function loadFrames() {
  const response = await fetch("img/sig/action/frames.json");
  if (!response.ok)
    throw new Error("Frame manifest loading failed: " + response.status);
  const manifest = await response.json();
  if (
    !Array.isArray(manifest.frames) ||
    manifest.frames.length !== camera.length
  ) {
    throw new Error("The animation requires ten drawings");
  }
  const base = document.querySelector(".scene-frame--base");
  const loaded = await Promise.all(
    manifest.frames.map(async (frame, index) => {
      if (
        typeof frame.svg !== "string" ||
        !/^img\/sig\/action\/frame-\d{2}\.svg$/.test(frame.svg)
      ) {
        throw new Error("Invalid SVG frame path");
      }
      const image = index === 0 ? base : new Image();
      image.alt = "";
      image.classList.add("scene-frame");
      image.src = frame.svg;
      image.decoding = "async";
      image.hidden = index !== 0;
      await image.decode();
      return image;
    }),
  );
  loaded.slice(1).forEach((image) => figure.append(image));
  return loaded;
}

loadFrames().then(
  (loaded) => {
    frames = loaded;
    toggle.hidden = false;
    scene.dataset.ready = "true";
    scene.dataset.frame = "0";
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
    console.error("Could not load animation drawings", error);
  },
);
