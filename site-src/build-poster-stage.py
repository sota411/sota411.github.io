"""Reconstruct the red-orbit composition from the original 3x3 poster."""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import json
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
