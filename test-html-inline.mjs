// test-html-inline.mjs —— 防漂移：把 xiushenji-demo.html 的内联脚本放进 vm 跑一遍，
// 校验页面内的常量与纯函数和模块层（core-*.js）保持一致。
// 单文件原型必须能双击运行，所以逻辑会在 HTML 里再写一份；这个测试就是那份拷贝的守门人。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { QUICK_TAGS as MODULE_QUICK_TAGS } from './core-quick.js';
import { DB_VERSION_CURRENT, LOCAL_SCHEMA_CURRENT } from './core-migrate.js';
import { parseAmount as moduleParseAmount } from './core-math.js';
import { buildReportSummary as moduleReportSummary } from './core-report.js';
import { buildDailyFortune as moduleDailyFortune, FORTUNE_DISCLAIMER as moduleFortuneDisclaimer } from './core-fortune.js';
import { buildBazi as moduleBazi, BAZI_DISCLAIMER as moduleBaziDisclaimer } from './core-bazi.js';
import {
  toRecordTime as moduleRecordTime, toApiPayload as modulePayload,
  fingerprint as moduleFingerprint, planMerge as modulePlanMerge, fromApiRecord as moduleFromRemote,
  remotePatch as moduleRemotePatch, planDeletions as modulePlanDeletions,
  ownerKeyOf as moduleOwnerKey, isForeignRecord as moduleIsForeign,
  shouldPauseDeletions as moduleShouldPause
} from './core-sync.js';

const html = fs.readFileSync(new URL('./xiushenji-demo.html', import.meta.url), 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(blocks.length >= 1, 'HTML 中应存在内联脚本');
const code = blocks[blocks.length - 1][1];

// 最小 DOM 桩：只满足顶层语句与本次要调用的函数，不模拟渲染
const registry = new Map();
const stubEl = () => ({
  style: {}, classList: { add() {}, remove() {}, toggle() {} },
  innerHTML: '', textContent: '', value: '', appendChild() {}, addEventListener() {}
});
const getEl = (id) => {
  if (!registry.has(id)) registry.set(id, stubEl());
  return registry.get(id);
};
const sandbox = {
  document: {
    addEventListener() {},
    getElementById: getEl,
    querySelector: () => stubEl(),
    querySelectorAll: () => [],
    createElement: () => stubEl(),
    documentElement: stubEl()
  },
  window: {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: {},
  console,
  setTimeout, clearTimeout, setInterval, clearInterval,
  Date, Math, Number, String, Object, Array, JSON, Set, Map, RegExp, Error, isFinite, isNaN, parseInt, parseFloat
};
vm.createContext(sandbox);
vm.runInContext(
  code + '\n;globalThis.__inline = { QUICK_TAGS, CATEGORIES, RESOURCE_META, RESOURCE_KEYS, quickTagsOf, parseAmount, DB_VERSION, LOCAL_SCHEMA_VERSION, escapeHtml, state, syncState, updateCategoryGrid, syncPayload, syncFromRemote, syncFingerprint, syncPlan, syncRecordTime, SYNC_PAGE_SIZE, renderSyncCard, syncRemotePatch, syncPlanDeletions, syncOwnerKey, syncIsForeign, syncShouldPauseDeletions, buildReportSummary, recordInScope, dataScopeOwner, buildDailyFortune, FORTUNE_DISCLAIMER, buildBazi, BAZI_CITIES, BAZI_DISCLAIMER };',
  sandbox
);
const inline = sandbox.__inline;

// 1. 版本号与模块层一致
assert.equal(inline.DB_VERSION, DB_VERSION_CURRENT, 'HTML 的 DB_VERSION 必须与模块层一致');
assert.equal(inline.LOCAL_SCHEMA_VERSION, LOCAL_SCHEMA_CURRENT, 'HTML 的 LOCAL_SCHEMA_VERSION 必须与模块层一致');
assert.equal(inline.DB_VERSION, 2);

// 2. 快捷记账登记表与模块层逐字一致（防两处改一处）
assert.deepEqual(
  JSON.parse(JSON.stringify(inline.QUICK_TAGS)),
  JSON.parse(JSON.stringify(MODULE_QUICK_TAGS)),
  'QUICK_TAGS 在 HTML 与 core-quick.js 中必须一致'
);

// 3. 每个登记的分类都能在 CATEGORIES 里找到，数量 > 0
for (const rt of Object.keys(inline.QUICK_TAGS)) {
  for (const ty of Object.keys(inline.QUICK_TAGS[rt])) {
    const names = (inline.CATEGORIES[rt]?.[ty] || []).map(c => c.name);
    for (const t of inline.QUICK_TAGS[rt][ty]) {
      assert.ok(names.includes(t.category), `${rt}/${ty} 的「${t.category}」不在 CATEGORIES 中`);
      assert.ok(t.amount > 0, `${rt}/${ty} 的「${t.category}」数量必须 > 0`);
    }
  }
}

// 4. 页面内 quickTagsOf：解析出的标签带单位/颜色/数量
const emo = inline.quickTagsOf('emotion', 'expense');
assert.equal(emo.length, 4);
assert.equal(emo[0].name, '焦虑');
assert.equal(emo[0].unit, '次');
assert.ok(/^#[0-9A-Fa-f]{6}$/.test(emo[0].color));
const energy = inline.quickTagsOf('energy', 'income');
assert.equal(energy.length, 3);
assert.equal(energy[0].amount, 80);
assert.equal(energy[0].unit, '点');

// 5. 未登记资源返回空，不抛错（跨 vm realm，用 JSON 归一后比较）
assert.deepEqual(JSON.parse(JSON.stringify(inline.quickTagsOf('money', 'expense'))), []);
assert.deepEqual(JSON.parse(JSON.stringify(inline.quickTagsOf('time', 'income'))), []);

// 6. 页面内 parseAmount 与模块层对同一批输入结果一致（含负数拒绝）
const cases = ['12.5', '  100  ', '花了35.5元', '', null, 'abc', '-5', '−5', '0', '0.001', '1.005'];
for (const c of cases) {
  assert.equal(inline.parseAmount(c), moduleParseAmount(c), `parseAmount(${JSON.stringify(c)}) 两份实现不一致`);
}

// 7. escapeHtml 关键字符全部转义
assert.equal(inline.escapeHtml('<img src=x onerror=alert(1)>').includes('<'), false);
assert.equal(inline.escapeHtml('"a"&\'b\''), '&quot;a&quot;&amp;&#39;b&#39;');

// 7.1 报告口径：四资源单位不同，不能靠金额大就称“最关注”；“最常”看笔数
const reportFixture = [
  { resourceType: 'money', type: 'expense', category: '餐饮', amount: 1000, time: new Date(2026, 11, 1) },
  { resourceType: 'time', type: 'expense', category: '工作', amount: 8, time: new Date(2026, 11, 2) },
  { resourceType: 'time', type: 'expense', category: '学习', amount: 2, time: new Date(2026, 11, 2) },
  { resourceType: 'emotion', type: 'expense', category: '焦虑', amount: 10, time: new Date(2026, 11, 3) },
  { resourceType: 'emotion', type: 'expense', category: '开心', amount: 1, time: new Date(2026, 11, 3) },
  { resourceType: 'emotion', type: 'income', category: '开心', amount: 2, time: new Date(2026, 11, 3) },
  { resourceType: 'energy', type: 'expense', category: '疲劳', amount: 80, time: new Date(2026, 11, 4) },
  { resourceType: 'energy', type: 'expense', category: '疲惫', amount: 5, time: new Date(2026, 11, 4) },
  { resourceType: 'energy', type: 'income', category: '充沛', amount: 20, time: new Date(2026, 11, 4) },
  { resourceType: 'energy', type: 'income', category: '充沛', amount: 10, time: new Date(2026, 11, 4) }
];
const reportInline = inline.buildReportSummary(reportFixture);
const reportModule = moduleReportSummary(reportFixture);
assert.deepEqual(JSON.parse(JSON.stringify(reportInline)), JSON.parse(JSON.stringify(reportModule)), '报告口径两份实现不一致');
assert.equal(reportInline.mostRecorded.type, 'energy', '“记录最多”必须按笔数，不能被 1000 元带偏');
assert.equal(reportInline.byType.money.expenseAmount, 1000);
assert.equal(reportInline.byType.time.expenseAmount, 10);
assert.equal(reportInline.byType.energy.incomeAmount, 30);
assert.equal(reportInline.byType.money.topExpenseCategoryByCount, '餐饮', 'top 分类必须属于对应资源');

// 7.2 平票：按分类名（UTF-16 码元）稳定取第一个，前后端同一规则
const reportTieFixture = [
  { resourceType: 'money', type: 'expense', category: '餐饮', amount: 100, time: new Date(2026, 11, 1) },
  { resourceType: 'money', type: 'expense', category: '交通', amount: 10, time: new Date(2026, 11, 1) }
];
const tieInline = inline.buildReportSummary(reportTieFixture);
const tieModule = moduleReportSummary(reportTieFixture);
assert.equal(tieInline.byType.money.topExpenseCategoryByCount, '交通');
assert.equal(tieInline.byType.money.topExpenseCategoryByAmount, '餐饮');
assert.deepEqual(JSON.parse(JSON.stringify(tieInline)), JSON.parse(JSON.stringify(tieModule)), '平票口径两份实现不一致');

// 8. 分类卡渲染：快捷胶囊已收进分类卡，默认数量用 title 提示，不再单独出快捷区
inline.state.currentTab = 'emotion';
inline.state.recordType = 'expense';
inline.state.selectedCategory = 0;
inline.updateCategoryGrid();
const categoryGrid = getEl('categoryGrid');
assert.ok(categoryGrid.innerHTML.includes('焦虑'), '情感支出应渲染「焦虑」分类');
assert.ok(categoryGrid.innerHTML.includes('默认 1'), '情感分类应带出默认数量');
assert.equal((categoryGrid.innerHTML.match(/class="category-item/g) || []).length, 4, '情感支出应有 4 个分类');
assert.ok(categoryGrid.innerHTML.includes('selected'), '默认选中第一个分类');

inline.state.currentTab = 'money';
inline.updateCategoryGrid();
assert.ok(categoryGrid.innerHTML.includes('餐饮'), '金钱支出应渲染「餐饮」分类');
assert.ok(!categoryGrid.innerHTML.includes('焦虑'), '切到金钱后不应残留情感分类');

inline.state.currentTab = 'energy';
inline.state.recordType = 'income';
inline.updateCategoryGrid();
assert.ok(categoryGrid.innerHTML.includes('充沛'), '精力收入应渲染「充沛」分类');
assert.ok(categoryGrid.innerHTML.includes('默认 80'), '精力收入应带出预设点数');

// 9. 云同步：页面内实现必须与 core-sync.js 完全同口径
const sample = {
  id: 1, resourceType: 'money', type: 'expense', category: '餐饮', amount: 35.555,
  icon: '餐', color: '#123456', unit: '元', location: ' 食堂 ', time: new Date(2026, 11, 4, 9, 5, 7, 321)
};
assert.equal(inline.syncRecordTime(sample.time), moduleRecordTime(sample.time), '时间串两份实现不一致');
assert.deepEqual(
  JSON.parse(JSON.stringify(inline.syncPayload(sample))),
  JSON.parse(JSON.stringify(modulePayload(sample))),
  '上行载荷两份实现不一致'
);
assert.equal(inline.syncFingerprint(sample), moduleFingerprint(sample), '指纹两份实现不一致');
assert.equal(inline.SYNC_PAGE_SIZE, 100, '页面同步分页大小必须是 100');

const remoteView = {
  id: 88, resourceType: 'emotion', type: 'expense', category: '焦虑', amount: 1,
  icon: '焦', color: '#654321', unit: '次', location: '', recordTime: '2026-12-04T09:05:07',
  updatedAt: '2026-12-04T09:05:08'
};
assert.deepEqual(
  JSON.parse(JSON.stringify(inline.syncFromRemote(remoteView, 9))),
  JSON.parse(JSON.stringify(moduleFromRemote(remoteView, 9))),
  '远端记录转换两份实现不一致'
);
assert.deepEqual(
  JSON.parse(JSON.stringify(inline.syncRemotePatch(remoteView))),
  JSON.parse(JSON.stringify(moduleRemotePatch(remoteView))),
  '远端补丁两份实现不一致'
);

const planInline = inline.syncPlan(
  [{ ...sample, id: 1, amount: 88 }, { ...sample, id: 2, remoteId: 500 }],
  [remoteView, { ...remoteView, id: 501, amount: 88, resourceType: 'money', category: '餐饮', icon: '餐', unit: '元', location: '食堂' }],
  10
);
const planModule = modulePlanMerge(
  [{ ...sample, id: 1, amount: 88 }, { ...sample, id: 2, remoteId: 500 }],
  [remoteView, { ...remoteView, id: 501, amount: 88, resourceType: 'money', category: '餐饮', icon: '餐', unit: '元', location: '食堂' }],
  10
);
assert.deepEqual(JSON.parse(JSON.stringify(planInline)), JSON.parse(JSON.stringify(planModule)), '合并计划两份实现不一致');

const ownerA = 'http://localhost:18080|a';
const ownerB = 'http://localhost:18080|b';
const bound = [
  { ...sample, id: 1, remoteId: 500, owner: ownerA },
  { ...sample, id: 2, remoteId: 501, owner: ownerA },
  { ...sample, id: 3, remoteId: 502 },                 // 未认领归属：不自动删，避免旧数据被误判
  { ...sample, id: 4, remoteId: 503, owner: ownerA, deletedAt: '2026-12-01T00:00:00.000Z' }
];
const deletionsInline = inline.syncPlanDeletions(bound, [remoteView], ownerA);
const deletionsModule = modulePlanDeletions(bound, [remoteView], ownerA);
assert.deepEqual(
  JSON.parse(JSON.stringify(deletionsInline)),
  JSON.parse(JSON.stringify(deletionsModule)),
  '远端删除判定两份实现不一致'
);
assert.deepEqual(JSON.parse(JSON.stringify(deletionsInline)), [1, 2], '只删「已绑定 + 归属当前账号 + 不在回收站」的记录');
assert.deepEqual(
  JSON.parse(JSON.stringify(inline.syncPlanDeletions(bound, [], ownerB))), [],
  '换到另一个账号时，绝不能把上一个账号的记录当成远端已删'
);

// 归属标识：大小写与尾斜杠归一，缺一不可
assert.equal(inline.syncOwnerKey('HTTP://Localhost:18080/', ' Alice '), 'http://localhost:18080|alice');
assert.equal(inline.syncOwnerKey('', 'alice'), '');
assert.equal(inline.syncIsForeign({ owner: ownerA }, ownerB), true);
assert.equal(inline.syncIsForeign({ owner: ownerA }, ownerA), false);
assert.equal(inline.syncIsForeign({}, ownerA), false, '未认领归属的旧记录不算别的账号');
assert.equal(moduleOwnerKey('HTTP://Localhost:18080/', ' Alice '), inline.syncOwnerKey('HTTP://Localhost:18080/', ' Alice '));
assert.equal(moduleIsForeign({ owner: ownerA }, ownerB), inline.syncIsForeign({ owner: ownerA }, ownerB));

// 展示层隔离：登录 B 后，A 的记录不可见；退出后停留在最后账号 B
inline.syncState.token = 'token-b';
inline.syncState.serverUrl = 'http://localhost:18080';
inline.syncState.username = 'b';
inline.syncState.lastOwner = ownerB;
assert.equal(inline.recordInScope({ owner: ownerA }), false, 'B 登录后不能看到 A 的记录');
assert.equal(inline.recordInScope({ owner: ownerB }), true, 'B 必须看到自己的记录');
assert.equal(inline.recordInScope({ owner: '' }), true, '未归属记录在登录中作为待认领记录展示');
inline.syncState.token = '';
assert.equal(inline.dataScopeOwner(), ownerB, '退出后仍停留在最后账号');
assert.equal(inline.recordInScope({ owner: ownerA }), false, '退出 B 后也不能看到 A 的记录');

// 删除保险丝：一批（>= 3 条）遇清零必停；降幅过半且历史 >= 3 也停；单条放行
const pauseCases = [[10, 0, 5], [10, 4, 5], [10, 5, 5], [2, 0, 1], [10, 0, 0], [10, 0, 2], [0, 9, 3]];
for (const [last, total, count] of pauseCases) {
  assert.equal(
    inline.syncShouldPauseDeletions(last, total, count),
    moduleShouldPause(last, total, count),
    `保险丝判定不一致：last=${last} total=${total} count=${count}`
  );
}
assert.equal(inline.syncShouldPauseDeletions(10, 0, 5), true, '批量记录遇远端清零必须暂停删除');
assert.equal(inline.syncShouldPauseDeletions(10, 4, 5), true, '降幅过半必须暂停删除');
assert.equal(inline.syncShouldPauseDeletions(10, 0, 2), false, '单条/两条删除放行，避免误伤跨设备删最后一笔');
assert.equal(inline.syncShouldPauseDeletions(10, 0, 0), false, '没有待删记录时不必暂停');

// 10. 同步 UI 的挂载点必须在页面里，否则 renderSyncCard 会静默失效
for (const id of ['syncServer', 'syncUser', 'syncPass', 'syncLoggedOut', 'syncLoggedIn', 'syncStatus']) {
  assert.ok(html.includes(`id="${id}"`), `页面缺少云同步挂载点 ${id}`);
}

// 11. 未登录时渲染同步卡片：不抛错、登录区可见、状态文案说清「仅存本机」
inline.renderSyncCard();
assert.equal(getEl('syncLoggedOut').style.display, 'block');
assert.equal(getEl('syncLoggedIn').style.display, 'none');
assert.ok(getEl('syncStatus').textContent.includes('仅存本机'), '未登录必须明确告知记录只在本地');

// 12. 今日修身签：页面内实现必须与 core-fortune.js 同口径，且四资源齐全
const fortuneFixture = [
  { resourceType: 'money', type: 'expense', amount: 35, time: new Date(2026, 11, 4, 12, 0, 0) },
  { resourceType: 'money', type: 'expense', amount: 20, time: new Date(2026, 11, 3, 12, 0, 0) },
  { resourceType: 'money', type: 'expense', amount: 18, time: new Date(2026, 11, 2, 12, 0, 0) },
  { resourceType: 'time', type: 'expense', amount: 2, time: new Date(2026, 11, 4, 12, 0, 0) },
  { resourceType: 'time', type: 'income', amount: 3, time: new Date(2026, 11, 3, 12, 0, 0) },
  { resourceType: 'time', type: 'income', amount: 2, time: new Date(2026, 11, 2, 12, 0, 0) },
  { resourceType: 'energy', type: 'expense', amount: 10, time: new Date(2026, 11, 4, 12, 0, 0) },
  { resourceType: 'energy', type: 'income', amount: 20, time: new Date(2026, 11, 3, 12, 0, 0) }
];
const fortuneArgs = {
  date: new Date(2026, 11, 6, 9, 0, 0),
  records: fortuneFixture,
  budgets: [{ resourceType: 'money', limit: 5000, used: 1200, enabled: true }],
  owner: 'u1',
  resourceMeta: inline.RESOURCE_META
};
const inlineFortune = inline.buildDailyFortune(fortuneArgs);
const moduleFortune = moduleDailyFortune(fortuneArgs);
assert.deepEqual(
  JSON.parse(JSON.stringify(inlineFortune)),
  JSON.parse(JSON.stringify(moduleFortune)),
  '今日修身签两份实现不一致'
);
assert.equal(inline.FORTUNE_DISCLAIMER, moduleFortuneDisclaimer);
assert.equal(inlineFortune.resources.length, 4, '今日修身签必须覆盖四资源');
assert.equal(inlineFortune.resources.find(item => item.type === 'money').tone, 'consume');
assert.equal(inlineFortune.resources.find(item => item.type === 'emotion').tone, 'empty');

// 13. 八字排盘：页面内实现必须与 core-bazi.js 同口径
const baziArgs = { year: 2024, month: 2, day: 10, hour: 12, minute: 0, longitude: 116.4074, cityName: '北京' };
const inlineBazi = inline.buildBazi(baziArgs);
const moduleBaziResult = moduleBazi(baziArgs);
assert.deepEqual(
  JSON.parse(JSON.stringify(inlineBazi)),
  JSON.parse(JSON.stringify(moduleBaziResult)),
  '八字排盘两份实现不一致'
);
assert.equal(inlineBazi.pillars.year.ganzhi, '甲辰');
assert.equal(inlineBazi.pillars.hour.ganzhi, '庚午');
assert.equal(inline.BAZI_DISCLAIMER, moduleBaziDisclaimer);
assert.ok(Array.isArray(inline.BAZI_CITIES) && inline.BAZI_CITIES.length >= 30, '出生地经度表应内置至少 30 个城市');

console.log('✅ html-inline 一致性测试通过');