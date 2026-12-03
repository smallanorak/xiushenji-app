// store-db.js —— IndexedDB 持久化层封装（浏览器环境，依赖 window.indexedDB）。
// 只负责存取，不含计算；记录 time 入库转毫秒时间戳，出库转回 Date。
// DB_NAME/STORE/索引与原型保持一致，迁移时不要改 keyPath。

export const DB_NAME = 'xiushenji_db';
export const DB_VERSION = 2;
export const STORE = 'records';

let dbPromise = null;

export function openDB(onWarn) {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('当前浏览器不支持 IndexedDB，记录仅保存在本次会话'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    // 迁移分支：按 oldVersion 逐级升，已升过的库不重复执行
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      const tx = e.target.transaction;
      const oldVersion = e.oldVersion || 0;
      let store;

      if (oldVersion < 1) {
        store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('time', 'time', { unique: false });
        store.createIndex('resourceType', 'resourceType', { unique: false });
      } else {
        store = tx.objectStore(STORE);
      }

      if (oldVersion < 2) {
        if (!store.indexNames.contains('type')) {
          store.createIndex('type', 'type', { unique: false });
        }
        // v1 → v2：历史记录规范化（金额定点、time 毫秒、unit 兜底），幂等
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor) return;
          const r = cursor.value;
          const amount = Number(r.amount);
          cursor.update({
            ...r,
            amount: isFinite(amount) ? Math.round(amount * 100) / 100 : 0,
            time: r.time instanceof Date ? r.time.getTime() : Number(r.time)
          });
          cursor.continue();
        };
      }
    };
    req.onblocked = () => onWarn && onWarn('检测到其他页面正在使用本应用，请关闭后刷新');
    req.onsuccess = (e) => {
      const db = e.target.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'));
  });
  return dbPromise;
}

/** 读取全部记录，按 time 倒序；失败 resolve([])。 */
export async function dbLoadRecords(onWarn) {
  try {
    const db = await openDB(onWarn);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result || [])
          .filter(r => r && typeof r === 'object')
          .map(r => {
            const amount = Number(r.amount);
            return {
              ...r,
              amount: isFinite(amount) ? Math.round(amount * 100) / 100 : 0,
              time: new Date(r.time)
            };
          });
        rows.sort((a, b) => b.time - a.time);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('dbLoadRecords 失败：', err);
    onWarn && onWarn('本地存储读取失败，本次以空数据启动');
    return [];
  }
}

/** 单条写入（新增/更新）。 */
export async function dbPutRecord(record, onWarn) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ ...record, time: record.time.getTime() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('dbPutRecord 失败：', err);
    onWarn && onWarn('记录保存失败，请检查浏览器存储权限');
  }
}

/** 单条删除。 */
export async function dbDeleteRecord(id, onWarn) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('dbDeleteRecord 失败：', err);
    onWarn && onWarn('删除失败，请稍后重试');
  }
}

/** 批量写入（首次灌入 demo 或全量重建）。 */
export async function dbPutAllRecords(records, onWarn) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      records.forEach(r => store.put({ ...r, time: r.time.getTime() }));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('dbPutAllRecords 失败：', err);
    onWarn && onWarn('批量保存失败');
  }
}
