"""Android 16 capture regression. Run on a disposable English emulator only."""
import hashlib
import re
import struct
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

APP = 'app.trainingcourt.mobile.captureqa'
RECEIVER = 'app.trainingcourt.testreceiver'
SERIAL = sys.argv[1]
if not re.fullmatch('emulator-[0-9]+', SERIAL):
    raise SystemExit('Pass a disposable emulator serial')


def adb(*args):
    return subprocess.check_output(['adb', '-s', SERIAL, *args], timeout=30)


def shell(*args):
    return adb('shell', *args).decode().strip()


def wait(check, message, seconds=30):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        result = check()
        if result:
            return result
        time.sleep(.4)
    raise AssertionError(message)


def find(label, chooser=False):
    try:
        xml = shell('rm -f /data/local/tmp/tc-capture.xml; uiautomator dump /data/local/tmp/tc-capture.xml >/dev/null 2>&1; cat /data/local/tmp/tc-capture.xml 2>/dev/null')
        tree = ET.fromstring(xml)
    except (subprocess.CalledProcessError, ET.ParseError):
        return None  # No accessibility root yet during activity transitions.
    for node in tree.iter('node'):
        if node.get('package') != ('com.android.intentresolver' if chooser else APP):
            continue
        if label in (node.get('text'), node.get('content-desc')):
            return node.get('bounds')


def tap(label, chooser=False):
    bounds = wait(lambda: find(label, chooser), 'Missing: ' + label)
    x, y, u, v = map(int, re.findall(r'\d+', bounds))
    shell('input', 'tap', str((x+u)//2), str((y+v)//2))


def link(path, label):
    shell('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d',
          "'trainingcourt://" + path + "'", '-p', APP)
    wait(lambda: find(label), 'Route failed: ' + path, 55)


def photos():
    rows = shell('content query --uri content://media/external/images/media --projection _id:owner_package_name '
                 f"--where \"owner_package_name='{APP}'\"")
    assert rows.startswith(('Row:', 'No result')), 'MediaStore unavailable'
    return set(re.findall(r'_id=(\d+)', rows))


def snapshots():
    return re.findall(r'ReactNative-snapshot-image\d+\.png', shell('run-as', APP, 'ls', 'cache'))


def preview():
    baseline = set(snapshots())  # Old cache entries may survive process termination.
    tap('Tournament screenshot')
    wait(lambda: find('Save to Photos'), 'No preview')
    files = list(set(snapshots()) - baseline)
    assert len(files) == 1, f'Expected one capture, saw {len(files)}'
    png = adb('exec-out', 'run-as', APP, 'cat', 'cache/'+files[0])
    assert png[:8] == b'\x89PNG\r\n\x1a\n'
    size = struct.unpack('>II', png[16:24])
    assert size[0] == 1080 and size[1] > 1080, size
    return png, baseline


def close(baseline):
    tap('Close')
    wait(lambda: find('Tournament screenshot'), 'One Close did not return to the detail screen', 8)
    assert not set(snapshots()) - baseline, 'Capture left behind'


def test_save():
    before = photos()
    png, baseline = preview()
    assert photos() == before, 'Preview saved without permission'
    tap('Save to Photos')
    wait(lambda: find('Saved'), 'Save did not finish')
    added = wait(lambda: photos()-before, 'No new MediaStore image')
    assert len(added) == 1
    saved = adb('exec-out', 'content', 'read', '--uri', 'content://media/external/images/media/'+added.pop())
    assert png == saved, 'Saved image differs from preview'
    close(baseline)
    print('PASS Save to Photos', hashlib.sha256(saved).hexdigest(), flush=True)


def test_share():
    shell('run-as', RECEIVER, 'rm', '-f', 'files/digest')
    before = photos()
    png, baseline = preview()
    tap('Share')
    wait(lambda: 'com.android.intentresolver' in shell('dumpsys window | grep mCurrentFocus'),
         'Android chooser did not open')
    if not find('TC PNG Check', chooser=True):
        # Expand the collapsed Android 16 sheet on the 1080x2400 Medium Phone AVD.
        shell('input swipe 512 1900 512 400 500')
    tap('TC PNG Check', chooser=True)
    wait(lambda: find('Close'), 'Share receiver did not return')
    digest = adb('exec-out', 'run-as', RECEIVER, 'cat', 'files/digest')
    assert hashlib.sha256(png).digest() == digest, 'Receiver could not read the preview PNG'
    assert photos() == before, 'Sharing wrote a photo'
    close(baseline)
    print('PASS local share receiver', digest.hex(), flush=True)


if __name__ == '__main__':
    for pkg in (APP, RECEIVER):
        assert shell('pm', 'path', pkg).startswith('package:'), pkg
    shell('am', 'force-stop', APP)
    shell('am', 'start', '-n', APP+'/app.trainingcourt.mobile.MainActivity')
    wait(lambda: find('Explore demo data'), 'Not a demo-capable test install', 60)
    link('?demo=1', 'Battle Logs')
    link('tournaments/demo-t-1', 'Las Vegas Regionals')
    link('tournaments/demo-t-3', 'Portland Regionals')
    test_save()
    link('tournaments/demo-t-1', 'Las Vegas Regionals')
    test_share()
    print('PASS Vegas → Portland → Vegas: one PNG and one Close')
