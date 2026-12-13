"""为现有中文展示标题生成 900 字重的思源宋体子集，仅在需要补字时手动运行。"""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess
import tempfile

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'assets/fonts/field-serif-sc.woff2'
STYLESHEET = ROOT / 'styles/main.css'
HOMEPAGE = ROOT / 'index.html'
HEADINGS = (
    'h1, .nav-link, .section-heading h2, .about-strip h2, .about-intro h2, '
    '.contact-strip h2, .feature-story .blog-card-title, .series-content h2, '
    '.search-empty h2, .related-reading h2, .travel-trip h2, .travel-map-heading h2, '
    '.voyage-section-intro h2, .travel-memoir-cta h3, .journal-heading h2, '
    '.coffee-section-heading h2, .latest-brew h2, .topic-sidebar h2'
)


def display_text() -> str:
    chars = set()
    for path in sorted([*ROOT.glob('*.html'), *ROOT.glob('series/*.html')]):
        if '-backup-' in path.name:
            continue
        page = BeautifulSoup(path.read_text(encoding='utf-8'), 'html.parser')
        for heading in page.select(HEADINGS):
            chars.update(heading.get_text())
        for cover in page.select('[data-cover-for]'):
            chars.update(cover.get('data-title', ''))
            chars.update(cover.get('data-highlight', ''))
    # 拉丁字母和数字沿用 CSS 指定的 Georgia。
    return ''.join(sorted(char for char in chars if ord(char) > 255))


def make_font(source: Path) -> bytes:
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        text = tmp / 'titles.txt'
        text.write_text(display_text(), encoding='utf-8')
        subset = tmp / 'subset.ttf'
        static = tmp / 'black.ttf'
        woff = tmp / 'titles.woff2'
        flags = [f'--text-file={text}', '--no-hinting', '--no-recalc-timestamp']
        subprocess.run(['pyftsubset', source, *flags, f'--output-file={subset}'], check=True)
        subprocess.run(['fonttools', 'varLib.instancer', subset, 'wght=900',
                        '--no-recalc-timestamp', '-o', static], check=True)
        subprocess.run(['pyftsubset', static, *flags, '--flavor=woff2',
                        f'--output-file={woff}'], check=True)
        return woff.read_bytes()


def versioned_source(path: Path, version: str) -> str:
    source, count = re.subn(r'field-serif-sc\.woff2(?:\?v=[a-f0-9]+)?',
                            f'field-serif-sc.woff2?v={version}', path.read_text(encoding='utf-8'))
    if count != 1:
        raise ValueError(f'{path.name} 预期 1 个标题字体引用，实际找到 {count} 个')
    return source


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('font', type=Path, help='本地 NotoSerifSC[wght].ttf 文件')
    args = parser.parse_args()
    if not args.font.is_file():
        parser.error(f'找不到字体文件 {args.font}')
    data = make_font(args.font)
    version = hashlib.sha256(data).hexdigest()[:8]
    # 浏览器只会复用 URL 与 @font-face 完全一致的预加载请求。
    css = versioned_source(STYLESHEET, version)
    home = versioned_source(HOMEPAGE, version)
    OUTPUT.write_bytes(data)
    STYLESHEET.write_text(css, encoding='utf-8')
    HOMEPAGE.write_text(home, encoding='utf-8')
    print(f'已生成 {OUTPUT.name}，{len(data):,} 字节，版本 {version}')


if __name__ == '__main__':
    main()
