// test/core-math.test.mjs —— Node 内置 assert，零依赖。
// 运行：在 xiushenji 目录下执行  node --test  （或  node test-core.mjs）
import assert from 'node:assert';
import {
  qAdd, parseAmount, netOf, getContinuousDays,
  budgetStartOf, budgetUsed, levelOf, achievementPct, monthlySummary
} from './core-math.js';

// ---- 定点累加 ----
assert.strictEqual(qAdd(0.1, 0.2), 0.3, '0.1+0.2 必须定点为 0.3');
assert.strictEqual(qAdd(0.1, 0.2), Math.round(0.3 * 100) / 100, '定点两位');

// ---- parseAmount ----
assert.strictEqual(parseAmount('12.5'), 12.5, '正常小数');
assert.strictEqual(parseAmount('  100  '), 100, '去空格');
assert.strictEqual(parseAmount('花了35.5元'), 35.5, '取首个数字片段');
assert.strictEqual(parseAmount(''), null, '空串非法');
assert.strictEqual(parseAmount(null), null, 'null 非法');
assert.strictEqual(parseAmount('abc'), null, '无数字非法');
assert.strictEqual(parseAmount('-5'), null, '负数非法');
assert.strictEqual(parseAmount('0'), null, '0 非法');
assert.strictEqual(parseAmount('0.001'), null, '<=0 非法（取整后为 0）');

// ---- 净额方向 ----
const inc = [{ resourceType: 'money', type: 'income', amount: 100 }, { resourceType: 'money', type: 'expense', amount: 40 }];
const net = netOf(inc, 'money');
assert.strictEqual(net.net, 60, '盈余 60');
assert.strictEqual(net.sign, '+', '盈余带 +');
assert.strictEqual(net.cls, 'income', '盈余 income 绿');

const over = [{ resourceType: 'money', type: 'expense', amount: 80 }, { resourceType: 'money', type: 'income', amount: 30 }];
const net2 = netOf(over, 'money');
assert.strictEqual(net2.net, -50, '超支 -50');
assert.strictEqual(net2.sign, '−', '超支带 −');
assert.strictEqual(net2.cls, 'expense', '超支 expense 红');

const zero = netOf([], 'money');
assert.strictEqual(zero.net, 0, '空记录净额 0');
assert.strictEqual(zero.sign, '', '零无符号');
assert.strictEqual(zero.cls, '', '零无类别');

// ---- 连续天数：今天无记录 = 0 ----
const today = new Date();
const yesterday = new Date(today.getTime() - 86400000);
const recsTodayOnly = [{ time: today.getTime(), resourceType: 'money', type: 'expense', amount: 1 }];
assert.strictEqual(getContinuousDays(recsTodayOnly, today), 1, '今天 1 天');

const recsYesterOnly = [{ time: yesterday.getTime(), resourceType: 'money', type: 'expense', amount: 1 }];
assert.strictEqual(getContinuousDays(recsYesterOnly, today), 0, '今天无记录则连续=0');

// 连续三天：今天、昨天、前天
const recsChain = [0, 1, 2].map(i => ({ time: today.getTime() - 86400000 * i, resourceType: 'money', type: 'expense', amount: 1 }));
assert.strictEqual(getContinuousDays(recsChain, today), 3, '连续 3 天');

// 中间断签：今天、前天（缺昨天）→ 只算今天
const recsGap = [0, 2].map(i => ({ time: today.getTime() - 86400000 * i, resourceType: 'money', type: 'expense', amount: 1 }));
assert.strictEqual(getContinuousDays(recsGap, today), 1, '断签只算今天');

// ---- 额度边界：本周一 / 本月1日 00:00 ----
const mon = new Date(2026, 11, 3, 12, 0, 0); // 2026-12-03 周四
const weekStart = budgetStartOf('week', mon);
assert.strictEqual(weekStart.getHours(), 0, '周起点 00:00');
assert.strictEqual(weekStart.getDate(), 30, '本周一应为 11-30'); // 2026-12-03 周四 -> 周一 11/30
const monthStart = budgetStartOf('month', mon);
assert.strictEqual(monthStart.getDate(), 1, '月初为 1 日');
assert.strictEqual(monthStart.getHours(), 0, '月初 00:00');

// 额度只统计 expense，且只在周期内
const bud = { resourceType: 'money', period: 'week', limit: 5000 };
const inWeek = [{ time: mon.getTime(), resourceType: 'money', type: 'expense', amount: 100 }];
const outWeek = [{ time: new Date(2026, 10, 20).getTime(), resourceType: 'money', type: 'expense', amount: 999 }];
const inc2 = [{ time: mon.getTime(), resourceType: 'money', type: 'income', amount: 500 }];
assert.strictEqual(budgetUsed([...inWeek, ...outWeek, ...inc2], bud, mon), 100, '只算周期内 expense');

// ---- 等级 ----
assert.strictEqual(levelOf(0), 1, '0 分 Lv1');
assert.strictEqual(levelOf(99), 1, '99 分仍 Lv1');
assert.strictEqual(levelOf(100), 2, '100 分 Lv2');
assert.strictEqual(levelOf(9999), 8, '封顶 Lv8');

// ---- 成就进度除零 ----
assert.strictEqual(achievementPct(0, 0), 0, 'target=0 返回 0 不除零');
assert.strictEqual(achievementPct(5, 10), 50, '5/10 = 50%');

// ---- 月度四资源净额汇总 ----
const jan = new Date(2026, 0, 15).getTime();
const feb = new Date(2026, 1, 10).getTime();
const mRecs = [
  { time: jan, resourceType: 'money', type: 'income', amount: 100 },
  { time: jan, resourceType: 'money', type: 'expense', amount: 40 },
  { time: jan, resourceType: 'time', type: 'expense', amount: 8 },
  { time: feb, resourceType: 'money', type: 'expense', amount: 999 } // 其他月不计
];
const janSum = monthlySummary(mRecs, '2026-01');
assert.strictEqual(janSum.money.income, 100, '1月收入100');
assert.strictEqual(janSum.money.expense, 40, '1月支出40');
assert.strictEqual(janSum.money.net, 60, '1月净额60');
assert.strictEqual(janSum.time.expense, 8, '时间支出8');
assert.strictEqual(janSum.time.net, -8, '时间净额-8');
assert.strictEqual(janSum.emotion, undefined, '无记录资源不出现');
assert.strictEqual(monthlySummary(mRecs, '2026-02').money.expense, 999, '2月单独统计');
assert.deepStrictEqual(monthlySummary(mRecs, '2026-03'), {}, '空月返回空对象');

console.log('✅ core-math 全部通过');
