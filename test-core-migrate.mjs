// test-core-migrate.mjs —— 数据版本迁移纯函数测试（Node 内置 assert）。
import assert from 'node:assert/strict';
import { normalizeRecord, migrateProgress, migrateBudgets, DB_VERSION_CURRENT, LOCAL_SCHEMA_CURRENT } from './core-migrate.js';

// 1. 版本号单调
assert.equal(DB_VERSION_CURRENT, 2);
assert.equal(LOCAL_SCHEMA_CURRENT, 2);

// 2. 记录规范化：金额定点、time 转毫秒、unit 兜底
const n1 = normalizeRecord({ id: 1, resourceType: 'money', type: 'expense', amount: 0.1 + 0.2, time: new Date('2026-12-03T00:00:00+08:00') });
assert.equal(n1.amount, 0.3);
assert.equal(n1.unit, '元');
assert.equal(typeof n1.time, 'number');
assert.ok(!n1.invalid);

// 3. amount 非法 → 0，仍不崩
assert.equal(normalizeRecord({ id: 2, resourceType: 'time', type: 'expense', amount: 'abc', time: 0 }).amount, 0);
assert.equal(normalizeRecord({ id: 3, resourceType: 'energy', type: 'income', amount: null, time: 0 }).amount, 0);

// 4. 非法 resourceType/type 打 invalid 标记但不丢数据
const bad = normalizeRecord({ id: 4, resourceType: 'mood', type: 'expense', amount: 1, time: 0 });
assert.equal(bad.invalid, true);
assert.equal(bad.id, 4);

// 5. 非对象输入返回 null
assert.equal(normalizeRecord(null), null);
assert.equal(normalizeRecord('x'), null);

// 6. 幂等：二次规范化结果不变
const once = normalizeRecord({ id: 5, resourceType: 'emotion', type: 'income', amount: 1.005, time: 1764720000000 });
const twice = normalizeRecord(once);
assert.deepEqual(twice, once);

// 7. 进度迁移：老格式（id 数组）→ 新结构
assert.deepEqual(migrateProgress([1, 4, 7]), { totalPoints: 0, unlocked: [1, 4, 7] });

// 8. 进度迁移：正常结构保留积分，脏值归零
assert.deepEqual(migrateProgress({ totalPoints: 350, unlocked: [1, 2] }), { totalPoints: 350, unlocked: [1, 2] });
assert.deepEqual(migrateProgress({ totalPoints: -20, unlocked: 'x' }), { totalPoints: 0, unlocked: [] });
assert.deepEqual(migrateProgress(null), { totalPoints: 0, unlocked: [] });

// 9. 额度迁移：补默认、非法 limit 回落、周期白名单、丢弃 used
const defaults = [
  { resourceType: 'money', limit: 5000, enabled: true, period: 'month' },
  { resourceType: 'time', limit: 40, enabled: true, period: 'week' }
];
const budgets = migrateBudgets([
  { resourceType: 'money', limit: '3000.5', enabled: false, period: 'week', used: 999 },
  { resourceType: 'time', limit: 'oops', period: 'year' }
], defaults);
assert.equal(budgets.length, 2);
assert.equal(budgets[0].limit, 3000.5);
assert.equal(budgets[0].enabled, false);
assert.equal(budgets[0].period, 'week');
assert.equal(budgets[0].used, undefined);
assert.equal(budgets[1].limit, 40);
assert.equal(budgets[1].period, 'week');
assert.equal(budgets[1].enabled, true);

// 10. 额度迁移：缺失/非数组输入回落到默认
assert.deepEqual(migrateBudgets(null, defaults).map(b => b.limit), [5000, 40]);
assert.deepEqual(migrateBudgets({}, defaults).map(b => b.period), ['month', 'week']);

console.log('✅ core-migrate 测试通过');