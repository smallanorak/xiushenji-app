// test-core-fortune.mjs —— 今日修身签：稳定、四资源、只读。
import assert from 'node:assert/strict';
import {
  buildDailyFortune,
  localDateKey,
  FORTUNE_DISCLAIMER,
  FORTUNE_THEMES
} from './core-fortune.js';

const day = new Date(2026, 11, 6, 9, 0, 0);
const records = [
  { resourceType: 'money', type: 'expense', amount: 35, time: new Date(2026, 11, 4, 12, 0, 0) },
  { resourceType: 'money', type: 'expense', amount: 20, time: new Date(2026, 11, 3, 12, 0, 0) },
  { resourceType: 'money', type: 'expense', amount: 18, time: new Date(2026, 11, 2, 12, 0, 0) },
  { resourceType: 'time', type: 'expense', amount: 2, time: new Date(2026, 11, 4, 12, 0, 0) },
  { resourceType: 'time', type: 'income', amount: 3, time: new Date(2026, 11, 3, 12, 0, 0) },
  { resourceType: 'time', type: 'income', amount: 2, time: new Date(2026, 11, 2, 12, 0, 0) },
  { resourceType: 'energy', type: 'expense', amount: 10, time: new Date(2026, 11, 4, 12, 0, 0) },
  { resourceType: 'energy', type: 'income', amount: 20, time: new Date(2026, 11, 3, 12, 0, 0) },
  { resourceType: 'energy', type: 'income', amount: 5, time: new Date(2026, 11, 2, 12, 0, 0) }
];
const budgets = [{ resourceType: 'money', limit: 5000, used: 1200, enabled: true }];

const first = buildDailyFortune({ date: day, records, budgets, owner: 'u1' });
const second = buildDailyFortune({ date: day, records, budgets, owner: 'u1' });
assert.deepEqual(first, second, '同一天、同一账本状态必须得到同一结果');

const reversed = buildDailyFortune({ date: day, records: records.slice().reverse(), budgets, owner: 'u1' });
assert.deepEqual(first, reversed, '记录顺序不应影响签文');

assert.equal(first.dateKey, '2026-12-06');
assert.equal(first.disclaimer, FORTUNE_DISCLAIMER);
assert.equal(first.resources.length, 4);
assert.deepEqual(first.resources.map(item => item.type), ['money', 'time', 'emotion', 'energy']);
assert.ok(FORTUNE_THEMES.some(theme => theme.id === first.theme.id));
assert.ok(first.theme.quote && first.theme.source && first.theme.reading);
first.resources.forEach(item => {
  assert.ok(item.name && item.yi && item.ji && item.toneLabel);
  assert.ok(['empty', 'consume', 'nourish', 'steady'].includes(item.tone));
});

assert.equal(first.resources.find(item => item.type === 'money').tone, 'consume');
assert.equal(first.resources.find(item => item.type === 'time').tone, 'nourish');
assert.equal(first.resources.find(item => item.type === 'emotion').tone, 'empty');
assert.equal(first.resources.find(item => item.type === 'energy').tone, 'nourish');

const empty = buildDailyFortune({ date: day, records: [], owner: 'u1' });
assert.ok(empty.resources.every(item => item.tone === 'empty'), '空账本应给出未记状态');
assert.equal(empty.resources[0].toneLabel, '近 7 日未记');

// 今天和未来的记录不进入“今日签”，避免当天记一笔就换签。
const todayRecord = { resourceType: 'money', type: 'expense', amount: 999, time: new Date(2026, 11, 6, 8, 0, 0) };
const withToday = buildDailyFortune({ date: day, records: records.concat(todayRecord), budgets, owner: 'u1' });
assert.deepEqual(withToday, first, '当天新增记录不应改变今日签');

// 只读：不修改传入数组和记录。
const snapshot = JSON.stringify(records);
buildDailyFortune({ date: day, records, budgets, owner: 'u1' });
assert.equal(JSON.stringify(records), snapshot);

assert.equal(localDateKey(day), '2026-12-06');
assert.equal(localDateKey(new Date(2026, 0, 2)), '2026-01-02');

// 不同账号可以有不同签，但同一天同一账号稳定。
const otherOwner = buildDailyFortune({ date: day, records, budgets, owner: 'u2' });
assert.equal(otherOwner.dateKey, first.dateKey);
assert.ok(otherOwner.theme.id);

console.log('✅ core-fortune 测试通过');