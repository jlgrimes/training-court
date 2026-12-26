"""Local Training Court store checks. Never builds, signs, uploads or publishes."""
import argparse
import hashlib
import json
import os
import plistlib
import re
import subprocess
import tempfile
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

MOBILE = Path(__file__).resolve().parents[1] / 'mobile'
PACKAGE = 'app.trainingcourt.mobile'
URL = 'https://updates.trainingcourt.app/manifest'


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def identity(expected, actual):
    require(list(map(str, actual)) == list(map(str, expected)), f'expected app/version/build {expected}')


def production(env):
    require(env.get('EXPO_PUBLIC_TC_DEMO') != '1', 'demo mode enabled')
    require(env.get('TC_UPDATES_CHANNEL', 'production') == 'production', 'non-production channel')


def screenshot_digest(image, name):
    # Keep the exact row-major RGB comparison without materializing a second
    # full-size image and bytes object for each concurrent artwork check.
    digest = hashlib.sha256()
    check_alpha = image.has_transparency_data
    for top in range(0, image.height, 128):
        with image.crop((0, top, image.width, min(top + 128, image.height))) as strip:
            if check_alpha:
                require(strip.convert('RGBA').getchannel('A').getextrema()[0] == 255,
                        f'{name}: transparent pixels')
            digest.update(strip.convert('RGB').tobytes())
    return digest.digest()


def artwork(folder, size):
    files = sorted(folder.glob('*.png'))
    require(len(files) == 6, f'expected six final PNGs in {folder.name}, found {len(files)}')
    seen = set()
    for file in files:
        with Image.open(file) as image:
            require(image.format == 'PNG' and image.size == size, f'{file.name}: expected PNG {size}')
            seen.add(screenshot_digest(image, file.name))
    require(len(seen) == 6, 'duplicate screenshots')


def signing_issue(certificate, expected):
    if 'android debug' in certificate.lower():
        return 'Android debug certificate: use the Play upload key'
    pins = re.findall(r'^\s*SHA256:\s*([a-fA-F0-9:]+)', certificate, re.M)
    pin = expected.replace(':', '').lower()
    if not re.fullmatch('[a-f0-9]{64}', pin):
        return 'supply the Play upload certificate SHA-256 via --upload-sha256'
    if [p.replace(':', '').lower() for p in pins] != [pin]:
        return 'unexpected or missing Android upload certificate'
    return None


def run(*cmd, data=None, timeout=90):
    result = subprocess.run(cmd, cwd=MOBILE, capture_output=True, input=data, timeout=timeout,
                            env={**os.environ, 'CI': '1', 'LC_ALL': 'C'})
    require(result.returncode == 0, f'{Path(cmd[0]).name} failed ({result.returncode}); run this check separately')
    return result.stdout.decode(errors='replace').strip()


def runtime(platform, embedded):
    output = run('node_modules/.bin/expo-updates', 'runtimeversion:resolve', '--platform', platform)
    match = re.search(r'"runtimeVersion"\s*:\s*"([a-f0-9]{40})"', output)
    require(match and match[1] == embedded.decode().strip(), 'embedded fingerprint differs from local runtime')


def ios(ipa, expected):
    base = 'Payload/TrainingCourt.app/'
    with zipfile.ZipFile(ipa) as z:
        require(not z.testzip(), 'corrupt IPA')
        info = plistlib.loads(z.read(base + 'Info.plist'))
        identity(expected, [info[k] for k in ('CFBundleIdentifier', 'CFBundleShortVersionString', 'CFBundleVersion')])
        cfg = plistlib.loads(z.read(base + 'Expo.plist'))
        require(cfg['EXUpdatesEnabled'] and cfg['EXUpdatesURL'] == URL and cfg['EXUpdatesCodeSigningCertificate']
                and cfg['EXUpdatesRequestHeaders']['expo-channel-name'] == 'production'
                and cfg['EXUpdatesRuntimeVersion'] == 'file:fingerprint', 'unexpected iOS updates configuration')
        runtime('ios', z.read(base + 'EXUpdates.bundle/fingerprint'))
        require(z.getinfo(base + 'main.jsbundle').file_size > 0, 'missing JS')
        profile = plistlib.loads(run('security', 'cms', '-D', data=z.read(base + 'embedded.mobileprovision')).encode())
        ent = profile['Entitlements']
        require(not ent.get('get-task-allow') and ent.get('beta-reports-active')
                and ent['application-identifier'].endswith('.' + PACKAGE)
                and not profile.get('ProvisionsAllDevices') and 'ProvisionedDevices' not in profile
                and profile['ExpirationDate'] > datetime.now(timezone.utc).replace(tzinfo=None),
                'expected unexpired App Store distribution profile')
        with tempfile.TemporaryDirectory() as tmp:
            # Extract only regular payload content; never run anything in the archive.
            z.extractall(tmp, [n for n in z.namelist() if n.startswith(base)])
            run('codesign', '--verify', '--strict', '--deep', Path(tmp) / base)


def android(aab, expected):
    cache = Path(os.getenv('GRADLE_USER_HOME', Path.home() / '.gradle')) / 'caches/modules-2/files-2.1'
    jars = []
    for group in ('com.android.tools.build/aapt2-proto', 'com.google.protobuf/protobuf-java'):
        candidates = [p for p in (cache / group).glob('*/*/*.jar') if not p.name.endswith(('-sources.jar', '-javadoc.jar'))]
        require(candidates, 'missing Gradle cache for ' + group)
        jars.append(str(max(candidates, key=lambda p: p.stat().st_mtime)))
    with zipfile.ZipFile(aab) as z:
        require(not z.testzip(), 'corrupt AAB')
        lines = run('java', '-cp', os.pathsep.join(jars), Path(__file__).with_name('ReadBundleManifest.java').resolve(),
                    data=z.read('base/manifest/AndroidManifest.xml')).splitlines()
        identity(expected, lines[:3])
        require(lines[3] in ('', 'false'), 'debuggable Android app')
        cfg = dict(line.split('=', 1) for line in lines[4:])
        require(cfg['ENABLED'] == 'true' and cfg['EXPO_UPDATE_URL'] == URL and cfg['CODE_SIGNING_CERTIFICATE']
                and json.loads(cfg['UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY'])['expo-channel-name'] == 'production',
                'unexpected Android updates configuration')
        require(z.getinfo('base/assets/index.android.bundle').file_size > 0, 'missing JS')
        runtime('android', z.read('base/assets/fingerprint'))


def signing(aab, pin):
    result = run('jarsigner', '-J-Duser.language=en', '-verify', aab)
    require('jar verified.' in result and 'unsigned entries' not in result, 'unverified or partly unsigned bundle')
    issue = signing_issue(run('keytool', '-J-Duser.language=en', '-printcert', '-jarfile', aab), pin)
    if issue:
        raise ValueError(issue)


def gate(name, fn, *args):
    try:
        fn(*args)
    except Exception as error:
        reason = str(error) if isinstance(error, (ValueError, FileNotFoundError, KeyError)) else type(error).__name__
        return f'BLOCK  {name}: {reason}'
    return f'PASS   {name}'


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--jobs', type=int, choices=(1, 2, 3), default=3,
                        help='concurrent checks (default 3, use 1 on a busy machine)')
    for flag in ('ipa', 'aab', 'assets'):
        parser.add_argument('--' + flag, type=Path)
    parser.add_argument('--upload-sha256', default='', help='public Play upload certificate fingerprint')
    args = parser.parse_args()
    app = json.loads((MOBILE / 'app.json').read_text())['expo']
    version = app['version']
    ios_build, code = app['ios']['buildNumber'], app['android']['versionCode']
    print(f'Training Court {version} | iOS {ios_build} | Android {code}', flush=True)
    work = Path.home() / 'Developer' / ('tc-' + version.replace('.', '') + '-work') / 'rel'
    ipa = (args.ipa or work / f'export-b{ios_build}/TrainingCourt.ipa').resolve()
    aab = (args.aab or MOBILE / 'android/app/build/outputs/bundle/release/app-release.aab').resolve()
    assets = args.assets or Path.home() / 'Developer/tc-store-assets'
    for file in (ipa, aab):
        if file.is_file():
            with file.open('rb') as stream:
                print(file, hashlib.file_digest(stream, 'sha256').hexdigest())
    head = run('git', 'rev-parse', 'HEAD')
    print('Source:', head)
    results = []

    def config():
        production(os.environ)
        require(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version) and int(ios_build) > 0 and int(code) > 0,
                'invalid version or build number')
        require(app['ios']['bundleIdentifier'] == app['android']['package'] == PACKAGE and
                app['runtimeVersion']['policy'] == 'fingerprint' and app['updates']['enabled'] and
                app['updates']['url'] == URL and app['updates']['codeSigningCertificate'], 'unexpected app.json settings')

    def source():
        require(run('git', 'branch', '--show-current') in ('main', 'mobile/release-' + version), 'wrong release branch')
        require(head == run('git', 'rev-parse', 'HEAD') and not run('git', 'status', '--porcelain'), 'changed or dirty checkout')

    checks = [('config and shell environment', config),
              ('IPA identity, updates, profile and signature', ios, ipa, (PACKAGE, version, ios_build)),
              ('AAB identity, updates and integrity', android, aab, (PACKAGE, version, code)),
              ('AAB signing', signing, aab, args.upload_sha256),
              ('typecheck', run, 'npm', 'run', 'typecheck'),
              ('lint', run, 'npm', 'run', 'lint'),
              ('Jest', lambda: run('npm', 'test', '--', '--watchman=false', '--runInBand', timeout=600))]
    for group, size in [('iphone', (1320, 2868)), ('duo-real', (2853, 2007)), ('android', (1080, 2400))]:
        checks.append((group + ' artwork', artwork, assets / group, size))
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = [pool.submit(gate, *task) for task in checks]
        for future in futures:
            results.append(future.result())
            print(results[-1], flush=True)
    results.append(gate('source', source))
    print(results[-1])
    ota = gate('OTA (separate)', run, 'node', 'scripts/ship-ota.mjs', '--check', '--message', 'Local preflight')
    print(ota if ota.startswith('PASS') else 'OTA    blocked; see mobile/scripts/ship-ota.mjs --check for target and tree checks')
    failed = any(line.startswith('BLOCK') for line in results)
    print('NOT READY' if failed else 'LOCAL CHECKS PASSED — pending manual review')
    print('Manual: verify store build history, source and demo-free build provenance, device QA and store listings.')
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
