// 生辰八字排盘：传统历法展示，不做吉凶、财运、健康、投资判断。
// 纯函数，不读写存储；H5 与小程序共用同一口径。

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'];
export const ELEMENT_META = {
  wood: { name: '木', color: '#4f7d5a' },
  fire: { name: '火', color: '#b4553f' },
  earth: { name: '土', color: '#a08048' },
  metal: { name: '金', color: '#8a8f98' },
  water: { name: '水', color: '#4b7290' }
};
const STEM_ELEMENTS = ['wood', 'wood', 'fire', 'fire', 'earth', 'earth', 'metal', 'metal', 'water', 'water'];
const BRANCH_ELEMENTS = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water'];
// 地支藏干（本气、中气、余气），只作展示，不参与明字五行计数。
export const BRANCH_HIDDEN = {
  子: ['癸'],
  丑: ['己', '癸', '辛'],
  寅: ['甲', '丙', '戊'],
  卯: ['乙'],
  辰: ['戊', '乙', '癸'],
  巳: ['丙', '戊', '庚'],
  午: ['丁', '己'],
  未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'],
  酉: ['辛'],
  戌: ['戊', '辛', '丁'],
  亥: ['壬', '甲']
};

export const BAZI_DISCLAIMER = '传统历法与八字排盘展示，仅供文化娱乐与自我认识，不构成预测或决策建议。';

export const BAZI_CITIES = [
  { name: '北京', longitude: 116.4074 },
  { name: '上海', longitude: 121.4737 },
  { name: '天津', longitude: 117.2008 },
  { name: '重庆', longitude: 106.5516 },
  { name: '广州', longitude: 113.2644 },
  { name: '深圳', longitude: 114.0579 },
  { name: '杭州', longitude: 120.1551 },
  { name: '南京', longitude: 118.7969 },
  { name: '武汉', longitude: 114.3054 },
  { name: '成都', longitude: 104.0665 },
  { name: '西安', longitude: 108.9398 },
  { name: '苏州', longitude: 120.5853 },
  { name: '郑州', longitude: 113.6254 },
  { name: '长沙', longitude: 112.9388 },
  { name: '青岛', longitude: 120.3826 },
  { name: '济南', longitude: 117.1201 },
  { name: '沈阳', longitude: 123.4315 },
  { name: '大连', longitude: 121.6147 },
  { name: '哈尔滨', longitude: 126.5349 },
  { name: '长春', longitude: 125.3235 },
  { name: '石家庄', longitude: 114.5149 },
  { name: '太原', longitude: 112.5489 },
  { name: '呼和浩特', longitude: 111.6708 },
  { name: '合肥', longitude: 117.2272 },
  { name: '福州', longitude: 119.2965 },
  { name: '厦门', longitude: 118.0894 },
  { name: '南昌', longitude: 115.8582 },
  { name: '南宁', longitude: 108.3669 },
  { name: '海口', longitude: 110.1999 },
  { name: '贵阳', longitude: 106.6302 },
  { name: '昆明', longitude: 102.8329 },
  { name: '拉萨', longitude: 91.1409 },
  { name: '兰州', longitude: 103.8343 },
  { name: '西宁', longitude: 101.7782 },
  { name: '银川', longitude: 106.2309 },
  { name: '乌鲁木齐', longitude: 87.6168 },
  { name: '香港', longitude: 114.1694 },
  { name: '澳门', longitude: 113.5439 },
  { name: '台北', longitude: 121.5654 }
];

const TERM_NAMES = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];
const TERM_LONGITUDES = [285, 300, 315, 330, 345, 0, 15, 30, 45, 60, 75, 90,
  105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270];

function norm360(value) {
  const result = value % 360;
  return result < 0 ? result + 360 : result;
}

function norm180(value) {
  return ((value % 360) + 540) % 360 - 180;
}

function julianDayFromDate(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

function dateFromJulianDay(jd) {
  return new Date((jd - 2440587.5) * 86400000);
}

// Meeus 简化太阳视黄经，精度约 0.01°，足够判断节气时辰边界。
function apparentSolarLongitude(jd) {
  const t = (jd - 2451545) / 36525;
  const l0 = norm360(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
  const m = (357.52911 + 35999.05029 * t - 0.0001537 * t * t) * Math.PI / 180;
  const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m)
    + (0.019993 - 0.000101 * t) * Math.sin(2 * m)
    + 0.000289 * Math.sin(3 * m);
  const omega = (125.04 - 1934.136 * t) * Math.PI / 180;
  return norm360(l0 + c - 0.00569 - 0.00478 * Math.sin(omega));
}

export function solarTermInstant(year, termIndex) {
  const target = TERM_LONGITUDES[termIndex];
  // 以目标节气大致所在月份作为初值，再按太阳每日约 0.9856° 迭代。
  let jd = 2451545 + (year - 2000) * 365.2422 + (termIndex * 15.2) + 15;
  for (let i = 0; i < 8; i++) {
    const diff = norm180(target - apparentSolarLongitude(jd));
    jd += diff / 0.98564736;
  }
  return dateFromJulianDay(jd);
}

export function solarTermsForYear(year) {
  return TERM_NAMES.map((name, index) => ({
    index,
    name,
    longitude: TERM_LONGITUDES[index],
    date: solarTermInstant(year, index),
    isJie: index % 2 === 0
  }));
}

function jdnFromParts(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y
    + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

// 中国 1986–1991 年夏令时：5 月至 9 月中旬，时钟拨快 1 小时。
function chinaDstMinutes(year, month, day) {
  if (year < 1986 || year > 1991) return 0;
  const ranges = {
    1986: [[5, 4], [9, 14]],
    1987: [[4, 12], [9, 13]],
    1988: [[4, 10], [9, 11]],
    1989: [[4, 16], [9, 17]],
    1990: [[4, 15], [9, 16]],
    1991: [[4, 14], [9, 15]]
  };
  const range = ranges[year];
  const stamp = Date.UTC(year, month - 1, day);
  return stamp >= Date.UTC(year, range[0][0] - 1, range[0][1])
    && stamp < Date.UTC(year, range[1][0] - 1, range[1][1]) ? 60 : 0;
}

function equationOfTime(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - start) / 86400000) + 1;
  const b = 2 * Math.PI * (dayOfYear - 81) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

function pad2Bazi(value) {
  return String(value).padStart(2, '0');
}

function formatChinaWall(date) {
  return `${date.getUTCFullYear()}-${pad2Bazi(date.getUTCMonth() + 1)}-${pad2Bazi(date.getUTCDate())} `
    + `${pad2Bazi(date.getUTCHours())}:${pad2Bazi(date.getUTCMinutes())}`;
}

function buildPillar(key, label, stemIndex, branchIndex) {
  const stem = STEMS[stemIndex];
  const branch = BRANCHES[branchIndex];
  const hidden = BRANCH_HIDDEN[branch] || [];
  return {
    key,
    label,
    stem,
    branch,
    ganzhi: stem + branch,
    stemIndex,
    branchIndex,
    stemElement: STEM_ELEMENTS[stemIndex],
    branchElement: BRANCH_ELEMENTS[branchIndex],
    hidden,
    hiddenElements: hidden.map(item => STEM_ELEMENTS[STEMS.indexOf(item)])
  };
}

function findLatestJie(year, month, day, hour, minute) {
  const dst = chinaDstMinutes(year, month, day);
  const birthUtc = Date.UTC(year, month - 1, day, hour, minute) - 8 * 3600000 - dst * 60000;
  const terms = [];
  for (let y = year - 1; y <= year + 1; y++) {
    terms.push(...solarTermsForYear(y));
  }
  terms.sort((a, b) => a.date - b.date);
  let latest = null;
  terms.forEach(term => {
    if (!term.isJie) return;
    if (term.date.getTime() <= birthUtc) latest = term;
  });
  return latest || terms[0];
}

export function trueSolarTime({ year, month, day, hour, minute, longitude }) {
  const wallUtc = Date.UTC(year, month - 1, day, hour, minute);
  const dst = chinaDstMinutes(year, month, day);
  const standardUtc = wallUtc - dst * 60000;
  const eot = equationOfTime(new Date(standardUtc));
  const longitudeMinutes = (longitude - 120) * 4;
  const trueUtc = standardUtc + (longitudeMinutes + eot) * 60000;
  return {
    date: new Date(trueUtc),
    text: formatChinaWall(new Date(trueUtc)),
    dstMinutes: dst,
    equationOfTimeMinutes: eot,
    longitudeMinutes
  };
}

export function buildBazi({ year, month, day, hour = 12, minute = 0, longitude = 120, cityName = '' }) {
  const solar = trueSolarTime({ year, month, day, hour, minute, longitude });
  const local = solar.date;
  const localYear = local.getUTCFullYear();
  const localMonth = local.getUTCMonth() + 1;
  const localDay = local.getUTCDate();
  const localHour = local.getUTCHours();
  const localMinute = local.getUTCMinutes();

  const lichun = solarTermInstant(year, 2);
  const dst = chinaDstMinutes(year, month, day);
  const birthWall = Date.UTC(year, month - 1, day, hour, minute) - 8 * 3600000 - dst * 60000;
  const solarYear = birthWall < lichun.getTime() ? year - 1 : year;
  const yearStemIndex = ((solarYear - 4) % 10 + 10) % 10;
  const yearBranchIndex = ((solarYear - 4) % 12 + 12) % 12;

  const latestJie = findLatestJie(year, month, day, hour, minute);
  const monthBranchIndex = ((latestJie.index / 2) + 1) % 12;
  const monthOrder = (monthBranchIndex - 2 + 12) % 12;
  const monthStemIndex = ((yearStemIndex % 5) * 2 + 2 + monthOrder) % 10;

  let dayYear = localYear;
  let dayMonth = localMonth;
  let dayDate = localDay;
  if (localHour >= 23) {
    const next = new Date(Date.UTC(localYear, localMonth - 1, localDay + 1));
    dayYear = next.getUTCFullYear();
    dayMonth = next.getUTCMonth() + 1;
    dayDate = next.getUTCDate();
  }
  const jdn = jdnFromParts(dayYear, dayMonth, dayDate);
  const dayIndex = ((jdn + 49) % 60 + 60) % 60;
  const dayStemIndex = dayIndex % 10;
  const dayBranchIndex = dayIndex % 12;

  const hourBranchIndex = Math.floor(((localHour + 1) % 24) / 2);
  const hourStemIndex = ((dayStemIndex % 5) * 2 + hourBranchIndex) % 10;

  const pillars = {
    year: buildPillar('year', '年柱', yearStemIndex, yearBranchIndex),
    month: buildPillar('month', '月柱', monthStemIndex, monthBranchIndex),
    day: buildPillar('day', '日柱', dayStemIndex, dayBranchIndex),
    hour: buildPillar('hour', '时柱', hourStemIndex, hourBranchIndex)
  };

  const counts = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const weighted = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const weights = { year: 1, month: 1, day: 1, hour: 1 };
  Object.keys(pillars).forEach(key => {
    const pillar = pillars[key];
    counts[pillar.stemElement] += 1;
    counts[pillar.branchElement] += 1;
    weighted[pillar.stemElement] += weights[key];
    weighted[pillar.branchElement] += key === 'month' ? 3 : weights[key];
  });

  const dayMasterElement = pillars.day.stemElement;
  const resourceElement = ELEMENTS[(ELEMENTS.indexOf(dayMasterElement) + 4) % 5];
  const support = weighted[dayMasterElement] + weighted[resourceElement];
  const total = Object.values(weighted).reduce((sum, value) => sum + value, 0);
  const drain = total - support;
  const ratio = total ? support / total : 0;
  const strengthLabel = ratio >= 0.6 ? '偏强' : ratio <= 0.4 ? '偏弱' : '中和';
  const missingElements = ELEMENTS.filter(element => counts[element] === 0);

  const today = buildTodayPillars(new Date(), longitude);

  return {
    input: { year, month, day, hour, minute, longitude, cityName },
    solar,
    pillars,
    dayMaster: {
      stem: pillars.day.stem,
      element: dayMasterElement,
      elementName: ELEMENT_META[dayMasterElement].name,
      strength: {
        label: strengthLabel,
        ratio: Math.round(ratio * 100),
        support,
        drain,
        note: '按明字与月令加权的简化参考，不作命理结论'
      }
    },
    fiveElements: ELEMENTS.map(element => ({
      element,
      name: ELEMENT_META[element].name,
      color: ELEMENT_META[element].color,
      count: counts[element],
      weighted: weighted[element]
    })),
    missingElements: missingElements.map(element => ELEMENT_META[element].name),
    monthOrder,
    monthJie: latestJie.name,
    today,
    disclaimer: BAZI_DISCLAIMER
  };
}

export function buildTodayPillars(date = new Date(), longitude = 120) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const noon = new Date(Date.UTC(year, month - 1, day, 12, 0));
  const solar = trueSolarTime({ year, month, day, hour: 12, minute: 0, longitude });
  const lichun = solarTermInstant(year, 2);
  const solarYear = (noon.getTime() - 8 * 3600000) < lichun.getTime() ? year - 1 : year;
  const yearStemIndex = ((solarYear - 4) % 10 + 10) % 10;
  const yearBranchIndex = ((solarYear - 4) % 12 + 12) % 12;
  const latestJie = findLatestJie(year, month, day, 12, 0);
  const monthBranchIndex = ((latestJie.index / 2) + 1) % 12;
  const monthOrder = (monthBranchIndex - 2 + 12) % 12;
  const monthStemIndex = ((yearStemIndex % 5) * 2 + 2 + monthOrder) % 10;
  const local = solar.date;
  const jdn = jdnFromParts(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate());
  const dayIndex = ((jdn + 49) % 60 + 60) % 60;
  return {
    year: STEMS[yearStemIndex] + BRANCHES[yearBranchIndex],
    month: STEMS[monthStemIndex] + BRANCHES[monthBranchIndex],
    day: STEMS[dayIndex % 10] + BRANCHES[dayIndex % 12],
    dateKey: `${year}-${pad2Bazi(month)}-${pad2Bazi(day)}`
  };
}