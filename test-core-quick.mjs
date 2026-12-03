// test-core-quick.mjs —— 一键快捷记账纯逻辑测试（Node 内置 assert）。
import assert from 'node:assert/strict';
import { QUICK_TAGS, quickTagsOf, buildQuickRecord } from './core-quick.js';

const RESOURCE_META = {
  money: { name: '金钱', unit: '元' },
  time: { name: '时间', unit: '小时' },
  emotion: { name: '情感', unit: '次' },
  energy: { name: '精力', unit: '点' }
};

const CATEGORIES = {
  money: { expense: [{ name: '餐饮', icon: '餐', color: '#E74C3C' }], income: [] },
  time: { expense: [{ name: '工作', icon: '工', color: '#3498DB' }], income: [] },
  emotion: {
    expense: [
      { name: '焦虑', icon: '焦', color: '#E67E22' },
      { name: '疲惫', icon: '累', color: '#95A5A6' },
      { name: '难过', icon: '悲', color: '#34495E' },
      { name: '愤怒', icon: '怒', color: '#E74C3C' }
    ],
    income: [
      { name: '开心', icon: '喜', color: '#F1C40F' },
      { name: '平静', icon: '静', color: '#3498DB' },
      { name: '感恩', icon: '恩', color: '#27AE60' },
      { name: '满足', icon: '满', color: '#2ECC71' }
    ]
  },
  energy: {
    expense: [{ name: '疲劳', icon: '疲', color: '#E74C3C' }, { name: '透支', icon: '透', color: '#C0392B' }],
    income: [
      { name: '充沛', icon: '满', color: '#27AE60' },
      { name: '良好', icon: '好', color: '#2ECC71' },
      { name: '一般', icon: '平', color: '#F1C40F' }
    ]
  }
};

// 1. 情绪支出四条标签，分类快照与单位正确
const emoExpense = quickTagsOf('emotion', 'expense', CATEGORIES, RESOURCE_META);
assert.equal(emoExpense.length, 4);
assert.equal(emoExpense[0].name, '焦虑');
assert.equal(emoExpense[0].icon, '焦');
assert.equal(emoExpense[0].unit, '次');
assert.equal(emoExpense[0].amount, 1);

// 2. 精力收入三条标签，数量按「点」
const energyIncome = quickTagsOf('energy', 'income', CATEGORIES, RESOURCE_META);
assert.equal(energyIncome.length, 3);
assert.equal(energyIncome[0].name, '充沛');
assert.equal(energyIncome[0].amount, 80);
assert.equal(energyIncome[0].unit, '点');

// 3. 未登记资源返回空数组（不报错、不写特例）
assert.deepEqual(quickTagsOf('money', 'expense', CATEGORIES, RESOURCE_META), []);
assert.deepEqual(quickTagsOf('time', 'income', CATEGORIES, RESOURCE_META), []);

// 4. 分类配置缺失时跳过该条，不渲染半截标签
const brokenCats = { emotion: { expense: [{ name: '焦虑', icon: '焦', color: '#E67E22' }] } };
const partial = quickTagsOf('emotion', 'expense', brokenCats, RESOURCE_META);
assert.equal(partial.length, 1);
assert.equal(partial[0].name, '焦虑');

// 5. 构造记录：字段齐备、userAdded=true、amount 定点
const rec = buildQuickRecord(energyIncome[0], { id: 42, time: new Date('2026-12-03T10:00:00+08:00') });
assert.equal(rec.id, 42);
assert.equal(rec.resourceType, 'energy');
assert.equal(rec.type, 'income');
assert.equal(rec.category, '充沛');
assert.equal(rec.icon, '满');
assert.equal(rec.color, '#27AE60');
assert.equal(rec.amount, 80);
assert.equal(rec.unit, '点');
assert.equal(rec.location, '');
assert.equal(rec.userAdded, true);

// 6. 非法 tag 返回 null，不产出脏记录
assert.equal(buildQuickRecord(null), null);
assert.equal(buildQuickRecord({ amount: 0 }), null);
assert.equal(buildQuickRecord({ amount: -1 }), null);

// 7. 配置本身自洽：登记的分类名都能在 CATEGORIES 里找到
for (const rt of Object.keys(QUICK_TAGS)) {
  for (const ty of Object.keys(QUICK_TAGS[rt])) {
    const names = (CATEGORIES[rt][ty] || []).map(c => c.name);
    for (const t of QUICK_TAGS[rt][ty]) {
      assert.ok(names.includes(t.category), `${rt}/${ty} 的「${t.category}」不在 CATEGORIES 中`);
      assert.ok(t.amount > 0, `${rt}/${ty} 的「${t.category}」数量必须 > 0`);
    }
  }
}

console.log('✅ core-quick 测试通过');