// core-sync.js —— 云同步的纯逻辑：本地记录 ↔ 服务端记录互转、拉取合并计划。
//
// 设计约束：
// 1. 只做数据变换，不碰网络、不碰 IndexedDB，浏览器与 Node 测试共用同一套规则；
// 2. 服务端只认原始事实（资源/收支/分类/数量/地点/时间），icon/color/unit 由服务端快照，
//    所以上行载荷不带这三项，避免两端口径不一致；
// 3. 时间一律按「本地墙钟」传，不做 UTC 换算：服务端以 Asia/Shanghai 落库，前端也按本地解析。

export const SYNC_PAGE_SIZE = 100;

/** Date | 毫秒 | 字符串 → yyyy-MM-ddTHH:mm:ss（本地时间，不转 UTC）。 */
export function toRecordTime(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) throw new Error('时间不合法');
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    + `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 服务端时间串 → Date（无时区后缀，按本地时间解析）。 */
export function parseRecordTime(text) {
  if (!text) return new Date();
  const normalized = String(text).trim().replace(' ', 'T');
  const d = new Date(normalized);
  return isNaN(d.getTime()) ? new Date() : d;
}

function round2(n) {
  const v = Number(n);
  return isFinite(v) ? Math.round(v * 100) / 100 : 0;
}

/** 本地记录 → 新增/编辑接口载荷。clientId 只在有值时携带，老数据不受影响。 */
export function toApiPayload(record) {
  const payload = {
    resourceType: record.resourceType,
    type: record.type,
    category: record.category,
    amount: round2(record.amount),
    location: String(record.location || '').trim(),
    recordTime: toRecordTime(record.time)
  };
  if (record.clientId) payload.clientId = String(record.clientId);
  return payload;
}

/** 服务端记录 → 本地记录（localId 由调用方分配，保持本地自增主键不与远端混用）。 */
export function fromApiRecord(view, localId) {
  return {
    id: localId,
    remoteId: Number(view.id),
    resourceType: view.resourceType,
    type: view.type,
    category: view.category,
    icon: view.icon,
    color: view.color,
    amount: round2(view.amount),
    unit: view.unit,
    location: view.location || '',
    time: parseRecordTime(view.recordTime),
    remoteUpdatedAt: String(view.updatedAt || ''),
    clientId: view.clientId ? String(view.clientId) : undefined,
    userAdded: true,
    synced: true
  };
}

/**
 * 内容指纹：资源|收支|分类|金额|秒级时间|地点。
 * 用来识别「同一笔记录」——服务端时间只到秒，所以本地毫秒部分截断后再比。
 */
export function fingerprint(record) {
  const time = record.time !== undefined ? record.time : record.recordTime;
  const seconds = Math.floor(new Date(time).getTime() / 1000);
  return [
    record.resourceType,
    record.type,
    record.category,
    round2(record.amount).toFixed(2),
    seconds,
    String(record.location || '').trim()
  ].join('|');
}

/**
 * 远端记录 → 可直接 Object.assign 到本地记录的补丁（保留本地 id，只覆盖事实与基线）。
 * 用于「另一端改过这条」时把远端内容落到本地，不新增记录。
 */
export function remotePatch(view) {
  return {
    remoteId: Number(view.id),
    remoteUpdatedAt: String(view.updatedAt || ''),
    resourceType: view.resourceType,
    type: view.type,
    category: view.category,
    icon: view.icon,
    color: view.color,
    amount: round2(view.amount),
    unit: view.unit,
    location: view.location || '',
    time: parseRecordTime(view.recordTime),
    synced: true
  };
}

/**
 * 拉取合并计划：
 * - 本地已绑定 remoteId 的记录不再插入；若远端 updatedAt 与本地基线不同且本地没有未推送改动，
 *   生成一条 updates（远端改过，以远端为准）；
 * - 内容指纹相同的本地未绑定记录只做「绑定」，不重复插入；
 * - 其余远端记录插入本地，id 从 startId 起顺延。
 * demo 记录是内置示例，不参与绑定也不入库；回收站记录与别的账号的记录同样不参与。
 */
export function planMerge(localRecords, remoteViews, startId, ownerKey) {
  const bound = new Set();
  const unboundByClientId = new Map();
  const unboundByFp = new Map();
  for (const r of localRecords || []) {
    if (r.remoteId) bound.add(Number(r.remoteId));
    else if (!r.demo && !r.deletedAt && !isForeignRecord(r, ownerKey) && r.id != null) {
      const clientId = r.clientId ? String(r.clientId) : '';
      // clientId 是幂等主键；只有两边都没有 clientId 的旧数据才退回内容指纹。
      if (clientId) unboundByClientId.set(clientId, r);
      else unboundByFp.set(fingerprint(r), r);
    }
  }

  const added = [];
  const bindings = [];
  const updates = [];
  const seenRemoteIds = new Set();
  const viewByRemoteId = new Map();
  let skipped = 0;
  let nextId = startId;

  for (const view of remoteViews || []) {
    const remoteId = Number(view.id);
    // 翻页漂移或同批重复时，同一个远端 id 只处理一次
    if (seenRemoteIds.has(remoteId)) { skipped++; continue; }
    seenRemoteIds.add(remoteId);
    viewByRemoteId.set(remoteId, view);
    if (bound.has(remoteId)) { skipped++; continue; }

    const remoteClientId = view.clientId ? String(view.clientId) : '';
    let match = remoteClientId ? unboundByClientId.get(remoteClientId) : null;
    if (match) {
      unboundByClientId.delete(remoteClientId);
    } else if (!remoteClientId) {
      // 兼容旧服务端：远端和本地都没有 clientId 时才做内容指纹绑定。
      const key = fingerprint(view);
      match = unboundByFp.get(key);
      if (match) unboundByFp.delete(key);
    }
    if (match) {
      bindings.push({ localId: match.id, remoteId, remoteUpdatedAt: String(view.updatedAt || '') });
      skipped++;
      continue;
    }
    added.push(fromApiRecord(view, nextId++));
  }

  // 远端编辑传播：只覆盖「本地没有未推送改动」的记录；本地 dirty 时本地优先，由 push 覆盖远端
  for (const r of localRecords || []) {
    if (!r.remoteId || r.demo || r.id == null) continue;
    const view = viewByRemoteId.get(Number(r.remoteId));
    if (!view || !view.updatedAt) continue;
    if (String(view.updatedAt) === String(r.remoteUpdatedAt || '')) continue;
    if (r.dirty) continue;
    updates.push({ localId: r.id, remoteId: Number(r.remoteId), patch: remotePatch(view) });
  }

  return { added, bindings, updates, skipped, nextId };
}

/**
 * 远端删除传播：本地绑定了 remoteId、但远端已不存在的记录。
 * 只能在「完整拉取」（拿到全部页）之后调用，否则会把没翻到的记录误判成已删。
 * 只处理「明确属于当前账号」的记录：切到另一个账号时，别的账号的记录不在它的远端列表里，
 * 但那是「不属于这个账号」，不是「被删了」。
 */
export function planDeletions(localRecords, remoteViews, ownerKey) {
  const alive = new Set((remoteViews || []).map(v => Number(v.id)));
  return (localRecords || [])
    .filter(r => r.remoteId && !r.demo && r.id != null && !r.deletedAt
      && ownerKey && r.owner === ownerKey
      && !alive.has(Number(r.remoteId)))
    .map(r => r.id);
}

/** 账号标识：服务器地址 + 用户名，规范化后拼接。用于判断本地记录属于哪个账号。 */
export function ownerKeyOf(serverUrl, username) {
  const server = String(serverUrl || '').trim().replace(/\/+$/, '').toLowerCase();
  const user = String(username || '').trim().toLowerCase();
  if (!server || !user) return '';
  return server + '|' + user;
}

/** 这条记录是不是别的账号的（有归属且与当前账号不同）。 */
export function isForeignRecord(record, ownerKey) {
  return !!record && !!record.owner && !!ownerKey && record.owner !== ownerKey;
}

/**
 * 删除传播的保险丝：一批待删记录（>= 3 条）遇上远端总量骤降（清零、或比上次少一半以上）时，
 * 先别删——很可能是服务端重建/换库/登错账号，而不是用户真的删光了。
 * 单条删除不放行会误伤「在另一台设备上删掉最后一笔」的日常操作，而本地已是回收站，可恢复。
 */
export function shouldPauseDeletions(lastTotal, total, candidateCount) {
  if (!candidateCount || candidateCount < 3) return false;
  if (total === 0) return true;
  const last = Number(lastTotal) || 0;
  return last >= 3 && total < last * 0.5;
}