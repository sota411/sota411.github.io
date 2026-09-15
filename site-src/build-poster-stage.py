"""Reconstruct the red-orbit composition from the original 3x3 poster."""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import json
import re
import cv2
import numpy as np
from PIL import Image

spec = spec_from_file_location('tracer', Path(__file__).with_name('build-sig-rig.py'))
tracer = module_from_spec(spec)
spec.loader.exec_module(tracer)
root = Path(__file__).resolve().parents[1]
source = Image.open(root / 'img/sig/motion-poster.png').convert('RGB')
panel = source.crop((420, 0, 832, 407))
labels = tracer.classify(panel)

# The navy shapes belong to the distant figure. Isolate its small red hand
# from the large disc, and its hair from the cyan orbital lines.
red = (labels == 3).astype('uint8')
count, components, stats, _ = cv2.connectedComponentsWithStats(red)
large = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
labels[components == large] = 0
y, x = np.indices(labels.shape)
labels[(labels == 3) & ~((x > 330) & (y > 290) & (y < 360))] = 0
labels[(labels == 2) & ~((x > 263) & (x < 336) & (y > 232) & (y < 298))] = 0
labels[(x < 247) | (y < 175)] = 0
labels = labels[175:395, 247:398]
figure = ''.join(tracer.trace(labels, silhouette_size=5))
# Partition the original drawing, retaining its paths once in <defs>.
# Boundaries sit at the costume's white joint bands; one-pixel overlap
# prevents antialiasing seams when the neutral pose is assembled.
y, x = np.indices(labels.shape)
parts = np.zeros(labels.shape, dtype='uint8')
parts[(y < 82) & (x < 95)] = 1
parts[y < 55] = 2
parts[(y > 137) & (x < 80)] = 3
parts[(y > 165) & (x < 80)] = 4
parts[(x > 78) & (y > 108)] = 5
parts[(x > 92) & (y > 134)] = 6
parts[(x < 43) & (y > 112) & (y < 145)] = 7
head = cv2.dilate((labels == 2).astype('uint8'), np.ones((3,3), dtype='uint8'))
cv2.fillPoly(head, [np.array([[43,118],[75,119],[73,129],[61,133],[44,126]])], 1)
parts[head.astype(bool)] = 8
parts[(labels == 2) & ((x < 38) | ((x < 54) & (y < 82)))] = 9
names = ['torso', 'rear-leg', 'rear-shin', 'front-leg', 'front-boot',
         'red-arm', 'red-hand', 'near-arm', 'head', 'hair']
clips = []
bounds = {}
for index, name in enumerate(names):
    mask = cv2.dilate((parts == index).astype('uint8'), np.ones((3,3), dtype='uint8'))
    outlines = ''.join(tracer.trace(mask, silhouette_size=1))
    boundary = ''.join(re.findall(r'<path fill="#173355"[^>]+/>', outlines))
    assert boundary, f'Missing body part: {name}'
    clips.append(f'<clipPath id="clip-{name}">{boundary}</clipPath>')
    py, px = np.where(mask & (labels > 0))
    bounds[name] = f'{px.min()-1} {py.min()-1} {px.max()+1} {py.max()+1}'

def limb(name, pivot, children=''):
    px, py = pivot
    radius = {'rear-shin': 12, 'front-leg': 11, 'front-boot': 9}.get(name, 7)
    joint = '' if name in ('torso', 'head', 'hair') else (
        f'<circle cx="{px}" cy="{py}" r="{radius}" fill="#173355"/>')
    if name == 'torso':
        # Reconstruct the shirt hidden by the head before moving the head away.
        joint = '<path fill="#173355" d="M45 94Q65 76 91 94L99 124Q81 143 48 144L33 125Z"/>'
    return (f'<g id="sig-{name}" data-joint="{px} {py}" data-bounds="{bounds[name]}">{joint}'
            f'<g clip-path="url(#clip-{name})"><use href="#sig-source"/></g>{children}</g>')

body = limb('torso', (64,114),
    limb('rear-leg', (76,80), limb('rear-shin', (72,55))) +
    limb('front-leg', (48,140), limb('front-boot', (38,165))) +
    limb('red-arm', (86,113), limb('red-hand', (101,138))) +
    limb('near-arm', (39,117)) +
    limb('head', (61,113), limb('hair', (57,100))))
figure = '<defs><g id="sig-source">' + figure + '</g>' + ''.join(clips) + '</defs>' + body
svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000" class="poster-scene" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="1600" height="1000" fill="#ffffff"/>
<g id="poster-orbit">
  <circle id="poster-disc" cx="1300" cy="-50" r="600" fill="#ff343e"/>
  <circle id="poster-rim" cx="1300" cy="-50" r="642" fill="none" stroke="#ff343e" stroke-width="32" stroke-dasharray="1800 2234"/>
  <circle id="poster-rim-tail" cx="1300" cy="-50" r="642" fill="none" stroke="#ff343e" stroke-width="32" stroke-dasharray="1120 2914" stroke-dashoffset="-1900"/>
  <circle id="poster-arc" cx="1300" cy="-50" r="684" fill="none" stroke="#21bcde" stroke-width="13" stroke-dasharray="1800 2498"/>
  <circle id="poster-arc-tail" cx="1300" cy="-50" r="684" fill="none" stroke="#21bcde" stroke-width="13" stroke-dasharray="950 3348" stroke-dashoffset="-2080"/>
  <circle id="poster-hairline" cx="1300" cy="-50" r="707" fill="none" stroke="#21bcde" stroke-width="3" stroke-dasharray="3700 743"/>
</g>
<g id="poster-planes">
  <path id="poster-ribbon" fill="#21bcde" d="M830 1100 1630 670 1830 1220Z"/>
  <path id="poster-floor" fill="#173355" d="M910 1230 1740 750 1970 1220Z"/>
  <path id="poster-cut" fill="#ffffff" d="M970 1130 1670 779 1677 789 992 1170Z"/>
  <path id="poster-rail" fill="#173355" d="M836 1090 1550 704 1567 708 877 1100Z"/>
  <path id="poster-seam" fill="#ffffff" d="M1290 1050 1640 846 1640 854 1310 1050Z"/>
</g>
<path id="poster-splinter" fill="#ff343e" d="M1490 825 1580 769 1552 810 1483 840Z"/>
<path id="poster-sliver" fill="#21bcde" d="M1240 808 1322 753 1306 774 1236 821Z"/>
<path id="poster-chip" fill="#173355" d="M1410 664 1435 648 1450 658 1422 677Z"/>
<g id="poster-shadow" transform="translate(1170 646) rotate(-9)">
  <path fill="#173355" d="M32 15 0 48 -420 685 -248 720 83 52 58 22Z"/>
  <path fill="#ffffff" d="M44 50 -316 679 -296 680 52 49Z"/>
</g>
<g id="poster-traveler" transform="translate(1185 495) scale(.76)">''' + figure + '''</g>
</svg>'''
target = root / 'img/sig/poster-stage.svg'
target.write_text(svg, encoding='utf-8')
assert len(svg) < 60_000 and '<image' not in svg
print(json.dumps({'bytes': len(svg), 'reference': 'motion-poster.png, top-center panel'}))
