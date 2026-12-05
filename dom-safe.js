// dom-safe.js —— 渲染安全与展示格式化（浏览器环境）。
// 硬要求：任何用户可控文本拼进 innerHTML 前必须经 escapeHtml。

/** XSS 转义：& < > " ' 全部转义。 */
export function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 相对时间展示：分钟前 / 小时前 / 昨天 / M月D日。 */
export function formatTime(date) {
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  if (diff < 172800000) return '昨天';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}
