// run-tests.mjs —— 一键跑全部纯逻辑测试（Node 内置 assert，零依赖）。
// 用法：node run-tests.mjs
import './test-core-math.mjs';
import './test-core-achievements.mjs';
import './test-core-export.mjs';
import './test-core-import.mjs';
import './test-core-quick.mjs';
import './test-core-migrate.mjs';
import './test-core-sync.mjs';
import './test-core-fortune.mjs';
import './test-core-bazi.mjs';
import './test-html-inline.mjs';
import './test-theme-contrast.mjs';
console.log('\n🎉 全部测试通过');