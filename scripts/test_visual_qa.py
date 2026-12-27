import unittest
import visual_qa as qa
from PIL import Image


class Target(unittest.TestCase):
    def test_direct_demo_link(self):
        self.assertEqual(qa.link('tournament'), 'trainingcourt://tournaments/demo-t-1?demo=1')
        with self.assertRaises(KeyError):
            qa.link('delete')

    def test_tab_text_alone_is_not_evidence(self):
        self.assertFalse(qa.matches('stats', 'Battle Logs Tournaments Stats Profile'))
        self.assertTrue(qa.matches('stats', 'Your decks\nWin rate'))
        self.assertFalse(qa.matches('tournament', 'Tournaments Las Vegas Regionals'))
        self.assertTrue(qa.matches('tournament', 'Las Vegas Regionals\nROUNDS'))

    def test_comparison_rejects_unmatched_inputs(self):
        a = Image.new('RGB', (100, 220))
        b = a.copy()
        b.putpixel((15, 45), (255, 255, 255))
        self.assertEqual(qa.compare(a, b)[1], 1)
        self.assertEqual(qa.compare(a, a)[1], 0)
        with self.assertRaises(ValueError):
            qa.compare(a, Image.new('RGB', (200, 440)))
