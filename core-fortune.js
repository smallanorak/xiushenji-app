// core-fortune.js —— 今日修身签：日期 + 近 7 日账本状态 -> 稳定的每日自省提示。
// 这不是预测，也不使用随机数；同一天、同一账本状态必须得到同一结果。

export const FORTUNE_DISCLAIMER = '文化娱乐与自我提醒，不构成预测或决策建议。';

export const FORTUNE_THEMES = [
  {
    id: 'qian',
    name: '乾 · 自强不息',
    quote: '天行健，君子以自强不息。',
    source: '《周易·乾》',
    reading: '今日先把力气用在能持续推进的一件事上，不急着证明给谁看。'
  },
  {
    id: 'kun',
    name: '坤 · 厚德载物',
    quote: '地势坤，君子以厚德载物。',
    source: '《周易·坤》',
    reading: '今日宜承接，不宜硬扛；把该做的事稳住，就是进展。'
  },
  {
    id: 'qian2',
    name: '谦 · 卑以自牧',
    quote: '谦谦君子，卑以自牧也。',
    source: '《周易·谦》',
    reading: '今日把姿态放低一点，先听清楚，再表达。'
  },
  {
    id: 'fu',
    name: '复 · 不远而复',
    quote: '不远复，无祗悔，元吉。',
    source: '《周易·复》',
    reading: '今日若走偏了，不必自责到底；回到下一步就好。'
  },
  {
    id: 'heng',
    name: '恒 · 立不易方',
    quote: '君子以立不易方。',
    source: '《周易·恒》',
    reading: '今日不求快，求不断；把一件小事再做一遍。'
  },
  {
    id: 'sun',
    name: '损 · 惩忿窒欲',
    quote: '君子以惩忿窒欲。',
    source: '《周易·损》',
    reading: '今日宜做减法：少一点冲动，少一点无谓的消耗。'
  },
  {
    id: 'yi',
    name: '益 · 见善则迁',
    quote: '君子以见善则迁，有过则改。',
    source: '《周易·益》',
    reading: '今日看见可改之处，就改一小步，不等到万事俱备。'
  },
  {
    id: 'jiji',
    name: '既济 · 思患豫防',
    quote: '君子以思患而豫防之。',
    source: '《周易·既济》',
    reading: '今日顺的时候，先想一步风险；把收尾做好。'
  },
  {
    id: 'xueer',
    name: '学而 · 三省吾身',
    quote: '吾日三省吾身：为人谋而不忠乎？与朋友交而不信乎？传不习乎？',
    source: '《论语·学而》',
    reading: '今日留一点时间反省：哪里用力过猛，哪里其实可以放下。'
  },
  {
    id: 'zhizhi',
    name: '知止 · 定静安虑',
    quote: '知止而后有定，定而后能静，静而后能安，安而后能虑，虑而后能得。',
    source: '《大学》',
    reading: '今日先定边界，再谈效率；知道停在哪里，心才定。'
  },
  {
    id: 'shendu',
    name: '慎独 · 君子慎其独',
    quote: '故君子必慎其独也。',
    source: '《大学》',
    reading: '今日没人看见的时候，也按自己的标准做一件小事。'
  },
  {
    id: 'fanqiu',
    name: '反求 · 行有不得',
    quote: '行有不得者，皆反求诸己。',
    source: '《孟子·离娄上》',
    reading: '今日遇事先回到自己：能改的改，不能改的放下。'
  }
];

const RESOURCE_ORDER = ['money', 'time', 'emotion', 'energy'];

const DEFAULT_RESOURCE_META = {
  money: { name: '金钱', icon: 'money', color: '#B45F4D' },
  time: { name: '时间', icon: 'time', color: '#4B6F8F' },
  emotion: { name: '情感', icon: 'emotion', color: '#7B6884' },
  energy: { name: '精力', icon: 'energy', color: '#5C7A5B' }
};

const TONE_LABELS = {
  empty: '近 7 日未记',
  consume: '消耗偏多',
  nourish: '积蓄偏多',
  steady: '收支相持'
};

const FORTUNE_ACTIONS = {
  money: {
    empty: { yi: '先记一笔最小的支出，让钱的去向有迹可循', ji: '等月底再凭记忆补账' },
    consume: { yi: '把想买的东西放进清单，隔一晚再决定', ji: '用“已经花了”给自己继续加码' },
    nourish: { yi: '把结余的一小部分转入储蓄或备用', ji: '把余量当成可以随手花掉的奖励' },
    steady: { yi: '核对一笔固定支出，看看能否少一点', ji: '因为金额不大就忽略不计' }
  },
  time: {
    empty: { yi: '给今天留 20 分钟，只做一件要紧事', ji: '把时间全交给临时消息' },
    consume: { yi: '砍掉一件可做可不做的事', ji: '用忙碌填满所有空隙' },
    nourish: { yi: '把高效时段留给最重要的一件事', ji: '用效率感替代真正的进展' },
    steady: { yi: '按重要程度排出今天的三件事', ji: '被消息牵着走' }
  },
  emotion: {
    empty: { yi: '写下一句此刻的感受，不急着评判', ji: '把情绪压到看不见的地方' },
    consume: { yi: '把难受写成事实，再写一句需要', ji: '反复回放让你消耗的场景' },
    nourish: { yi: '把这份好心情分一点给身边的人', ji: '担心好状态随时会消失' },
    steady: { yi: '给情绪一个名字，再决定要不要回应', ji: '把平静当成没有问题' }
  },
  energy: {
    empty: { yi: '先睡够，再谈效率', ji: '靠咖啡和意志硬撑' },
    consume: { yi: '留一段真正的休息，不刷屏', ji: '透支后再用刺激补回来' },
    nourish: { yi: '趁着充沛，先做最难的一件事', ji: '一口气排满，不留恢复空间' },
    steady: { yi: '在还有余力时停下来十分钟', ji: '等到耗尽才休息' }
  }
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function localDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

// FNV-1a 32 位：只用于稳定挑选签文，不用于安全场景。
function hashString(input) {
  const str = String(input);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function startOfLocalDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function summarizeWindow(records, now) {
  const end = startOfLocalDay(now);
  const start = new Date(end);
  start.setDate(start.getDate() - 7);
  const summary = {};
  RESOURCE_ORDER.forEach(type => {
    summary[type] = {
      count: 0,
      expenseCount: 0,
      incomeCount: 0,
      expenseAmount: 0,
      incomeAmount: 0
    };
  });

  (Array.isArray(records) ? records : []).forEach(record => {
    if (!record || record.demo || record.deletedAt) return;
    const type = record.resourceType;
    if (!summary[type] || (record.type !== 'expense' && record.type !== 'income')) return;
    const time = new Date(record.time).getTime();
    if (!isFinite(time) || time < start.getTime() || time >= end.getTime()) return;
    const amount = Number(record.amount);
    if (!isFinite(amount) || amount <= 0) return;
    const row = summary[type];
    row.count += 1;
    if (record.type === 'expense') {
      row.expenseCount += 1;
      row.expenseAmount += amount;
    } else {
      row.incomeCount += 1;
      row.incomeAmount += amount;
    }
  });

  return summary;
}

function toneOf(type, row, budgets) {
  if (!row || row.count === 0) return 'empty';

  // 金钱额外看额度：接近上限时，比“笔数”更值得提示。
  if (type === 'money' && Array.isArray(budgets)) {
    const budget = budgets.find(item => item && item.resourceType === 'money' && item.enabled && Number(item.limit) > 0);
    if (budget && Number(budget.used) / Number(budget.limit) >= 0.8) return 'consume';
  }

  if (row.expenseCount >= 2 && row.expenseCount >= row.incomeCount * 2) return 'consume';
  if (row.incomeCount > row.expenseCount) return 'nourish';
  return 'steady';
}

export function buildDailyFortune(options) {
  const opts = options || {};
  const now = opts.date instanceof Date ? opts.date : new Date(opts.date || Date.now());
  const meta = opts.resourceMeta || DEFAULT_RESOURCE_META;
  const budgets = Array.isArray(opts.budgets) ? opts.budgets : [];
  const summary = summarizeWindow(opts.records, now);

  const resources = RESOURCE_ORDER.map(type => {
    const row = summary[type];
    const tone = toneOf(type, row, budgets);
    const actions = FORTUNE_ACTIONS[type][tone];
    const resource = meta[type] || DEFAULT_RESOURCE_META[type];
    return {
      type,
      name: resource.name,
      icon: resource.icon,
      color: resource.color,
      tone,
      toneLabel: TONE_LABELS[tone],
      yi: actions.yi,
      ji: actions.ji
    };
  });

  const signature = resources.map(item => item.type + ':' + item.tone).join('|');
  const seed = hashString(localDateKey(now) + '|' + String(opts.owner || 'guest') + '|' + signature);
  const theme = FORTUNE_THEMES[seed % FORTUNE_THEMES.length];

  return {
    dateKey: localDateKey(now),
    theme: {
      id: theme.id,
      name: theme.name,
      quote: theme.quote,
      source: theme.source,
      reading: theme.reading
    },
    resources,
    disclaimer: FORTUNE_DISCLAIMER
  };
}