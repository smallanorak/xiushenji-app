// test-core-export.mjs —— CSV 转义 / 排序 / BOM / 文件名，Node 内置 assert。
import assert from 'node:assert';
import { csvCell, buildCSV, csvFileName, CSV_HEADER } from './core-export.js';

// 普通单元格不包裹
assert.strictEqual(csvCell('餐饮'), '餐饮');
// 含逗号 → 包裹双引号
assert.strictEqual(csvCell('早餐,咖啡'), '"早餐,咖啡"');
// 含双引号 → 翻倍
assert.strictEqual(csvCell('说"你好"'), '"说""你好"""');
// 含换行 → 包裹
assert.ok(csvCell('行1\n行2').startsWith('"'), '换行被包裹');
// 公式注入：以 = + - @ 开头的值补单引号，不能原样落进 Excel
assert.strictEqual(csvCell('=HYPERLINK("http://evil")'), `"'=HYPERLINK(""http://evil"")"`);
assert.strictEqual(csvCell('+1'), "'+1");
assert.strictEqual(csvCell('-5'), "'-5");
assert.strictEqual(csvCell('@SUM(A1)'), "'@SUM(A1)");
assert.strictEqual(csvCell('正常文本=1'), '正常文本=1', '不在开头不处理');

// BOM 开头
const csv = buildCSV([
  { time: new Date(2026, 11, 1, 9, 30).getTime(), resourceType: 'money', type: 'expense', category: '餐饮,外卖', amount: 35.5, unit: '元', location: '家"门口"' },
  { time: new Date(2026, 11, 2, 8, 0).getTime(), resourceType: 'time', type: 'income', category: '高效', amount: 2, unit: '小时', location: '' }
]);
assert.ok(csv.charCodeAt(0) === 0xFEFF, '首字符为 BOM');
assert.ok(csv.includes(CSV_HEADER.join(',')), '表头齐全');
// 含逗号字段被转义
assert.ok(csv.includes('"餐饮,外卖"'), '逗号字段已转义');
assert.ok(csv.includes('"家""门口"""'), '引号字段已翻倍');
// 按 time 升序：12-01 在 12-02 前
const i1 = csv.indexOf('2026-12-01');
const i2 = csv.indexOf('2026-12-02');
assert.ok(i1 > 0 && i2 > i1, '按时间升序');

// 文件名
const name = csvFileName(new Date(2026, 11, 3));
assert.strictEqual(name, '修身记记录_2026-12-03.csv', '文件名格式');

console.log('✅ core-export 全部通过');
