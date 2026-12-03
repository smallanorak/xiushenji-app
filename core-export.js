// core-export.js —— CSV 导出纯函数，零 DOM，可被 Node 测试。
// 带 BOM，Excel 直接打开中文不乱码；字段含逗号/引号/换行时用双引号包裹并把 " 转成 ""。
import { RESOURCE_META } from './constants-resources.js';
import { dateKeyOf } from './core-math.js';

export const CSV_HEADER = ['时间', '资源类型', '收支', '分类', '数量', '单位', '地点'];

/** CSV 单元格转义：含 , " 换行 时包裹双引号，内部 " 翻倍。 */
export function csvCell(value) {
  const s = String(value == null ? '' : value);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** 时间格式 YYYY-MM-DD HH:mm（本地时区）。 */
export function formatTimestamp(timeVal) {
  const d = new Date(timeVal);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * 把真实记录排成 CSV 文本（含 BOM）。按 time 升序。
 * @param {Array} records 真实记录
 * @returns {string} 完整 CSV 文本（首字符为 BOM \ufeff）
 */
export function buildCSV(records) {
  const rows = records
    .slice()
    .sort((a, b) => a.time - b.time)
    .map(r => {
      const typeLabel = r.type === 'income' ? '收入' : '支出';
      const cells = [
        formatTimestamp(r.time),
        RESOURCE_META[r.resourceType].name,
        typeLabel,
        r.category,
        r.amount,
        r.unit,
        r.location || ''
      ];
      return cells.map(csvCell).join(',');
    });
  return '﻿' + CSV_HEADER.join(',') + '\n' + rows.join('\n');
}

/** 导出文件名：修身记记录_YYYY-MM-DD.csv（按导出当天）。 */
export function csvFileName(now = new Date()) {
  return '修身记记录_' + dateKeyOf(now.getTime()) + '.csv';
}
