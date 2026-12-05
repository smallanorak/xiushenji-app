// 从私有单仓导出可公开的前端仓；后端、部署配置和内部评审不会进入导出目录。
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const args = process.argv.slice(2);
const outArgIndex = args.indexOf('--out');
const out = path.resolve(outArgIndex >= 0 ? args[outArgIndex + 1] : 'dist-public');

const must = (rel) => {
  const src = path.join(root, rel);
  if (!fs.existsSync(src)) throw new Error('缺少导出源文件: ' + rel);
  return src;
};

const copyFile = (rel, to = rel) => {
  const dest = path.join(out, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(must(rel), dest);
};

const copyDir = (rel, to = rel) => {
  const dest = path.join(out, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(must(rel), dest, { recursive: true });
};

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// 公开版文档
copyFile('docs/public/README.md', 'README.md');
copyFile('docs/public/README.en.md', 'README.en.md');
copyFile('docs/public/CONTRIBUTING.md', 'CONTRIBUTING.md');
copyFile('docs/public/SECURITY.md', 'SECURITY.md');
copyFile('docs/public/ci.yml', '.github/workflows/ci.yml');

// 通用项目文件
for (const file of [
  'LICENSE',
  'CODE_OF_CONDUCT.md',
  'PRODUCT.md',
  'REGRESSION.md',
  'CHANGELOG.md',
  'ROADMAP.md',
  'SUPPORT.md',
  '.gitattributes',
  '.gitignore',
  '.github/CODEOWNERS',
  '.github/pull_request_template.md',
  '.github/dependabot.yml',
  '.github/workflows/pages.yml',
  'docs/ARCHITECTURE.md',
  'docs/BRANCHING.md',
  'docs/RELEASING.md',
  'index.html',
  'xiushenji-demo.html',
  'check-env.html',
  'run-tests.mjs',
  'scripts/build-pages.mjs'
]) copyFile(file);

// 前端模块与测试
for (const file of fs.readdirSync(root)) {
  if (/^(constants|core)-.*\.js$/.test(file) || /^test-.*\.mjs$/.test(file)) copyFile(file);
}
for (const file of ['dom-safe.js', 'index.js', 'store-db.js']) copyFile(file);
copyDir('docs/assets');
copyDir('.github/ISSUE_TEMPLATE');

// 防止误把私有内容带出去
for (const forbidden of ['xiushenji-server', 'DEPLOY.md', '.env.example', 'docker-compose.yml', 'sync-smoke.mjs']) {
  if (fs.existsSync(path.join(out, forbidden))) throw new Error('导出目录出现私有文件: ' + forbidden);
}
for (const file of fs.readdirSync(out)) {
  if (/^REVIEW.*\.md$/.test(file)) throw new Error('导出目录出现内部评审: ' + file);
}

console.log('public frontend exported to ' + out);
console.log('files: ' + fs.readdirSync(out).length + ' top-level entries');