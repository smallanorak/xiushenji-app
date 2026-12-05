// core-export.js —— CSV 导出纯函数，零 DOM，可被 Node 测试。
// 带 BOM，Excel 直接打开中文不乱码；字段含逗号/引号/换行时用双引号包裹并把 " 转成 ""。
import { RESOURCE_META } from './constants-resources.js';
import { dateKeyOf } from './core-math.js';

export const CSV_HEADER = ['时间', '资源类型', '收支', '分类', '数量', '单位', '地点'];

/**
 * CSV 单元格转义：含 , " 换行 时包裹双引号，内部 " 翻倍。
 * 以 = + - @ 制表符 回车 开头的值前面补一个单引号，避免 Excel/Numbers 当公式执行
 * （CSV 注入，OWASP 的 Formula Injection）。单引号在表格里不显示，只起转义作用。
 */
export function csvCell(value) {
  const raw = String(value == null ? '' : value);
  const s = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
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
