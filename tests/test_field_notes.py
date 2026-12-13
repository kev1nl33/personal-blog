"""封面、插画、书摘及游记在源 HTML 中的约定。"""
import hashlib
from pathlib import Path
import unittest
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]


def parse(filename):
    return BeautifulSoup((ROOT / filename).read_text(encoding='utf-8'), 'html.parser')


class FieldNotesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.home = parse('index.html')

    def test_cover_tabs_match_panels_and_reading_paths(self):
        tabs = self.home.select('.cover-tabs [role="tab"]')
        self.assertEqual([tab.get_text(strip=True) for tab in tabs], ['杂志', '摄影', '书房'])
        for index, tab in enumerate(tabs):
            panel_id = tab['aria-controls']
            with self.subTest(panel=panel_id):
                panel = self.home.find(id=panel_id)
                self.assertEqual(panel['role'], 'tabpanel')
                self.assertEqual(panel['aria-labelledby'], tab['id'])
                self.assertEqual(panel.has_attr('hidden'), index != 0)
                self.assertEqual(tab.get('tabindex', '0'), '-1' if index else '0')
                self.assertEqual(tab['aria-selected'], 'false' if index else 'true')
                copy = self.home.select_one(f'[data-cover-for="{panel_id}"]')
                self.assertEqual(copy.has_attr('inert'), index != 0)
                self.assertEqual(copy.get('aria-hidden', 'false'), 'true' if index else 'false')
                self.assertIsNotNone(copy.select_one('a.btn[href]'))
                if index:
                    self.assertTrue(copy['data-title'] and copy['data-highlight'])
        # 无脚本时保留杂志封面和文章入口，隐藏尚未绑定事件的按钮。
        self.assertTrue(self.home.select_one('.cover-tabs').has_attr('hidden'))
        self.assertTrue(self.home.select_one('[data-shuffle]').has_attr('hidden'))
        self.assertEqual(self.home.select_one('[data-cover-for=cover-print] .btn')['href'], 'blog.html')

    def test_reading_room_quotes_a_real_paragraph(self):
        excerpt = self.home.select_one('#cover-study blockquote')
        link = self.home.select_one('#cover-study figcaption a')
        target = urlsplit(link['href'])
        self.assertEqual(target.path, excerpt['cite'])
        self.assertEqual(target.query, 'view=focus')
        origin = parse(target.path)
        self.assertIn(excerpt.get_text(strip=True), origin.select_one('.article-content').get_text())
        self.assertIsNotNone(origin.select_one('script[src^="scripts/toc.js"]'))

    def test_images_and_versioned_title_font_are_local(self):
        for name in ('cover', 'night'):
            for width in (750, 1440):
                self.assertTrue((ROOT / f'assets/field-notes/{name}-{width}.webp').is_file())
        for image in self.home.select('#start-here img'):
            self.assertTrue((ROOT / image['src']).is_file())
            self.assertTrue(all(image.has_attr(attr) for attr in ('width', 'height', 'alt')))
        font_path = ROOT / 'assets/fonts/field-serif-sc.woff2'
        digest = hashlib.sha256(font_path.read_bytes()).hexdigest()[:8]
        href = f'{font_path.relative_to(ROOT).as_posix()}?v={digest}'
        self.assertIn(f'../{href}', (ROOT / 'styles/main.css').read_text())
        preload = self.home.select_one('link[rel=preload][as=font][href*="field-serif-sc.woff2"]')
        self.assertIsNotNone(preload)
        self.assertEqual(preload['href'], href)
        self.assertTrue(preload.has_attr('crossorigin'))
        self.assertTrue((font_path.parent / 'noto-serif-sc-LICENSE.txt').is_file())

    def test_journal_routes_and_full_resolution_fallbacks(self):
        for trip in parse('travel.html').select('#travel-trips > a[data-country]'):
            with self.subTest(page=trip['href']):
                journal = parse(trip['href'])
                stops = journal.select('.journal-index[data-scrollspy] .journal-index-inner a')
                sections = journal.select('.journal-section')
                self.assertTrue(sections)
                self.assertEqual([a['href'] for a in stops], ['#' + s['id'] for s in sections])
                for link in journal.select('.journal-photo-link'):
                    image = link.select_one('picture img')
                    self.assertEqual(link['href'], image['src'])
                    self.assertTrue(image['alt'].strip())
                    self.assertGreater(int(image['width']), 0)
                    self.assertGreater(int(image['height']), 0)
                    source = link.select_one('source[type="image/webp"]')
                    self.assertRegex(source['srcset'], r'-800\.webp 800w\b')


if __name__ == '__main__':
    unittest.main()
