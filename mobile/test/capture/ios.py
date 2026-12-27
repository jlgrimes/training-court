"""Run the capture flow on a dedicated simulator; verify both Photos writes."""
import hashlib
from pathlib import Path
import subprocess
import sys
import time

from PIL import Image

udid = sys.argv[1]
mobile = Path(__file__).resolve().parents[2]
dcim = Path.home() / 'Library/Developer/CoreSimulator/Devices' / udid / 'data/Media/DCIM'


def photos():
    return {p for p in dcim.rglob('*') if p.is_file() and p.suffix.lower() == '.png'}


# Reattach XCTest after UIKit presents the React Native modal on iOS 27.
subprocess.run(['maestro', '--device', udid, 'test', 'test/capture/open-ios.yaml'],
               cwd=mobile, check=True, timeout=260)
before = photos()
subprocess.run(['maestro', '--device', udid, 'test', 'test/capture/actions-ios.yaml'],
               cwd=mobile, check=True, timeout=260)
for _ in range(20):
    if len(photos() - before) >= 2:
        break
    time.sleep(.5)
added = sorted(photos() - before)
assert len(added) == 2, f'Expected two new Photos PNGs, got {len(added)}'
# The system share sheet can rewrite PNG metadata (e.g. DPI).
def pixels(path):
    with Image.open(path) as image:
        assert image.format == 'PNG' and image.width == 1080
        return image.size, image.convert('RGBA').tobytes()


saved, shared = map(pixels, added)
assert saved == shared, 'Shared image differs from direct save'
print('PASS iOS Save to Photos and Share → Save Image', saved[0],
      hashlib.sha256(saved[1]).hexdigest())

