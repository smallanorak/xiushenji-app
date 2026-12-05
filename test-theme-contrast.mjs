// 主题对比度红线：正文辅助色 ≥ 4.5:1（WCAG AA 普通文本）。
// 直接解析 xiushenji-demo.html 里的 CSS 变量，改了颜色不跑这个测试就会红。
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('./xiushenji-demo.html', import.meta.url), 'utf8');

function block(selector) {
  const start = html.indexOf(selector);
  assert.ok(start >= 0, '找不到主题块 ' + selector);
  const open = html.indexOf('{', start);
  const close = html.indexOf('}', open);
  return html.slice(open + 1, close);
}

function vars(css) {
  const out = {};
  for (const m of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

function luminance(value) {
  let h = String(value).trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function ratio(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = {
  default: vars(block(':root')),
  warm: vars(block('[data-theme="warm"]')),
  bamboo: vars(block('[data-theme="bamboo"]')),
  dark: vars(block('[data-theme="dark"]')),
  ocean: vars(block('[data-theme="ocean"]')),
  sakura: vars(block('[data-theme="sakura"]')),
  cream: vars(block('[data-theme="cream"]')),
  lilac: vars(block('[data-theme="lilac"]'))
};

for (const [name, v] of Object.entries(themes)) {
  for (const key of ['text-light', 'text-secondary']) {
    const r = ratio(v[key], v.bg);
    assert.ok(r >= 4.5, `${name} 主题 --${key} on --bg 只有 ${r.toFixed(2)}:1（需 ≥4.5）`);
  }
  const rp = ratio(v['on-primary'], v.primary);
  assert.ok(rp >= 4.5, `${name} 主题 --on-primary on --primary 只有 ${rp.toFixed(2)}:1（需 ≥4.5）`);
  const rd = ratio(v['on-primary'], v['primary-deep']);
  assert.ok(rd >= 4.5, `${name} 主题 --on-primary on --primary-deep 只有 ${rd.toFixed(2)}:1（需 ≥4.5）`);
}

console.log('✅ 主题对比度全部 ≥ 4.5:1');