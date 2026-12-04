// test-core-sync.mjs —— 云同步纯逻辑：时间串、载荷、远端转换、指纹与合并计划
import assert from 'node:assert/strict';
import {
  toRecordTime, parseRecordTime, toApiPayload, fromApiRecord, fingerprint, planMerge, planDeletions, SYNC_PAGE_SIZE
} from './core-sync.js';

const d = new Date(2026, 11, 4, 9, 5, 7, 321);
assert.equal(toRecordTime(d), '2026-12-04T09:05:07', '时间串必须补零且不带毫秒');
assert.equal(toRecordTime(Date.now()).length, 19);
assert.throws(() => toRecordTime('abc'), /时间不合法/);

assert.equal(parseRecordTime('2026-12-04T09:05:07').getTime(), new Date(2026, 11, 4, 9, 5, 7).getTime());
assert.equal(parseRecordTime('2026-12-04 09:05:07').getHours(), 9, '空格分隔也要能解析');
assert.ok(!isNaN(parseRecordTime('').getTime()), '空值回退当前时间，不抛错');

const local = {
  id: 7, resourceType: 'money', type: 'expense', category: '餐饮', icon: '餐', color: '#fff',
  amount: 35.555, unit: '元', location: '  公司食堂  ', time: d, userAdded: true
};

// 上行只带原始事实，金额定点、地点 trim
const payload = toApiPayload(local);
assert.deepEqual(Object.keys(payload).sort(), ['amount', 'category', 'location', 'recordTime', 'resourceType', 'type']);
assert.equal(payload.amount, 35.56);
assert.equal(payload.location, '公司食堂');
assert.equal(payload.recordTime, '2026-12-04T09:05:07');
assert.equal(payload.icon, undefined, 'icon 由服务端快照，不上行');

// 下行：保留服务端快照的样式与单位，id 用本地分配的，remoteId 单独记
const remote = {
  id: 9001, resourceType: 'energy', type: 'expense', category: '疲劳', icon: '倦', color: '#123456',
  amount: 30, unit: '点', location: '', recordTime: '2026-12-04T09:05:07', createdAt: '2026-12-04T09:05:08'
};
const mapped = fromApiRecord(remote, 42);
assert.equal(mapped.id, 42);
assert.equal(mapped.remoteId, 9001);
assert.equal(mapped.time.getHours(), 9);
assert.equal(mapped.unit, '点');
assert.equal(mapped.icon, '倦');

// 指纹：毫秒不同但同秒视为同一笔；地点空白差异忽略
const a = { ...local, amount: 35.5, location: '公司食堂' };
const b = { ...local, amount: 35.5, location: ' 公司食堂 ', time: new Date(2026, 11, 4, 9, 5, 7, 999) };
assert.equal(fingerprint(a), fingerprint(b));
assert.notEqual(fingerprint(a), fingerprint({ ...a, amount: 36 }));
assert.equal(fingerprint({ ...remote }), fingerprint({ ...remote, time: parseRecordTime(remote.recordTime) }),
  '远端记录（recordTime）与本地记录（Date）指纹必须一致');

// 合并：已绑定跳过、同内容绑定、其余新增、demo 不参与绑定
const localRecords = [
  { ...a, id: 1, remoteId: 500, remoteUpdatedAt: '2026-12-04T09:05:08' },  // 已绑定且基线一致
  { ...a, id: 2, amount: 88 },                                            // 与远端同内容，待绑定
  { ...a, id: 3, amount: 999, demo: true }                                // 内置示例，不参与
];
const remoteViews = [
  { id: 500, resourceType: 'money', type: 'expense', category: '餐饮', amount: 100, unit: '元', icon: '餐', color: '#000', location: '', recordTime: '2026-12-04T09:05:07', updatedAt: '2026-12-04T09:05:08' },
  { id: 501, resourceType: 'money', type: 'expense', category: '餐饮', amount: 88, unit: '元', icon: '餐', color: '#000', location: '公司食堂', recordTime: '2026-12-04T09:05:07', updatedAt: '2026-12-04T09:05:09' },
  { id: 502, resourceType: 'time', type: 'income', category: '阅读', amount: 1, unit: '小时', icon: '读', color: '#111', location: '', recordTime: '2026-12-03T21:00:00', updatedAt: '2026-12-03T21:00:01' }
];
const plan = planMerge(localRecords, remoteViews, 10);
assert.equal(plan.bindings.length, 1);
assert.deepEqual(plan.bindings[0], { localId: 2, remoteId: 501, remoteUpdatedAt: '2026-12-04T09:05:09' });
assert.equal(plan.added.length, 1);
assert.equal(plan.added[0].remoteId, 502);
assert.equal(plan.added[0].id, 10);
assert.equal(plan.added[0].remoteUpdatedAt, '2026-12-03T21:00:01', '新增记录要带上远端基线');
assert.equal(plan.nextId, 11);
assert.equal(plan.skipped, 2);
assert.deepEqual(plan.updates, [], '基线一致时不应产生远端覆盖');
assert.equal(SYNC_PAGE_SIZE, 100, '单页大小要与服务端 size 上限一致');

// 远端编辑传播：远端 updatedAt 变了且本地没有未推送改动 → 生成覆盖补丁
const edited = { ...remoteViews[0], amount: 120, updatedAt: '2026-12-04T10:00:00' };
const editPlan = planMerge([{ ...a, id: 1, remoteId: 500, remoteUpdatedAt: '2026-12-04T09:05:08' }], [edited], 10);
assert.equal(editPlan.updates.length, 1);
assert.equal(editPlan.updates[0].localId, 1);
assert.equal(editPlan.updates[0].patch.amount, 120);
assert.equal(editPlan.updates[0].patch.remoteUpdatedAt, '2026-12-04T10:00:00');

// 本地有未推送改动时本地优先，不让远端覆盖
const dirtyPlan = planMerge([{ ...a, id: 1, remoteId: 500, remoteUpdatedAt: '2026-12-04T09:05:08', dirty: true }], [edited], 10);
assert.deepEqual(dirtyPlan.updates, []);

// 老服务端不返回 updatedAt 时不做覆盖判断，避免每轮都重写
const legacyPlan = planMerge([{ ...a, id: 1, remoteId: 500, remoteUpdatedAt: '2026-12-04T09:05:08' }],
  [{ ...remoteViews[0], updatedAt: undefined }], 10);
assert.deepEqual(legacyPlan.updates, []);

// 远端删除传播：完整拉取后，绑定了 remoteId 却不在列表里的记录判定为已删
assert.deepEqual(planDeletions([{ ...a, id: 1, remoteId: 500 }, { ...a, id: 2 }], [remoteViews[0]]), []);
assert.deepEqual(
  planDeletions([{ ...a, id: 1, remoteId: 500 }, { ...a, id: 2, remoteId: 501 }, { ...a, id: 3 }], [remoteViews[0]]),
  [2], '只有绑定且远端缺失的记录才算删除，本地未绑定的不动'
);
assert.deepEqual(planDeletions([{ ...a, id: 9, remoteId: 777, demo: true }], []), [], 'demo 不参与删除判断');

// 空输入不炸
const empty = planMerge([], [], 5);
assert.deepEqual(empty.added, []);
assert.deepEqual(empty.bindings, []);
assert.deepEqual(empty.updates, []);
assert.equal(empty.nextId, 5);

// 同一批远端视图里重复的同一条（翻页漂移）只应插入一次
const dupPlan = planMerge([], [remoteViews[2], remoteViews[2]], 20);
assert.equal(dupPlan.added.length, 1, '同一 remoteId 重复出现只能插入一条');
assert.equal(dupPlan.skipped, 1);
assert.equal(dupPlan.nextId, 21);

console.log('✅ core-sync 测试通过');