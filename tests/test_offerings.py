from io import StringIO
import unittest

from backend.offerings import HEADERS, read_offerings


def parse(rows):
    return read_offerings(StringIO(','.join(HEADERS) + '\n' + rows))


class ImportTests(unittest.TestCase):
    def test_group_and_preserve(self):
        item, = parse('X,"Art, I",3,A,TTH 10:30AM - 12:00NN,R1,One,6\n'
                      'X,"Art, I",3,A,TUE 01:00PM - 03:00PM,R2,Two,6')
        self.assertEqual(item.units, 3)
        self.assertEqual([m.day for m in item.meetings], ['T', 'R', 'T'])
        self.assertEqual(item.meetings[0].end, 720)
        self.assertEqual(item.meetings[2].start, 780)
        self.assertEqual(item.meetings[2].instructor, 'Two')
        self.assertEqual(item.meetings[2].room, 'R2')

    def test_unknown_times(self):
        a, b = parse('X,Test,[1.5],A,SASU -,---,---,0\nX,Test,3,B,---,---,---,2')
        self.assertTrue(a.bracketed)
        self.assertEqual(a.units, 1.5)
        self.assertEqual([m.day for m in a.meetings], ['S', 'U'])
        self.assertIsNone(a.meetings[0].start)
        self.assertIsNone(b.meetings[0].day)

    def test_reject_corruption(self):
        row = 'X,Test,3,A,MW 09:00AM - 10:00AM,R1,One,6\n'
        for rows in ['', row * 2, row.replace('MW', 'XYZ'), row.replace('10:', '08:'),
                     row + row.replace('MW', 'TTH').replace(',6', ',2')]:
            with self.assertRaises(ValueError):
                parse(rows)
