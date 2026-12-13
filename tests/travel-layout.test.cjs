const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('scripts/travel-journal.js', 'utf8');
const document = {addEventListener() {}};
const {arrangePhotos} = vm.runInNewContext(script + '\n({arrangePhotos})', {document});

function layout(ratios) {
  const photos = ratios.map(ratio => ({
    querySelector: () => ({getAttribute: key => key === 'height' ? 1 : ratio}),
    style: {setProperty(key, value) { this[key] = value; }}
  }));
  const classes = new Set();
  arrangePhotos({querySelectorAll: () => photos, classList: classes});
  return {photos, classes};
}

test('横竖混排保持阅读顺序、同行等高，行尾不留单张', () => {
  const alternates = [4/3, 3/4, 3/4, 4/3, 3/4, 9/16, 3/2];
  for (let length = 2; length <= 20; length++) {
    const ratios = Array.from({length}, (_, i) => alternates[i % alternates.length]);
    const {photos, classes} = layout(ratios);
    assert.ok(classes.has('is-justified'));
    let i = 0;
    while (i < length) {
      const count = photos[i].style['--spaces'] + 1;
      assert.ok(count === 2 || count === 3);
      const row = photos.slice(i, i + count);
      assert.equal(row.length, count);
      const weight = row.reduce((sum, photo) => sum + photo.style['--share'], 0);
      assert.ok(Math.abs(1 - weight) < 1e-6);
      const height = row[0].style['--share'] / ratios[i];
      row.forEach(({style}, j) => {
        assert.equal(style['--spaces'], count - 1);
        assert.ok(Math.abs(height - style['--share'] / ratios[i+j]) < 1e-6);
      });
      i += count;
    }
  }
});

test('空组、单张或缺少固有图像尺寸时保留静态布局', () => {
  for (const ratios of [[], [1], [1, 0], [1, null], [1, undefined]]) {
    const {photos, classes} = layout(ratios);
    assert.equal(classes.size, 0);
    assert.ok(photos.every(photo => photo.style['--share'] === undefined));
  }
});
