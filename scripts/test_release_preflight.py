import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image
import release_preflight as check
from release_preflight import signing_issue


class Signing(unittest.TestCase):
    def test_debug_is_blocked_even_if_pinned(self):
        pin = 'ab' * 32
        self.assertIn('debug', signing_issue(f'Owner: CN=Android Debug, O=Android\n SHA256: {pin}', pin))

    def test_requires_matching_upload_certificate(self):
        pin = 'ab' * 32
        cert = ' SHA256: ' + ':'.join(['AB'] * 32)
        self.assertIsNone(signing_issue(cert, pin))
        for invalid in ['', 'cd' * 32]:
            self.assertTrue(signing_issue(cert, invalid))
        self.assertTrue(signing_issue('', pin))


class Release(unittest.TestCase):
    def test_version_and_build_must_match(self):
        expected = ('app.trainingcourt.mobile', '1.2.3', 15)
        check.identity(expected, (*expected[:2], '15'))
        for field in range(3):
            wrong = list(expected)
            wrong[field] = 'wrong'
            with self.assertRaises(ValueError):
                check.identity(expected, wrong)

    def test_reject_preview_and_demo(self):
        check.production({})
        for env in [{'TC_UPDATES_CHANNEL': 'preview'}, {'EXPO_PUBLIC_TC_DEMO': '1'}]:
            with self.assertRaises(ValueError):
                check.production(env)

    def test_artwork_count_dimensions_and_duplicates(self):
        with TemporaryDirectory() as folder:
            path = Path(folder)
            for i in range(6):
                Image.new('RGB', (10, 20), (i, 0, 0)).save(path / f'{i}.png')
            check.artwork(path, (10, 20))
            with self.assertRaises(ValueError):
                check.artwork(path, (20, 10))
            (path / '5.png').write_bytes((path / '0.png').read_bytes())
            with self.assertRaises(ValueError):
                check.artwork(path, (10, 20))
            (path / '5.png').unlink()
            with self.assertRaises(ValueError):
                check.artwork(path, (10, 20))
