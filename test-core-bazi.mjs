import { buildBazi, buildTodayPillars, solarTermInstant, trueSolarTime, BAZI_DISCLAIMER } from './core-bazi.js';

let passed = 0;
let failed = 0;

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passed++;
    console.log('  ok  ' + name);
  } else {
    failed++;
    console.error('  FAIL ' + name + '\n    expected: ' + JSON.stringify(expected) + '\n    actual:   ' + JSON.stringify(actual));
  }
}

function pillars(result) {
  return [result.pillars.year.ganzhi, result.pillars.month.ganzhi, result.pillars.day.ganzhi, result.pillars.hour.ganzhi];
}

console.log('core-bazi');

const known = buildBazi({ year: 2024, month: 2, day: 10, hour: 12, minute: 0, longitude: 116.4074, cityName: '北京' });
check('2024-02-10 12:00 北京四柱', pillars(known), ['甲辰', '丙寅', '甲辰', '庚午']);
check('真太阳时落在午时前', known.solar.text, '2024-02-10 11:31');
check('五行明字合计为 8', known.fiveElements.reduce((sum, item) => sum + item.count, 0), 8);
check('日主为甲木', [known.dayMaster.stem, known.dayMaster.elementName], ['甲', '木']);
check('免责声明存在', known.disclaimer, BAZI_DISCLAIMER);

const beforeLichun = buildBazi({ year: 2024, month: 2, day: 4, hour: 16, minute: 0, longitude: 116.4074, cityName: '北京' });
check('2024 立春前仍属癸卯年', [beforeLichun.pillars.year.ganzhi, beforeLichun.pillars.month.ganzhi], ['癸卯', '乙丑']);

const afterLichun = buildBazi({ year: 2024, month: 2, day: 4, hour: 17, minute: 0, longitude: 116.4074, cityName: '北京' });
check('2024 立春后换甲辰年丙寅月', [afterLichun.pillars.year.ganzhi, afterLichun.pillars.month.ganzhi], ['甲辰', '丙寅']);

const lateNight = buildBazi({ year: 2024, month: 2, day: 10, hour: 23, minute: 30, longitude: 116.4074, cityName: '北京' });
check('23:30 子初换日', [lateNight.pillars.day.ganzhi, lateNight.pillars.hour.ganzhi], ['乙巳', '丙子']);

const dst = buildBazi({ year: 1986, month: 7, day: 1, hour: 12, minute: 0, longitude: 116.4074, cityName: '北京' });
check('1986 夏令时扣除 60 分钟', dst.solar.dstMinutes, 60);

const beijing = trueSolarTime({ year: 2024, month: 2, day: 10, hour: 12, minute: 0, longitude: 116.4074 });
const urumqi = trueSolarTime({ year: 2024, month: 2, day: 10, hour: 12, minute: 0, longitude: 87.6168 });
check('乌鲁木齐真太阳时明显早于北京', urumqi.date.getTime() < beijing.date.getTime() - 90 * 60000, true);

const today = buildTodayPillars(new Date(2026, 11, 6, 12, 0), 120);
check('今日干支固定', today, { year: '丙午', month: '己亥', day: '甲寅', dateKey: '2026-12-06' });

check('2024 立春在 2 月 4 日', solarTermInstant(2024, 2).toISOString().slice(0, 10), '2024-02-04');
check('2026 大雪在 12 月 7 日', solarTermInstant(2026, 22).toISOString().slice(0, 10), '2026-12-07');

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;