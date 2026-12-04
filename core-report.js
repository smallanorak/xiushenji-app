// core-report.js —— 报告口径纯函数，零 DOM。
// 四资源单位不同（元/小时/次/点），禁止跨资源比大小；
// “最常”按笔数，“消耗最多”按金额，且只在同资源内比较。
import { RESOURCE_META, RESOURCE_KEYS } from './constants-resources.js';

function emptyBucket(type) {
  return {
    type,
    name: RESOURCE_META[type].name,
    unit: RESOURCE_META[type].unit,
    count: 0,
    expenseCount: 0,
    incomeCount: 0,
    expenseAmount: 0,
    incomeAmount: 0,
    topExpenseCategoryByCount: '',
    topExpenseCategoryByAmount: ''
  };
}

function pickTop(map, key) {
  return Object.values(map).sort((a, b) => b[key] - a[key]
    || (a.category < b.category ? -1 : a.category > b.category ? 1 : 0))[0] || null;
}

/**
 * 生成报告摘要：每个资源独立聚合，只产出同单位可比的数字。
 * @param {Array} records 真实记录（已排除 demo/回收站/别的账号）
 * @returns {{totalRecords:number, totalDays:number, byType:Object, mostRecorded:Object|null, money:Object}}
 */
export function buildReportSummary(records) {
  const list = Array.isArray(records) ? records : [];
  const byType = {};
  RESOURCE_KEYS.forEach(type => { byType[type] = emptyBucket(type); });

  const cats = {};
  RESOURCE_KEYS.forEach(type => { cats[type] = { expense: {}, income: {} }; });
  const days = new Set();

  list.forEach(r => {
    const b = byType[r.resourceType];
    if (!b || (r.type !== 'expense' && r.type !== 'income')) return;
    const amount = Number(r.amount);
    const n = isFinite(amount) ? amount : 0;
    b.count++;
    if (r.type === 'expense') {
      b.expenseCount++;
      b.expenseAmount = Math.round((b.expenseAmount + n) * 100) / 100;
      const cat = cats[r.resourceType].expense;
      const name = String(r.category || '');
      cat[name] = cat[name] || { category: name, count: 0, amount: 0 };
      cat[name].count++;
      cat[name].amount = Math.round((cat[name].amount + n) * 100) / 100;
    } else {
      b.incomeCount++;
      b.incomeAmount = Math.round((b.incomeAmount + n) * 100) / 100;
    }
    const t = new Date(r.time);
    if (!isNaN(t.getTime())) {
      days.add(t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate());
    }
  });

  RESOURCE_KEYS.forEach(type => {
    const expenseCats = cats[type].expense;
    const byCount = pickTop(expenseCats, 'count');
    const byAmount = pickTop(expenseCats, 'amount');
    byType[type].topExpenseCategoryByCount = byCount ? byCount.category : '';
    byType[type].topExpenseCategoryByAmount = byAmount ? byAmount.category : '';
  });

  // “记录最多”按笔数，平票按资源固定顺序，绝不按金额
  let mostRecorded = null;
  RESOURCE_KEYS.forEach(type => {
    const b = byType[type];
    if (!b.count) return;
    if (!mostRecorded || b.count > mostRecorded.count) mostRecorded = b;
  });

  return {
    totalRecords: list.length,
    totalDays: days.size,
    byType,
    mostRecorded,
    money: byType.money
  };
}