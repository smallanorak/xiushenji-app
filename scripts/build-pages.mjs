// 构建 GitHub Pages 静态 Demo：只发布前端入口，不把后端、评审记录和本地数据带上去。
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'dist');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const files = [
  ['xiushenji-demo.html', 'index.html'],
  ['check-env.html', 'check-env.html']
];

for (const [from, to] of files) {
  const src = path.join(root, from);
  if (!fs.existsSync(src)) continue;
  fs.copyFileSync(src, path.join(out, to));
}

fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Pages demo built at dist/ (' + fs.readdirSync(out).join(', ') + ')');