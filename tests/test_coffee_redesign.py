import json
import subprocess
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]


class CoffeeRedesignTests(unittest.TestCase):
    def test_drink_keys_and_tickets_point_to_real_passages(self):
        page = BeautifulSoup((ROOT / 'coffee.html').read_text(), 'html.parser')
        keys = page.select('.key-bank button')
        self.assertEqual([key.span.get_text(strip=True) for key in keys], ['意式浓缩', '热美式', '冰拿铁'])
        self.assertEqual([key['aria-pressed'] for key in keys].count('true'), 1)
        quotes = BeautifulSoup(page.select_one('#excerpts').decode_contents(), 'html.parser')
        self.assertEqual({quote['data-drink'] for quote in quotes.select('blockquote')},
                         {key['value'] for key in keys})
        seen = set()
        articles = set()
        for key in keys:
            choices = quotes.select(f'blockquote[data-drink="{key["value"]}"]')
            self.assertGreaterEqual(len(choices), 12)
            for quote in choices:
                with self.subTest(article=quote.a['href']):
                    source = BeautifulSoup((ROOT / quote.a['href']).read_text(), 'html.parser')
                    self.assertEqual(quote.a.get_text(strip=True), source.h1.get_text(strip=True))
                    self.assertEqual(len(quote.p.select('br')), 1)
                    passage = quote.p.get_text(strip=True)
                    self.assertNotIn(passage, seen)
                    seen.add(passage)
                    articles.add(quote.a['href'])
                    self.assertIn(passage, source.select_one('.article-content').get_text(strip=True))

        self.assertGreaterEqual(len(articles), 20)

    def test_archive_links_only_the_two_current_machines(self):
        page = BeautifulSoup((ROOT / 'coffee.html').read_text(), 'html.parser')
        self.assertEqual([e.get_text(strip=True) for e in page.select('#archive summary strong')],
                         ['吧台器具', '探店地图'])
        self.assertFalse(page.select('.bar-credit, .brew-entry, .bean-file, #notes, #beans'))
        self.assertNotRegex(page.select_one('.bar-note').get_text(strip=True), '银色|绿色')
        equipment = page.select('#equipment .gear-card')
        self.assertEqual([item.a['href'] for item in equipment],
                         ['coffee-equipment-p80.html', 'coffee-equipment-kd310gb.html'])
        models = [item.button['data-model'] for item in equipment]
        self.assertEqual(models, ['p80', 'kd310gb'])
        self.assertEqual([item['value'] for item in page.select('#tools .tool-pair button')], models)
        self.assertTrue(page.select_one('#tools canvas#model-view[tabindex="0"]'))
        self.assertTrue(page.select_one('#tools button#steam-lever[aria-controls="model-view"][hidden]'))
        for model, card in zip(models, equipment):
            self.assertTrue((ROOT / urlsplit(card.img['src']).path).is_file())
            detail = BeautifulSoup((ROOT / card.a['href']).read_text(), 'html.parser')
            self.assertTrue(detail.select_one('a[href="coffee.html#equipment"]'))
            self.assertTrue(detail.select_one(f'a[href="coffee.html#{model}"]'))
            self.assertTrue(detail.select_one('.prose'))
            self.assertTrue(detail.select_one('link[rel=canonical]'))
            self.assertTrue((ROOT / f'assets/coffee-bar/{model}-turn.webp').is_file())
        for link in page.select('main a[href^="#"]'):
            self.assertIsNotNone(page.find(id=link['href'][1:]), link['href'])

    def test_coffee_guide_is_a_searchable_copy_without_invented_reviews(self):
        page = BeautifulSoup((ROOT / 'coffee.html').read_text(), 'html.parser')
        cafes = page.select_one('#cafes')
        self.assertFalse(cafes.select('a.guide-link, a[href*="maps.apple.com/guides"]'))
        self.assertTrue(cafes.select_one('#map-preview[role="tooltip"][hidden]'))
        self.assertTrue(cafes.select_one('#place-link[hidden]'))
        self.assertEqual(len(cafes.select('#places > li[data-note]')), 115)
        self.assertTrue(cafes.select_one('#cafe-search[type=search]'))
        self.assertTrue(cafes.select_one('#district'))
        self.assertTrue(cafes.select_one('canvas#streets[tabindex="0"]'))
        places = cafes.select('#places li a')
        self.assertEqual(len(places), 115)
        self.assertEqual(len({a['href'] for a in places}), len(places))
        ids = set()
        for place in places:
            target = urlsplit(place['href'])
            self.assertEqual((target.scheme, target.netloc), ('https', 'maps.apple.com'))
            name = place.span.get_text(strip=True)
            self.assertTrue(name)
            query = parse_qs(target.query)
            if target.path == '/place':
                self.assertTrue(query['address'][0].startswith('中国北京市'))
                latitude, longitude = map(float, query['coordinate'][0].split(','))
                self.assertTrue(39.4 < latitude < 41.1 and 115.4 < longitude < 117.6, name)
                self.assertNotIn(query['place-id'][0], ids)
                ids.add(query['place-id'][0])
            else:
                self.assertEqual(query, {'q': ['北京 ' + name]})
                self.assertIn('搜索', place.small.get_text())
        self.assertEqual(len(ids), 99)
        drawing = json.loads((ROOT / 'assets/coffee-bar/beijing.json').read_text())
        self.assertIn('OpenStreetMap', drawing['license'])
        for layer in ['rings', 'streets', 'lanes', 'roads', 'water', 'rivers', 'parks']:
            self.assertTrue(drawing[layer].startswith('M'), layer)
        self.assertNotRegex(cafes.get_text(), '山海咖啡|深圳|推荐度|必点|必去')

    def test_serving_controls_and_local_recordings(self):
        page = BeautifulSoup((ROOT / 'coffee.html').read_text(), 'html.parser')
        self.assertTrue(page.select_one('#bar #again.power-key'))
        self.assertTrue(page.select_one('#bar #touch-drink'))
        self.assertTrue(page.select_one('#bar #save[download]'))
        self.assertTrue(page.select_one('#bar #pause'))
        self.assertTrue(page.select_one('#bar #skip'))
        self.assertNotRegex(page.get_text(), '小李请客|吧台场景由 AI 生成')
        sources = (ROOT / 'assets/coffee-bar/SOURCES.md').read_text()
        for name in ('ice', 'water', 'grind', 'extract'):
            track = ROOT / f'assets/coffee-bar/{name}.mp3'
            self.assertGreater(track.stat().st_size, 1024)
            self.assertIn(track.name, sources)
        self.assertIn('coffee-equipment-p80</loc>', (ROOT / 'sitemap.xml').read_text())

    def test_redirects_and_sitemap_exclude_old_lists(self):
        redirects = (ROOT / '_redirects').read_text().splitlines()
        sitemap = (ROOT / 'sitemap.xml').read_text()
        for name, anchor in [('beans', 'archive'), ('notes', 'archive'), ('shops', 'cafes'), ('equipment', 'equipment')]:
            for extension in ['', '.html']:
                self.assertIn(f'/coffee-{name}{extension} /coffee#{anchor} 301', redirects)
            self.assertNotIn(f'<loc>https://aikevin.dpdns.org/coffee-{name}</loc>', sitemap)

    def test_details_keep_body_and_return_to_main(self):
        for key in ['kd310gb', 'brikka', 'scale', 'heater']:
            name = f'coffee-equipment-{key}.html'
            soup = BeautifulSoup((ROOT / name).read_text(), 'html.parser')
            original = BeautifulSoup(subprocess.check_output(['git', 'show', f'73b3578:{name}'], cwd=ROOT, text=True), 'html.parser')
            self.assertTrue(soup.title.string.endswith(' - 咖啡角 | 计划李'))
            self.assertFalse(soup.select('a[href="coffee-equipment.html"]'))
            self.assertTrue(soup.select('a[href="coffee.html#equipment"]'))
            self.assertEqual(soup.select_one('.prose').get_text(), original.select_one('.prose').get_text())
