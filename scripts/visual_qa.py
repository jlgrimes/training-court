"""Capture one Training Court demo screen, not a full user journey."""
import argparse
import re
import subprocess
import time
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

# Screen-specific labels: the tab bar is visible on unrelated screens too.
TARGETS = {
    'tournament': ('tournaments/demo-t-1', ('las vegas regionals', 'rounds')),
    'tournaments': ('tournaments', ('las vegas regionals', 'league cup')),
    'stats': ('stats', ('your decks', 'win rate')),
    'replay': ('logs/demo-log-1', ('all turns',)),
    'logs': ('', ('battle logs', 'today')),
}


def link(screen):
    return f'trainingcourt://{TARGETS[screen][0]}?demo=1'


def matches(screen, text):
    normalized = re.sub(r'\s+', ' ', text.lower())
    return all(label in normalized for label in TARGETS[screen][1])


def compare(before, after):
    if before.size != after.size:
        raise ValueError('Capture at the same resolution and orientation')
    a, b = before.convert('RGB'), after.convert('RGB')
    delta = ImageChops.difference(a, b)
    red, green, blue = delta.split()
    mask = ImageChops.lighter(red, ImageChops.lighter(green, blue)).point(lambda p: 255 if p else 0)
    sheet = Image.new('RGB', (a.width * 3, a.height + 62), '#161820')
    draw = ImageDraw.Draw(sheet)
    for i, (title, frame) in enumerate([('Before', a), ('After', b), ('Difference', delta)]):
        sheet.paste(frame, (i * a.width, 62))
        draw.text((i * a.width + 12, 8), title, font_size=38)
    return sheet, mask.histogram()[255]


def run(*cmd):
    return subprocess.check_output(cmd, timeout=12, stderr=subprocess.PIPE)


def verify(path, screen):
    text = run('tesseract', str(path), 'stdout').decode()
    return matches(screen, text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('screen', choices=TARGETS)
    src = parser.add_mutually_exclusive_group(required=True)
    src.add_argument('--android')
    src.add_argument('--ios')
    src.add_argument('--image', type=Path)
    parser.add_argument('--display', type=int)
    parser.add_argument('--before', type=Path)
    parser.add_argument('--current', action='store_true', help='Do not navigate; capture current demo screen')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if args.before and not verify(args.before, args.screen):
        parser.error('baseline does not match requested screen')
    args.out.mkdir(parents=True, exist_ok=False)
    path = args.out / 'screen.png'
    if args.image:
        Image.open(args.image).save(path)
    else:
        adb = ['adb', '-s', args.android]
        sim = ['xcrun', 'simctl']
        if not args.current:
            if args.android:
                for url in dict.fromkeys([link('logs'), link(args.screen)]):
                    run(*adb, 'shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', url, 'app.trainingcourt.mobile')
                    time.sleep(0.8)
            else:
                run(*sim, 'openurl', args.ios, link(args.screen))
        for attempt in range(4):
            time.sleep(0.7)
            if args.android:
                path.write_bytes(run(*adb, 'exec-out', 'screencap', '-p'))
            else:
                display = [f'--display={args.display}'] if args.display else []
                run(*sim, 'io', args.ios, 'screenshot', *display, str(path))
            if verify(path, args.screen):
                break
    if not verify(path, args.screen):
        parser.error(f'wrong screen or unreadable labels; inspect {path}')
    print('Verified', args.screen, path)
    if args.before:
        sheet, changed = compare(Image.open(args.before), Image.open(path))
        sheet.thumbnail((1650, 1600))
        sheet.save(args.out / 'comparison.png')
        print(changed, 'changed pixels including system UI; inspect comparison.png')


if __name__ == '__main__':
    main()
