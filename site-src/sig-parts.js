// Columns: torso, rear thigh, rear shin, front thigh, front boot,
// red upper arm, red hand, near arm, head, loose hair.
// Rest → compress → reach → cross → push → settle → rest.
const poses = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-10, 22, -35, -24, 20, 28, -20, -20, 10, -9],
  [12, -40, 50, 32, -18, -65, 25, 35, -15, 14],
  [-8, 20, -50, -35, 30, 45, -35, -40, 12, -18],
  [14, -32, 35, 40, -22, -55, 40, 32, -12, 16],
  [-6, 15, -20, -17, 13, 22, -17, -18, 8, -10],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];
const names = [
  "torso",
  "rear-leg",
  "rear-shin",
  "front-leg",
  "front-boot",
  "red-arm",
  "red-hand",
  "near-arm",
  "head",
  "hair",
];

export function bindParts(svg) {
  const joints = names.map((name) => {
    const element = svg.querySelector("#sig-" + name);
    if (!element || !element.hasAttribute("data-joint"))
      throw new Error("Missing Sig joint: " + name);
    return { element, pivot: element.dataset.joint };
  });
  return (progress) => {
    if (!Number.isFinite(progress) || progress < 0 || progress > 1)
      throw new Error("Invalid Sig pose position");
    const position = progress * (poses.length - 1);
    const index = Math.min(poses.length - 2, Math.floor(position));
    const t = position - index;
    // Cubic interpolation shares velocity across pose boundaries.
    joints.forEach(({ element, pivot }, column) => {
      const a = poses[Math.max(0, index - 1)][column];
      const b = poses[index][column],
        c = poses[index + 1][column];
      const d = poses[Math.min(poses.length - 1, index + 2)][column];
      const angle =
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t * t +
          (-a + 3 * b - 3 * c + d) * t * t * t);
      const lift =
        column === 0 ? -14 * Math.sin(progress * Math.PI * 3) ** 2 : 0;
      element.setAttribute(
        "transform",
        `translate(0 ${lift}) rotate(${angle} ${pivot})`,
      );
    });
  };
}
