// core-migrate.js —— 数据版本迁移的纯函数部分（零 DOM、零存储，可被 Node 直接测试）。
// 真实迁移的触发点在浏览器侧：IndexedDB onupgradeneeded（records）与 localStorage 版本键（设置类数据）。
// 这里只放「给定旧值 → 返回新值」的幂等规则，方便测试与复用。

/** 当前版本号：IndexedDB 与 localStorage 各自独立记版本，但对外暴露同一套编号便于排查。 */
export const DB_VERSION_CURRENT = 2;
export const LOCAL_SCHEMA_CURRENT = 2;

const VALID_RESOURCES = ['money', 'time', 'emotion', 'energy'];
const VALID_TYPES = ['expense', 'income'];
const UNIT_FALLBACK = { money: '元', time: '小时', emotion: '次', energy: '点' };

function toFixed2(n) {
  const v = Number(n);
  return isFinite(v) ? Math.round(v * 100) / 100 : 0;
}

/**
 * 规范化单条记录（v1 → v2 用，幂等，可重复执行）：
 * - amount 定点到两位，非法值归 0；
 * - unit 缺失按 resourceType 兜底；
 * - time 统一为毫秒时间戳（IndexedDB 存的就是 number）；
 * - resourceType/type 非法时保留原值但标记 invalid，交由调用方决定是否丢弃。
 */
export function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const amount = toFixed2(raw.amount);
  const resourceType = raw.resourceType;
  const out = {
    ...raw,
    amount,
    unit: raw.unit || UNIT_FALLBACK[resourceType] || '',
    time: raw.time instanceof Date ? raw.time.getTime() : Number(raw.time)
  };
  if (!VALID_RESOURCES.includes(resourceType) || !VALID_TYPES.includes(raw.type)) out.invalid = true;
  return out;
}

/**
 * 迁移进度存档：v0 时代可能直接存了 id 数组，v1 起是 { totalPoints, unlocked }。
 * 统一返回 { totalPoints, unlocked }，totalPoints 取非负数整数。
 */
export function migrateProgress(raw) {
  if (Array.isArray(raw)) {
    return { totalPoints: 0, unlocked: raw.filter(x => typeof x === 'number') };
  }
  if (!raw || typeof raw !== 'object') return { totalPoints: 0, unlocked: [] };
  const totalPoints = isFinite(Number(raw.totalPoints)) && Number(raw.totalPoints) > 0
    ? Math.floor(Number(raw.totalPoints))
    : 0;
  const unlocked = Array.isArray(raw.unlocked) ? raw.unlocked.filter(x => typeof x === 'number') : [];
  return { totalPoints, unlocked };
}

/**
 * 迁移额度存档：把 limit 转成数值（空/非法回落到默认值），period 只允许 week/month，
 * 丢弃旧版持久化的 used（used 必须由记录重算，不能信存档）。
 */
export function migrateBudgets(raw, defaults) {
  const list = Array.isArray(raw) ? raw : [];
  const byType = new Map(list.map(b => [b && b.resourceType, b]));
  return (defaults || []).map(d => {
    const old = byType.get(d.resourceType) || {};
    const limit = Number(old.limit);
    return {
      resourceType: d.resourceType,
      limit: isFinite(limit) && limit > 0 ? toFixed2(limit) : d.limit,
      enabled: old.enabled === undefined ? d.enabled : !!old.enabled,
      period: old.period === 'week' || old.period === 'month' ? old.period : d.period
    };
  });
}