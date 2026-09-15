"""Preserve every source RGB pixel as native SVG paths; no embedded bitmaps.

Run with Python + Pillow + NumPy and rsvg-convert installed on this workstation.
Output assets and the source atlas live in img/sig/action/.
"""

from collections import defaultdict
from pathlib import Path
import json
import subprocess
import tempfile

import numpy as np
from PIL import Image

DIRECTORY = Path(__file__).resolve().parents[1] / "img/sig/action"
SOURCE = DIRECTORY / "source-atlas.png"


def vectorize(pixels):
    runs = defaultdict(list)
    for y, row in enumerate(pixels):
        boundaries = np.r_[
            0, np.flatnonzero(np.any(row[1:] != row[:-1], axis=1)) + 1, len(row)
        ]
        for left, right in zip(boundaries[:-1], boundaries[1:]):
            color = tuple(int(value) for value in row[left])
            if color == (255, 255, 255):
                continue
            width = right - left
            runs[color].append(f"M{left},{y}h{width}v1h-{width}z")
    height, width = pixels.shape[:2]
    # ponytail: exact pixel paths favor fidelity over editable semantic shapes;
    # review the 10-frame sample before extending this format to 100+ frames.
    paths = []
    for color, commands in runs.items():
        red, green, blue = color
        fill = f'fill="#{red:02x}{green:02x}{blue:02x}"'
        paths.append(f'<path {fill} d="{"".join(commands)}"/>')
    paths = "".join(paths)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
        f'viewBox="0 0 {width} {height}" shape-rendering="crispEdges">'
        f'<rect width="{width}" height="{height}" fill="#fff"/>{paths}</svg>'
    )


def main():
    atlas = Image.open(SOURCE).convert("RGB")
    width, height = atlas.size
    records = []
    with tempfile.TemporaryDirectory(prefix="sig-vector-check-") as temporary:
        for index in range(10):
            column, row = index % 5, index // 5
            bounds = (
                round(column * width / 5),
                round(row * height / 2),
                round((column + 1) * width / 5),
                round((row + 1) * height / 2),
            )
            original = atlas.crop(bounds)
            original.save(DIRECTORY / f"frame-{index + 1:02}.png")
            pixels = np.asarray(original)
            target = DIRECTORY / f"frame-{index + 1:02}.svg"
            target.write_text(vectorize(pixels), encoding="utf-8")
            rendered = Path(temporary) / "render.png"
            subprocess.run(["rsvg-convert", str(target), "-o", str(rendered)], check=True)
            actual = np.asarray(Image.open(rendered).convert("RGB"))
            different = int(np.count_nonzero(np.any(actual != pixels, axis=2)))
            if different:
                raise ValueError(f"{target.name}: {different} pixels do not match")
            records.append({
                "svg": f"img/sig/action/{target.name}",
                "png": f"img/sig/action/frame-{index + 1:02}.png",
                "width": original.width,
                "height": original.height,
                "bounds": bounds,
                "differentPixels": different,
                "svgBytes": target.stat().st_size,
            })
            print(f"{target.name}: exact RGB match, {target.stat().st_size:,} bytes")
    (DIRECTORY / "frames.json").write_text(
        json.dumps({"source": SOURCE.name, "frames": records}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
