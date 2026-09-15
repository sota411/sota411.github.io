"""Trace the approved drawing into editable four-color cubic Bezier paths.

Requires the workstation's Pillow, NumPy, OpenCV and Potrace.
The old pixel-run assets remain as source references, not runtime assets.
"""
from pathlib import Path
import json
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'img/sig/action/frame-01.png'
PALETTE = ['#ffffff', '#173355', '#21bcde', '#ff343e']


def absolute_path(data, height):
    tokens = re.findall(r'[A-Za-z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?', data)
    cursor = 0
    command = None
    x = y = start_x = start_y = 0
    result = []
    while cursor < len(tokens):
        if tokens[cursor].isalpha():
            command = tokens[cursor]
            cursor += 1
        upper = command.upper()
        if upper == 'Z':
            result.append('Z')
            x, y = start_x, start_y
            command = None
            continue
        if upper not in ('M', 'L', 'C'):
            raise ValueError(f'Unsupported Potrace path command: {command}')
        size = 6 if upper == 'C' else 2
        values = list(map(float, tokens[cursor:cursor + size]))
        cursor += size
        if command.islower():
            values = [v + (x if i % 2 == 0 else y) for i, v in enumerate(values)]
        x, y = values[-2:]
        if upper == 'M':
            start_x, start_y = x, y
        result.append(upper + ' '.join(f'{v / 10 if i % 2 == 0 else height - v / 10:.2f}' for i, v in enumerate(values)))
        if upper == 'M':
            command = 'l' if command.islower() else 'L'
    return ' '.join(result)


def classify(image):
    pixels = np.asarray(image).astype(float)
    palette = np.array([[int(color[i:i+2], 16) for i in (1, 3, 5)] for color in PALETTE])
    ink = 255 - palette[1:]
    darkness = 255 - pixels[:, :, None]
    alpha = np.clip(np.sum(darkness * ink, axis=3) / np.sum(ink * ink, axis=1), 0, 1)
    error = np.sum((darkness - alpha[:, :, :, None] * ink) ** 2, axis=3)
    choice = np.argmin(error, axis=2)
    coverage = np.take_along_axis(alpha, choice[:, :, None], axis=2)[:, :, 0]
    labels = np.where(coverage > .40, choice + 1, 0)
    return labels


def trace(labels, silhouette_size=13):
    paths = []
    with tempfile.TemporaryDirectory(prefix='sig-trace-') as directory:
        directory = Path(directory)
        for index, color in enumerate(PALETTE):
            if index == 0:
                # Bridge white cuff/sole stripes before filling the silhouette,
                # so background effects cannot show through the white costume.
                occupied = (labels != 0).astype('uint8')
                closed = cv2.morphologyEx(occupied, cv2.MORPH_CLOSE, np.ones((silhouette_size, silhouette_size), dtype='uint8'))
                silhouette = Image.fromarray(np.where(closed | occupied, 0, 255).astype('uint8')).copy()
                ImageDraw.floodfill(silhouette, (0, 0), 128)
                mask = Image.fromarray(np.where(np.asarray(silhouette) != 128, 0, 255).astype('uint8')).convert('1')
            else:
                mask = Image.fromarray(np.where(labels == index, 0, 255).astype('uint8')).convert('1')
            bitmap, vector = directory / 'mask.pbm', directory / 'trace.svg'
            mask.save(bitmap)
            subprocess.run(['potrace', str(bitmap), '-s', '-o', str(vector), '-t', '1', '-a', '1', '-O', '0.15'], check=True)
            for path in ET.parse(vector).getroot().iter('{http://www.w3.org/2000/svg}path'):
                data = absolute_path(path.attrib['d'], labels.shape[0])
                paths.append(f'<path fill="{color}" d="{data}"/>')
    return paths


def main():
    image = Image.open(SOURCE).convert('RGB')
    paths = trace(classify(image))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {image.width} {image.height}" width="{image.width}" height="{image.height}" class="sig-rig" aria-hidden="true"><g id="sig-character">' + ''.join(paths) + '</g></svg>'
    destination = ROOT / 'img/sig/rig.svg'
    destination.write_text(svg, encoding='utf-8')
    assert '<image' not in svg and 'C' in svg and len(svg) < 60_000
    print(json.dumps({'paths': len(paths), 'bytes': len(svg), 'source': str(SOURCE.relative_to(ROOT))}))


if __name__ == '__main__':
    main()
