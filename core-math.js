// core-math.js —— 纯计算内核，零 DOM、零存储，可被 Node 直接测试。
// 所有金额/数量一律定点到两位小数，避免 0.1+0.2 浮点漂移；四资源同构。

/** 定点累加：保留两位小数。 */
export function qAdd(sum, amount) {
  return Math.round((sum + amount) * 100) / 100;
}

/**
 * 金额严格解析：去空格 → 取首个数字片段 → 定点 → >0 校验；非法返回 null。
 * 统一供手动输入、编辑、语音识别三处使用，避免 parseFloat 静默吞非法输入。
 */
export function parseAmount(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const m = s.match(/\d+(?:\.\d+)?/);
  if (!m) return null;
  // 负数一律拒绝：数字前出现减号（含全角 −、负、亏）时视为非法，避免 -5 被解析成 5
  const before = s.slice(0, m.index).replace(/\s/g, '');
  if (/[-−负亏]/.test(before)) return null;
  const n = Math.round(parseFloat(m[0]) * 100) / 100;
  if (isNaN(n) || n <= 0) return null;
  return n;
}

/** 日期键 YYYY-MM-DD（本地时区，与原型一致）。 */
export function dateKeyOf(timeVal) {
  const d = new Date(timeVal);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/** 月份键 YYYY-MM（本地时区）。 */
export function monthKeyOf(timeVal) {
  const d = new Date(timeVal);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

/**
 * 净额：expense 计负、income 计正，定点累加。
 * 返回 { net, sign, cls }：net>0 盈余 '+' income；net<0 超支 '−' expense；为 0 无符号。
 * 四资源同构，调用方按 resourceType 过滤。
 */
export function netOf(records, resourceType) {
  const total = records
    .filter(r => r.resourceType === resourceType)
    .reduce((s, r) => (r.type === 'expense' ? qAdd(s, -r.amount) : qAdd(s, r.amount)), 0);
  const net = Math.round(total * 100) / 100;
  const sign = net > 0 ? '+' : net < 0 ? '−' : '';
  const cls = net > 0 ? 'income' : net < 0 ? 'expense' : '';
  return { net, abs: Math.abs(net), sign, cls };
}

/**
 * 连续记账天数：今天必须有记录否则 0；从今天逐日向前，断签即停。
 * 入参为真实记录数组（已排除 demo）。
 */
export function getContinuousDays(records, now = new Date()) {
  const dates = [...new Set(records.map(r => dateKeyOf(r.time)))].sort().reverse();
  let continuous = 0;
  const todayStr = dateKeyOf(now.getTime());
  if (dates[0] === todayStr) {
    continuous = 1;
    for (let i = 1; i < dates.length; i++) {
      const expected = new Date(now.getTime() - 86400000 * i);
      if (dates[i] === dateKeyOf(expected.getTime())) {
        continuous++;
      } else break;
    }
  }
  return continuous;
}

/**
 * 额度统计起点：week=本周一 00:00；month=本月 1 日 00:00。
 * 返回 Date（本地时区，时分秒归零）。
 */
export function budgetStartOf(period, now = new Date()) {
  let start;
  if (period === 'week') {
    const day = now.getDay() || 7; // 周日=7
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + 1);
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  start.setHours(0, 0, 0, 0);
  return start;
}

/**
 * 计算某条额度在当前周期内的已用（只统计 expense），定点。
 * records 为真实记录数组。
 */
export function budgetUsed(records, budget, now = new Date()) {
  const start = budgetStartOf(budget.period, now);
  return records
    .filter(r => r.resourceType === budget.resourceType && r.type === 'expense' && new Date(r.time) >= start)
    .reduce((sum, r) => qAdd(sum, r.amount), 0);
}

/**
 * 等级：min(8, floor(totalPoints/100)+1)。
 * 称号表索引 0 留空。
 */
export const LEVEL_TITLES = ['', '修身初学', '修身入门', '修身进阶', '修身有成', '修身达人', '修身大师', '修身宗师', '修身圣人'];

export function levelOf(totalPoints) {
  return Math.min(8, Math.floor(totalPoints / 100) + 1);
}

/** 成就进度除零兜底：target>0 才算比例，否则 0。 */
export function achievementPct(current, target) {
  return target > 0 ? Math.round((current / target) * 100) : 0;
}

/**
 * 月度四资源净额汇总：给定月份键 YYYY-MM，返回每资源 {expense, income, net}。
 * 只统计该月真实记录，定点。四资源同构。
 */
export function monthlySummary(records, monthKey) {
  const out = {};
  for (const r of records) {
    if (monthKeyOf(r.time) !== monthKey) continue;
    if (!out[r.resourceType]) out[r.resourceType] = { expense: 0, income: 0, net: 0 };
    if (r.type === 'expense') out[r.resourceType].expense = qAdd(out[r.resourceType].expense, r.amount);
    else out[r.resourceType].income = qAdd(out[r.resourceType].income, r.amount);
  }
  for (const k of Object.keys(out)) {
    out[k].net = qAdd(out[k].income, -out[k].expense);
  }
  return out;
}

