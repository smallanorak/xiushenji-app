// constants-achievements.js —— 成就 / 额度 / 等级 / 语录库常量（domain.md §3、§4）。
// 常量只在此处改一处，渲染与判定只读此文件。

export const ACHIEVEMENTS = [
  { id: 1, name: '初出茅庐', icon: '初', color: '#5B8C85', desc: '完成第一次记账', target: 1,  type: 'records',   points: 50 },
  { id: 2, name: '精打细算', icon: '精', color: '#3498DB', desc: '累计记账20笔',   target: 20, type: 'records',   points: 100 },
  { id: 3, name: '理财达人', icon: '达', color: '#9B59B6', desc: '累计记账50笔',   target: 50, type: 'records',   points: 200 },
  { id: 4, name: '持之以恒', icon: '恒', color: '#4A7C59', desc: '连续3天记账',    target: 3,  type: 'continuous', points: 100 },
  { id: 5, name: '坚持不懈', icon: '坚', color: '#27AE60', desc: '连续7天记账',    target: 7,  type: 'continuous', points: 300 },
  { id: 6, name: '面面俱到', icon: '面', color: '#00BCD4', desc: '记录过所有类型', target: 4,  type: 'allTypes',   points: 200 },
  { id: 7, name: '小有积蓄', icon: '蓄', color: '#E74C3C', desc: '累计记账1000元', target: 1000, type: 'moneyTotal', points: 150 },
  { id: 8, name: '时间管理', icon: '时', color: '#3498DB', desc: '累计记录50小时', target: 50,  type: 'timeTotal',  points: 100 }
];

export const DEFAULT_BUDGETS = [
  { resourceType: 'money',  limit: 5000, used: 1200, unit: '元',   color: '#E74C3C', enabled: true,  period: 'month' },
  { resourceType: 'time',   limit: 40,   used: 28,   unit: '小时', color: '#3498DB', enabled: true,  period: 'week'  },
  { resourceType: 'emotion',limit: 30,   used: 12,   unit: '次',   color: '#9B59B6', enabled: true,  period: 'month' },
  { resourceType: 'energy', limit: 100,  used: 45,   unit: '点',   color: '#27AE60', enabled: true,  period: 'week'  }
];

// 修身报告古典语录库（出处已核对，禁止杜撰）。
export const QUOTES = [
  { text: '吾日三省吾身：为人谋而不忠乎？与朋友交而不信乎？传不习乎？', source: '《论语·学而》', author: '曾子' },
  { text: '知止而后有定，定而后能静，静而后能安，安而后能虑，虑而后能得。', source: '《大学》', author: '' },
  { text: '合抱之木，生于毫末；九层之台，起于累土；千里之行，始于足下。', source: '《道德经》', author: '老子' },
  { text: '不积跬步，无以至千里；不积小流，无以成江海。', source: '《荀子·劝学》', author: '荀子' },
  { text: '君子慎独。', source: '《中庸》', author: '' },
  { text: '天行健，君子以自强不息。', source: '《周易》', author: '' },
  { text: '博学之，审问之，慎思之，明辨之，笃行之。', source: '《中庸》', author: '' },
  { text: '知者不惑，仁者不忧，勇者不惧。', source: '《论语·子罕》', author: '孔子' },
  { text: '勿以善小而不为，勿以恶小而为之。', source: '《三国志》', author: '刘备' },
  { text: '静以修身，俭以养德。', source: '《诫子书》', author: '诸葛亮' }
];

export const ENCOURAGEMENTS = [
  '每一次记录，都是对自我的一次觉察。',
  '数字背后，是你对生活的认真态度。',
  '修身之路，不在远方，就在每日的坚持之中。',
  '你记录的不仅是数字，更是成长的足迹。',
  '量入为出，知止有度，此乃修身之本。'
];
