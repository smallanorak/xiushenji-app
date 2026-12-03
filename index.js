// index.js —— 模块层统一出口。页面/组件只从这里 import，不直接散落引用内部文件。
// 分层：constants（静态配置）→ core（纯逻辑，可测试）→ store（持久化）→ dom-safe（渲染安全）→ view（页面组装，后续）。

export * from './constants-resources.js';
export * from './constants-achievements.js';
export * from './core-math.js';
export * from './core-achievements.js';
export * from './core-export.js';
export * from './core-quick.js';
export * from './core-migrate.js';
export * from './dom-safe.js';
export * from './store-db.js';
