// core-achievements.js —— 成就判定纯函数，零 DOM、零存储，可被 Node 测试。
// 红线：成就只解锁一次、不重复加分；只统计真实记录（demo 不计）。
import { qAdd, getContinuousDays } from './core-math.js';

/**
 * 计算单条成就的 current 值（封顶到 target）。
 * type: records / continuous / allTypes / moneyTotal / timeTotal
 * @param {object} ach 成就定义 {type, target}
 * @param {Array} recs 真实记录
 * @param {number} continuous 已算好的连续天数（避免重复计算）
 */
export function achievementCurrent(ach, recs, continuous) {
  let current = 0;
  switch (ach.type) {
    case 'records':
      current = recs.length;
      break;
    case 'continuous':
      current = continuous;
      break;
    case 'allTypes':
      current = new Set(recs.map(r => r.resourceType)).size;
      break;
    case 'moneyTotal':
      current = Math.floor(recs.filter(r => r.resourceType === 'money').reduce((s, r) => qAdd(s, r.amount), 0));
      break;
    case 'timeTotal':
      current = Math.floor(recs.filter(r => r.resourceType === 'time').reduce((s, r) => qAdd(s, r.amount), 0));
      break;
  }
  return Math.min(current, ach.target);
}

/**
 * 检测成就，返回 { unlocked: [{ach, points}], nextAchievements, gainedPoints }。
 * 纯函数：不修改传入的 achievements，不写存储、不弹 Toast。
 * 调用方负责把 unlocked 落库、加积分、提示。
 * 只对 !unlocked 的成就判定；已解锁的保持原样，绝不重复加分。
 *
 * @param {Array} achievements 成就列表（每项 {id,type,target,points,unlocked,current}）
 * @param {Array} recs 真实记录
 * @param {Date} now 连续天数基准时间（可注入便于测试）
 */
export function detectAchievements(achievements, recs, now = new Date()) {
  const continuous = getContinuousDays(recs, now);
  const unlocked = [];
  let gainedPoints = 0;
  const nextAchievements = achievements.map(a => {
    const current = achievementCurrent(a, recs, continuous);
    const already = !!a.unlocked;
    const willUnlock = !already && current >= a.target;
    if (willUnlock) {
      unlocked.push({ ach: a, points: a.points });
      gainedPoints += a.points;
    }
    return { ...a, current, unlocked: already || willUnlock };
  });
  return { unlocked, nextAchievements, gainedPoints, continuous };
}
