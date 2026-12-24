import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch

from update_offerings import collect, publish, saved_cookies, save_cookies


def row(i):
    return [f"TEST{i}", 'Lab, "A"', "3", "A", "MON 11:00AM - 12:00NN", "---", "---", "10"]


def page(start, count):
    end = min(start+99, count)
    return dict(info=f"Showing {start} to {end} of {count} entries",
                more=end<count, rows=[row(i) for i in range(start, end+1)])


class UpdateTests(unittest.TestCase):
    def test_cookie_scope_and_clear(self):
        with TemporaryDirectory() as folder:
            path = Path(folder)/".env"
            path.write_bytes(b"OTHER=example\r\n")
            cookie = dict(name="example", value="synthetic", domain=".adnu.edu.ph", path="/")
            save_cookies([cookie, dict(cookie, expires=1), dict(cookie, name="g_state"),
                          dict(cookie, domain="accounts.google.com")], path)
            self.assertEqual(saved_cookies(path), [dict(cookie, domain="services.adnu.edu.ph", secure=True)])
            save_cookies([], path)
            self.assertEqual(path.read_bytes(), b"OTHER=example\r\n")
            self.assertEqual(saved_cookies(path), [])

    def test_pagination(self):
        first, last = page(1, 101), page(101, 101)
        calls = iter([first, first, True, first, last, last])
        rows = collect(lambda _: next(calls), lambda _: None)
        self.assertEqual(rows, [row(i) for i in range(1,102)])

    def test_filtered_and_changed_totals(self):
        first, last = page(1, 101), page(101, 102)
        calls = iter([first, first, True, last, last])
        with self.assertRaisesRegex(ValueError, "changed"):
            collect(lambda _: next(calls), lambda _: None)
        first["info"] += " (filtered from 500 entries)"
        with self.assertRaisesRegex(ValueError, "unfiltered"):
            collect(lambda _: first, lambda _: None)

    def test_stalled_or_signed_out(self):
        for data in [None, page(101, 150), dict(page(1, 10), rows=[])]:
            with patch("update_offerings.monotonic", side_effect=[0,1,2,16]):
                with self.assertRaisesRegex(ValueError, "stalled"):
                    collect(lambda _: data, lambda _: None)

    def test_atomic_validation(self):
        with TemporaryDirectory() as folder:
            target = Path(folder)/"offerings.csv"
            target.write_bytes(b"previous")
            for rows in [[], [row(1),row(1)], [row(2)[:-1]], [row("a")[:1]+["=1"]+row(1)[2:]]]:
                with self.assertRaises(ValueError):
                    publish(rows, target)
                self.assertEqual(target.read_bytes(), b"previous")
            publish([row(1)], target)
            self.assertIn(b'"Lab, ""A"""', target.read_bytes())
