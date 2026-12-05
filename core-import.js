// core-import.js —— CSV 导入纯函数：解析、表头映射、行校验，零 DOM。
// 与 xiushenji-demo.html 内联的 parseCSV / buildImportRecords 保持同一份逻辑（单文件原型不能 import）。
import { RESOURCE_META, CATEGORIES } from './constants-resources.js';

/** 单次导入上限：超过就只导前 500 行，避免一次点爆本地库和同步队列。 */
export const MAX_IMPORT_ROWS = 500;

/** 导出/导入共用的列名（单位、地点可缺省）。 */
export const IMPORT_COLUMNS = ['时间', '资源类型', '收支', '分类', '数量', '单位', '地点'];

/**
 * 解析 CSV 文本 → 二维数组。
 * 支持 UTF-8 BOM、CRLF、双引号包裹（内部 "" 转义、允许逗号与换行）。
 */
export function parseCSV(text) {
  const src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === ',') { row.push(cell); cell = ''; continue; }
    if (ch === '\r') { continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function parseTimeCell(raw) {
  const s = String(raw || '').trim().replace(/\//g, '-');
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
  return isNaN(d.getTime()) ? null : d;
}

const RESOURCE_BY_NAME = Object.fromEntries(
  Object.entries(RESOURCE_META).map(([key, meta]) => [meta.name, key])
);

/**
 * CSV 文本 → 可入库的本地记录（未分配 id）。
 * @returns {{records: Array, errors: Array<{line:number,message:string}>, truncated: boolean}}
 */
export function buildImportRecords(text, options = {}) {
  const maxRows = options.maxRows || MAX_IMPORT_ROWS;
  const rows = parseCSV(text);
  const result = { records: [], errors: [], truncated: false };
  if (!rows.length) {
    result.errors.push({ line: 0, message: '文件是空的' });
    return result;
  }

  const header = rows[0].map(h => String(h || '').trim());
  const index = {};
  for (const name of ['时间', '资源类型', '收支', '分类', '数量']) {
    index[name] = header.indexOf(name);
    if (index[name] < 0) {
      result.errors.push({ line: 1, message: '缺少列「' + name + '」，请用修身记导出的 CSV 模板' });
      return result;
    }
  }
  index['单位'] = header.indexOf('单位');
  index['地点'] = header.indexOf('地点');
  index['clientId'] = header.indexOf('clientId');

  const body = rows.slice(1).filter(cells => cells.some(c => String(c || '').trim() !== ''));
  if (body.length > maxRows) result.truncated = true;

  body.slice(0, maxRows).forEach((cells, i) => {
    const line = i + 2;
    const pick = name => index[name] >= 0 ? String(cells[index[name]] == null ? '' : cells[index[name]]).trim() : '';
    const time = parseTimeCell(pick('时间'));
    if (!time) { result.errors.push({ line, message: '时间格式不对，应为 2026-12-04 09:30' }); return; }

    const resourceType = RESOURCE_BY_NAME[pick('资源类型')];
    if (!resourceType) { result.errors.push({ line, message: '未知资源类型「' + pick('资源类型') + '」' }); return; }

    const typeLabel = pick('收支');
    const type = typeLabel === '收入' ? 'income' : typeLabel === '支出' ? 'expense' : '';
    if (!type) { result.errors.push({ line, message: '收支只能填「收入」或「支出」' }); return; }

    const categoryName = pick('分类');
    const category = (CATEGORIES[resourceType][type] || []).find(c => c.name === categoryName);
    if (!category) {
      result.errors.push({ line, message: '「' + categoryName + '」不是' + RESOURCE_META[resourceType].name + '的' + typeLabel + '分类' });
      return;
    }

    const amount = Number(pick('数量'));
    if (!isFinite(amount) || amount <= 0) { result.errors.push({ line, message: '数量必须是大于 0 的数字' }); return; }
    if (amount >= 1e10) { result.errors.push({ line, message: '数量超出上限（最多 10 位整数）' }); return; }

    const location = pick('地点');
    if (location.length > 30) { result.errors.push({ line, message: '地点最多 30 字' }); return; }

    // 单位只校验、不采用：服务端会按资源快照覆盖，导入时就统一，避免“导入后单位变了”
    const expectedUnit = RESOURCE_META[resourceType].unit;
    const csvUnit = pick('单位');
    if (csvUnit && csvUnit !== expectedUnit) {
      result.errors.push({ line, message: '单位应为「' + expectedUnit + '」，不能填「' + csvUnit + '」' });
      return;
    }
    const clientId = pick('clientId');
    if (clientId.length > 64) { result.errors.push({ line, message: 'clientId 最多 64 字' }); return; }

    result.records.push({
      resourceType,
      type,
      category: category.name,
      icon: category.icon,
      color: category.color,
      amount: Math.round(amount * 100) / 100,
      unit: expectedUnit,
      location,
      time,
      clientId: clientId || undefined,
      userAdded: true
    });
  });

  return result;
}