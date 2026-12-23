"""封面、插画、书摘及游记在源 HTML 中的约定。"""
import hashlib
import json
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

    def test_home_question_points_to_the_latest_weekly_once(self):
        latest = parse('weekly.html').select_one('ol.series-list a.series-item')
        links = self.home.select(f'main a[href="{latest["href"]}"]')
        self.assertEqual(len(links), 1)
        self.assertEqual(links[0], self.home.select_one('#start-here .thought-issue'))
        issue = latest.select_one('.series-number').get_text(strip=True)
        self.assertIn(issue, self.home.select_one('.thought .coordinate').get_text())
        self.assertTrue(links[0].select_one('.thought-copy').get_text(strip=True))

    def test_lead_and_picks_keep_full_titles_and_reading_times(self):
        archive = parse('blog.html')
        lead = self.home.select_one('#start-here article.lead-story')
        picks = self.home.select('#start-here .issue-picks article')
        self.assertEqual([lead, *picks], self.home.select('#start-here article'))
        for card in [lead, *picks]:
            link = card.select_one('h2 a')
            with self.subTest(page=link['href']):
                original = archive.select_one(f'#blogGrid h2 a[href="{link["href"]}"]')
                self.assertEqual(link.get_text(strip=True), original.get_text(strip=True))
                duration = original.find_parent('article').select_one('.story-foot span').get_text()
                self.assertIn(duration.removesuffix('阅读'), card.select_one('.story-meta').get_text())
                self.assertTrue(card.select_one('img')['alt'].strip())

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

    def test_life_notes_link_to_the_matching_passages(self):
        links = self.home.select('.life-index a')
        self.assertEqual([link.h3.get_text(strip=True) for link in links],
                         ['做咖啡', '骑车', '读书', '当爸爸'])
        for link, expected in zip(links, ['咖啡角', '独行的自由', '在读', '她来了']):
            with self.subTest(href=link['href']):
                target = urlsplit(link['href'])
                page = parse('now.html' if target.path == '/now' else target.path)
                passage = page.find(id=target.fragment) if target.fragment else page.h1
                self.assertIsNotNone(passage)
                self.assertIn(expected, passage.get_text())
                self.assertTrue(link.p.get_text(strip=True))

    def test_life_photo_matches_travel_journal_and_memoir(self):
        link = self.home.select_one('.field-photo')
        image = link.img
        target = urlsplit(link['href'])
        section = parse(target.path).find(id=target.fragment)
        original = section.find('a', href=image['src'])
        self.assertEqual(original.img['alt'], image['alt'])
        self.assertEqual(original.source['srcset'], link.source['srcset'])
        self.assertIn('喜园咖啡店', image['alt'])
        self.assertIn(image['alt'], original.find_parent('figure').figcaption.get_text())
        static = parse('gallery.html').find('img', src=image['src'])
        self.assertEqual(static['alt'], image['alt'])
        memoir = json.loads((ROOT / 'data/memoir.json').read_text())
        photo = next(p for p in memoir['photos'] if p['src'] == image['src'])
        self.assertEqual(photo['alt'], image['alt'])
        self.assertEqual(photo['journal'], link['href'])
        self.assertEqual(photo['title'], '喜园咖啡店')

    def test_author_illustrations_have_matching_day_and_night_editions(self):
        for page, selector, target in [
            (self.home, '.author-print', 'about.html'),
            (parse('about.html'), '.about-print', 'cycling-weight-loss-journey.html'),
        ]:
            with self.subTest(illustration=selector):
                link = page.select_one(selector)
                self.assertEqual(link['href'], target)
                day = link.select_one('img.bicycle-day')
                night = link.select_one('img.bicycle-night')
                self.assertTrue(day['alt'].strip())
                for attr in ('alt', 'width', 'height'):
                    self.assertEqual(day[attr], night[attr])
                self.assertNotEqual(urlsplit(day['src']).path, urlsplit(night['src']).path)
                for image in (day, night):
                    source = urlsplit(image['src'])
                    digest = hashlib.sha256((ROOT / source.path).read_bytes()).hexdigest()[:8]
                    self.assertEqual(source.query, f'v={digest}')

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
