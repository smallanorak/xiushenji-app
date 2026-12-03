// test-core-achievements.mjs —— 成就只解锁一次 + 进度封顶，Node 内置 assert。
// 运行：node test-core-achievements.mjs
import assert from 'node:assert';
import { detectAchievements, achievementCurrent } from './core-achievements.js';

const today = new Date();
const recs = [0, 1, 2].map(i => ({ time: today.getTime() - 86400000 * i, resourceType: 'money', type: 'expense', amount: 10 }));

// 初始成就（未解锁）
const ach = [
  { id: 1, type: 'records', target: 1, points: 50, unlocked: false, current: 0 },
  { id: 4, type: 'continuous', target: 3, points: 100, unlocked: false, current: 0 }
];

const r1 = detectAchievements(ach, recs, today);
assert.strictEqual(r1.unlocked.length, 2, '首次两条同时达标应解锁');
assert.strictEqual(r1.gainedPoints, 150, '50+100=150');
assert.ok(r1.nextAchievements.every(a => a.unlocked === true), '两条均标记 unlocked');

// 再次检测：已解锁的不重复加分
const r2 = detectAchievements(r1.nextAchievements, recs, today);
assert.strictEqual(r2.unlocked.length, 0, '已解锁不再重复解锁');
assert.strictEqual(r2.gainedPoints, 0, '不重复加分');

// 进度封顶到 target
const capped = achievementCurrent({ type: 'records', target: 1 }, recs, 3);
assert.strictEqual(capped, 1, 'current 封顶到 target=1，不溢出');

// allTypes：四种资源各一条
const allTypes = ['money', 'time', 'emotion', 'energy'].map(t => ({ time: today.getTime(), resourceType: t, type: 'expense', amount: 1 }));
const achAll = [{ id: 6, type: 'allTypes', target: 4, points: 200, unlocked: false, current: 0 }];
const r3 = detectAchievements(achAll, allTypes, today);
assert.strictEqual(r3.unlocked.length, 1, '四类型齐全解锁面面俱到');

// demo 记录不计入（传入已过滤的真实记录，这里验证空记录不解锁）
const r4 = detectAchievements(ach, [], today);
assert.strictEqual(r4.unlocked.length, 0, '空记录不解锁');

console.log('✅ core-achievements 全部通过');
