// sync-smoke.mjs —— 对着真实 xiushenji-server 跑一遍「同步」链路（零依赖）。
//
// 用法：node sync-smoke.mjs http://localhost:8080
// 它复用浏览器端同一套 core-sync.js 映射函数，验证：注册 → 上传 → 分页拉取 →
// 合并计划 → 编辑 → 删除 → CORS 头。只用于本地/自建服务器自检，不写入仓库数据。

import assert from 'node:assert/strict';
import { toApiPayload, planMerge, planDeletions, ownerKeyOf } from './core-sync.js';

const base = (process.argv[2] || 'http://localhost:8080').replace(/\/+$/, '');
const username = 'smoke_' + Date.now().toString(36);

async function call(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = 'Bearer ' + options.token;
  if (options.originNull) headers.Origin = 'null';
  const resp = await fetch(base + path, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const text = await resp.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { throw new Error(`非 JSON 响应（HTTP ${resp.status}）：${text.slice(0, 120)}`); }
  if (!json || json.code !== 'OK') {
    throw new Error(`接口失败 ${path}：${json ? json.code + ' ' + json.message : 'HTTP ' + resp.status}`);
  }
  return { data: json.data, headers: resp.headers };
}

const now = Date.now();
const localSeed = [
  { id: 1, resourceType: 'money', type: 'expense', category: '餐饮', amount: 35.5, location: '公司食堂', time: new Date(now - 3600_000) },
  { id: 2, resourceType: 'time', type: 'income', category: '高效', amount: 1.5, location: '', time: new Date(now - 7200_000) },
  { id: 3, resourceType: 'emotion', type: 'expense', category: '焦虑', amount: 2, location: '', time: new Date(now - 10800_000) }
];

// 1. 注册（Origin: null 模拟双击打开的 file:// 页面）
const reg = await call('/api/v1/auth/register', {
  method: 'POST', originNull: true,
  body: { username, password: 'secret123', nickname: '同步冒烟' }
});
const token = reg.data.token;
assert.ok(token, '注册应返回令牌');
assert.ok(['*', 'null'].includes(reg.headers.get('access-control-allow-origin')), '应返回 CORS 放行头');
console.log(`✅ 注册 OK：${username}，CORS=${reg.headers.get('access-control-allow-origin')}`);

// 2. 按浏览器同一套映射函数上传
let remoteIds = [];
for (const record of localSeed) {
  const created = await call('/api/v1/records', { method: 'POST', token, body: toApiPayload(record) });
  remoteIds.push(created.data.record.id);
  assert.equal(created.data.record.unit, { money: '元', time: '小时', emotion: '次' }[record.resourceType], '单位应由服务端快照');
  assert.ok(created.data.record.updatedAt, '响应必须带 updatedAt，前端靠它判断远端是否改过');
}
console.log(`✅ 上传 3 条：${remoteIds.join(',')}`);

// 3. 分页拉取（每页 2 条，验证翻页与总数）
const views = [];
let page = 1;
let total = 0;
while (page <= 10) {
  const res = await call(`/api/v1/records?page=${page}&size=2`, { token });
  total = res.data.total;
  views.push(...res.data.records);
  if (views.length >= total || !res.data.records.length) break;
  page++;
}
assert.equal(total, 3);
assert.equal(views.length, 3);
assert.equal(new Set(views.map(v => v.id)).size, 3, '翻页不应重复');
console.log(`✅ 分页拉取 OK：${page} 页共 ${views.length} 条`);

// 4. 模拟本地已有一份同样内容但未绑定远端 → 应只绑定，不重复插入
const localCopy = localSeed.map((r, i) => ({ ...r, remoteId: undefined, icon: '', color: '', unit: '' }));
const plan = planMerge(localCopy, views, 100);
assert.equal(plan.added.length, 0, '同内容记录应绑定而非新增');
assert.equal(plan.bindings.length, 3, '三条都应绑定 remoteId');

// 5. 空本地 → 全部新增，id 顺延
const fresh = planMerge([], views, 1);
assert.equal(fresh.added.length, 3);
assert.equal(fresh.added[0].id, 1);
assert.equal(fresh.nextId, 4);
console.log('✅ 合并计划 OK：同内容只绑定，空本地全量拉取');

// 6. 编辑 + 删除（走浏览器同样的 PUT / DELETE）
await call('/api/v1/records/' + remoteIds[0], {
  method: 'PUT', token,
  body: toApiPayload({ ...localSeed[0], amount: 40 })
});
await call('/api/v1/records/' + remoteIds[1], { method: 'DELETE', token });

const after = await call('/api/v1/records?page=1&size=100', { token });
assert.equal(after.data.total, 2, '删除后应只剩两条');
assert.equal(Number(after.data.records.find(r => r.id === remoteIds[0]).amount), 40, '编辑应生效');
console.log('✅ 编辑 / 删除 OK');

// 6.1 远端编辑传播：本地基线比远端旧 → 生成覆盖补丁；远端已删 → 判定为删除
const editedView = after.data.records.find(r => r.id === remoteIds[0]);
const changedPlan = planMerge(
  [{ id: 1, remoteId: remoteIds[0], remoteUpdatedAt: '2000-01-01T00:00:00', time: new Date(now - 3600_000),
     resourceType: 'money', type: 'expense', category: '餐饮', amount: 35.5, location: '公司食堂' }],
  [editedView], 2
);
assert.equal(changedPlan.updates.length, 1, '远端 updatedAt 变化时应生成覆盖补丁');
assert.equal(changedPlan.updates[0].patch.amount, 40);
const owner = ownerKeyOf(base, username);
const gonePlan = planDeletions(
  [{ id: 2, remoteId: remoteIds[1], owner, resourceType: 'time', type: 'income', category: '高效', amount: 1.5, location: '', time: new Date(now) }],
  after.data.records,
  owner
);
assert.deepEqual(gonePlan, [2], '远端已软删除的记录应判定为本地需删除');
// 换一个账号的归属标识时，同一条记录不能被误判成「远端已删」
assert.deepEqual(planDeletions(
  [{ id: 2, remoteId: remoteIds[1], owner, resourceType: 'time', type: 'income', category: '高效', amount: 1.5, location: '', time: new Date(now) }],
  after.data.records, ownerKeyOf(base, username + '_other')
), [], '归属不匹配时不得传播删除');
console.log('✅ 远端编辑传播 / 删除判定 OK');

// 7. 软删除的记录不应出现在查询里
assert.ok(!after.data.records.some(r => r.id === remoteIds[1]), '已删除记录不应返回');

console.log('\n🎉 同步链路冒烟通过');