// CSV 导入：解析、表头、分类校验、上限截断、公式注入防护（导出侧在 test-core-export）。
import assert from 'node:assert/strict';
import { parseCSV, buildImportRecords, MAX_IMPORT_ROWS } from './core-import.js';

// 基础：BOM + CRLF + 引号内的逗号/换行/双引号
const text = '\uFEFF时间,资源类型,收支,分类,数量,单位,地点\r\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,35.5,元,"公司,食堂"\r\n'
  + '2026-12-04 10:00,时间,收入,专注,2,小时,"他说""好"""\r\n';
const rows = parseCSV(text);
assert.equal(rows.length, 3);
assert.equal(rows[1][6], '公司,食堂');
assert.equal(rows[2][6], '他说"好"');

const parsed = buildImportRecords(text);
assert.equal(parsed.errors.length, 0, JSON.stringify(parsed.errors));
assert.equal(parsed.records.length, 2);
assert.equal(parsed.records[0].resourceType, 'money');
assert.equal(parsed.records[0].type, 'expense');
assert.equal(parsed.records[0].icon, '餐');
assert.equal(parsed.records[0].amount, 35.5);
assert.equal(parsed.records[0].location, '公司,食堂');
assert.equal(parsed.records[0].time.getHours(), 9);
assert.equal(parsed.records[1].resourceType, 'time');
assert.equal(parsed.records[1].unit, '小时');

// 缺列直接报错
assert.equal(buildImportRecords('时间,分类\n2026-12-04,餐饮').errors[0].message.includes('资源类型'), true);

// 行级错误：分类不属于该资源、数量非法、收支非法
const bad = buildImportRecords('时间,资源类型,收支,分类,数量\n'
  + '2026-12-04 09:30,金钱,支出,专注,10\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,0\n'
  + '2026-12-04 09:30,金钱,借出,餐饮,10\n');
assert.equal(bad.records.length, 0);
assert.equal(bad.errors.length, 3);
assert.equal(bad.errors[0].line, 2);

// 单位/地点/金额按服务端约束前置校验，错误行带行号
const invalid = buildImportRecords('时间,资源类型,收支,分类,数量,单位,地点\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,10,美元,食堂\n'
  + '2026-12-04 09:30,时间,支出,工作,2,小时,' + '长'.repeat(65) + '\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,10000000000,元,食堂\n');
assert.equal(invalid.records.length, 0);
assert.deepEqual(invalid.errors.map(e => e.line), [2, 3, 4]);

// 地点 30/31 与服务端同边界；clientId 最多 64
const boundary = buildImportRecords('时间,资源类型,收支,分类,数量,地点,clientId\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,10,' + '长'.repeat(30) + ',c-ok\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,10,' + '长'.repeat(31) + ',c-long-location\n'
  + '2026-12-04 09:30,金钱,支出,餐饮,10,食堂,' + 'c'.repeat(65) + '\n');
assert.equal(boundary.records.length, 1, '只有 30 字地点 + 合法 clientId 应导入');
assert.equal(boundary.errors.length, 2);
assert.deepEqual(boundary.errors.map(e => e.line), [3, 4]);
assert.match(boundary.errors[0].message, /地点最多 30 字/);
assert.match(boundary.errors[1].message, /clientId 最多 64 字/);

// 单位列只做校验：合法单位被规范成资源标准单位，clientId 可透传
const normalized = buildImportRecords('时间,资源类型,收支,分类,数量,单位,地点,clientId\n'
  + '2026-12-04 09:30,时间,支出,工作,2,小时,办公室,c-1\n');
assert.equal(normalized.errors.length, 0);
assert.equal(normalized.records[0].unit, '小时');
assert.equal(normalized.records[0].clientId, 'c-1');

// 超过上限只导前 500 行并标记截断
const many = ['时间,资源类型,收支,分类,数量']
  .concat(Array.from({ length: MAX_IMPORT_ROWS + 5 }, () => '2026-12-04 09:30,金钱,支出,餐饮,1'))
  .join('\n');
const capped = buildImportRecords(many);
assert.equal(capped.records.length, MAX_IMPORT_ROWS);
assert.equal(capped.truncated, true);

console.log('✅ core-import 测试通过');