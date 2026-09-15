// Shared anatomical controls deform the cubic paths without swapping drawings.
const controls = [
  [100, 378],
  [110, 344],
  [111, 290],
  [139, 240],
  [305, 369],
  [288, 343],
  [235, 295],
  [176, 252],
  [208, 172],
  [183, 135],
  [157, 87],
  [232, 44],
  [239, 183],
  [273, 235],
  [300, 276],
  [230, 116],
  [203, 93],
  [258, 96],
  [253, 141],
];
// Feet stay planted during anticipation; knees and hips move before takeoff.
const poses = [
  { at: 0, points: controls },
  {
    at: 0.23,
    points: [
      [100, 378],
      [110, 344],
      [80, 309],
      [143, 273],
      [305, 369],
      [288, 343],
      [267, 316],
      [183, 282],
      [216, 213],
      [190, 179],
      [171, 140],
      [246, 95],
      [242, 224],
      [286, 253],
      [315, 272],
      [240, 157],
      [213, 134],
      [268, 137],
      [263, 182],
    ],
  },
  {
    at: 0.37,
    points: [
      [102, 378],
      [112, 337],
      [126, 281],
      [153, 227],
      [305, 369],
      [283, 333],
      [242, 277],
      [184, 238],
      [217, 149],
      [190, 111],
      [164, 62],
      [239, 21],
      [246, 160],
      [290, 199],
      [319, 233],
      [240, 91],
      [213, 68],
      [268, 71],
      [263, 116],
    ],
  },
  {
    at: 0.58,
    points: [
      [134, 284],
      [139, 265],
      [108, 239],
      [154, 180],
      [310, 284],
      [287, 271],
      [253, 216],
      [188, 191],
      [225, 114],
      [197, 81],
      [172, 30],
      [245, 0],
      [253, 127],
      [285, 157],
      [306, 191],
      [248, 64],
      [221, 41],
      [276, 44],
      [271, 89],
    ],
  },
  {
    at: 0.79,
    points: [
      [100, 378],
      [110, 344],
      [89, 310],
      [146, 271],
      [305, 369],
      [288, 343],
      [258, 315],
      [182, 280],
      [211, 206],
      [187, 176],
      [160, 128],
      [229, 88],
      [240, 217],
      [273, 263],
      [289, 304],
      [233, 154],
      [206, 131],
      [261, 134],
      [256, 179],
    ],
  },
  { at: 1, points: controls },
];

// Affine moving least squares (Schaefer et al., 2006).
// Cache linear weights once; only control destinations change during playback.
function weights(x, y) {
  const distances = controls.map(([px, py]) => (px - x) ** 2 + (py - y) ** 2);
  const exact = distances.findIndex((distance) => distance < 0.000001);
  if (exact >= 0) return controls.map((_, i) => Number(i === exact));
  const w = distances.map((distance) => 1 / distance ** 2);
  const sum = w.reduce((a, b) => a + b, 0);
  const cx = controls.reduce((v, p, i) => v + w[i] * p[0], 0) / sum;
  const cy = controls.reduce((v, p, i) => v + w[i] * p[1], 0) / sum;
  let a = 0,
    b = 0,
    d = 0;
  controls.forEach(([px, py], i) => {
    a += w[i] * (px - cx) ** 2;
    b += w[i] * (px - cx) * (py - cy);
    d += w[i] * (py - cy) ** 2;
  });
  const determinant = a * d - b * b;
  if (!(determinant > 0)) throw new Error("Degenerate character controls");
  const vx = (d * (x - cx) - b * (y - cy)) / determinant;
  const vy = (a * (y - cy) - b * (x - cx)) / determinant;
  return controls.map(
    ([px, py], i) => w[i] / sum + w[i] * ((px - cx) * vx + (py - cy) * vy),
  );
}

function targetAt(progress) {
  const index = Math.max(0, poses.findIndex((pose) => pose.at >= progress) - 1);
  const a = poses[index],
    b = poses[index + 1];
  const t = Math.max(0, Math.min(1, (progress - a.at) / (b.at - a.at)));
  const eased = t * t * (3 - 2 * t);
  return a.points.map((point, i) =>
    point.map((v, j) => v + (b.points[i][j] - v) * eased),
  );
}

export function bindRig(svg) {
  const paths = [...svg.querySelectorAll("#sig-character path")].map(
    (element) => {
      const data = element.getAttribute("d");
      const tokens = data.match(/[MLCZ]|-?\d+(?:\.\d+)?/g);
      if (!tokens || /[^MLCZ\d.\s-]/.test(data))
        throw new Error("Unsupported character path");
      const commands = [];
      for (let i = 0; i < tokens.length; ) {
        const type = tokens[i++];
        const size = { M: 2, L: 2, C: 6, Z: 0 }[type];
        if (size === undefined) throw new Error("Invalid character geometry");
        const points = [];
        for (let j = 0; j < size; j += 2) {
          const x = Number(tokens[i++]),
            y = Number(tokens[i++]);
          if (!Number.isFinite(x) || !Number.isFinite(y))
            throw new Error("Invalid character point");
          points.push({ x, y, w: weights(x, y) });
        }
        commands.push({ type, points });
      }
      return {
        element,
        commands,
        hair: element.getAttribute("fill") === "#21bcde",
      };
    },
  );
  if (paths.length === 0) throw new Error("Character paths are missing");
  return (progress) => {
    if (!Number.isFinite(progress) || progress < 0 || progress > 1)
      throw new Error("Invalid animation position");
    const target = targetAt(progress);
    const lag =
      Math.sin(progress * Math.PI * 2) * Math.sin(progress * Math.PI) * 5;
    for (const { element, commands, hair } of paths) {
      const data = commands
        .map(
          ({ type, points }) =>
            type +
            points
              .map(({ x, y, w }) => {
                let px = 0,
                  py = 0;
                w.forEach((weight, i) => {
                  px += weight * target[i][0];
                  py += weight * target[i][1];
                });
                if (hair) {
                  const tip = Math.max(0, (x - 230) / 90);
                  px += lag * tip;
                  py += lag * tip * 0.5;
                }
                // The coat tail follows the jump with a small shared deformation.
                const cloth =
                  Math.exp(-((x - 112) ** 2 + (y - 218) ** 2) / 1200) * lag;
                px -= cloth;
                py += cloth * 0.4;
                return px.toFixed(2) + " " + py.toFixed(2);
              })
              .join(" "),
        )
        .join(" ");
      element.setAttribute("d", data);
    }
    svg.dataset.pose = progress.toFixed(6);
  };
}
