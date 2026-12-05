// core-quick.js —— 一键快捷记账内核（零 DOM、零存储，可被 Node 直接测试）。
// 设计原则：配置驱动、四资源同构。任何资源都可以在 QUICK_TAGS 里登记常用「分类 + 数量」组合，
// 代码中不出现 if (resourceType === 'money') 这类特例分支；未登记的资源只是没有快捷标签。

/**
 * 常用组合登记：resourceType -> recordType -> [{ category, amount }]。
 * category 用分类名，渲染时到 CATEGORIES 里查快照（icon/color），避免颜色写两处。
 * 情绪按「次」，精力按「点」，与 domain.md 的单位一致。
 */
export const QUICK_TAGS = {
  emotion: {
    expense: [
      { category: '焦虑', amount: 1 },
      { category: '疲惫', amount: 1 },
      { category: '难过', amount: 1 },
      { category: '愤怒', amount: 1 }
    ],
    income: [
      { category: '开心', amount: 1 },
      { category: '平静', amount: 1 },
      { category: '感恩', amount: 1 },
      { category: '满足', amount: 1 }
    ]
  },
  energy: {
    expense: [
      { category: '疲劳', amount: 30 },
      { category: '透支', amount: 50 }
    ],
    income: [
      { category: '充沛', amount: 80 },
      { category: '良好', amount: 60 },
      { category: '一般', amount: 40 }
    ]
  }
};

/**
 * 取某资源 + 收支类型下可用的快捷组合，并把分类快照补齐。
 * 分类不存在（配置与 CATEGORIES 不同步）时跳过该条，不抛错、不渲染半截标签。
 * @returns {Array<{name, icon, color, amount, unit, resourceType, type}>}
 */
export function quickTagsOf(resourceType, recordType, categories, resourceMeta) {
  const group = QUICK_TAGS[resourceType];
  const list = (group && group[recordType]) || [];
  const cats = (categories && categories[resourceType] && categories[resourceType][recordType]) || [];
  const unit = (resourceMeta && resourceMeta[resourceType] && resourceMeta[resourceType].unit) || '';
  const out = [];
  for (const t of list) {
    const cat = cats.find(c => c.name === t.category);
    if (!cat) continue;
    out.push({
      resourceType,
      type: recordType,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      amount: t.amount,
      unit
    });
  }
  return out;
}

/**
 * 由快捷组合构造一条完整 Record（字段与 domain.md §3 一致，分类 icon/color 做快照）。
 * 只构造不落库，落库与成就重算由调用方负责。
 */
export function buildQuickRecord(tag, { id, time = new Date() } = {}) {
  if (!tag || !(tag.amount > 0)) return null;
  return {
    id,
    resourceType: tag.resourceType,
    type: tag.type,
    category: tag.name,
    icon: tag.icon,
    color: tag.color,
    amount: Math.round(tag.amount * 100) / 100,
    unit: tag.unit,
    location: '',
    time,
    userAdded: true
  };
}