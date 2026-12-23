import type { Activity } from "../shared/types.ts";

/** 擬似乱数 (毎回同じデモデータになるようにシード固定) */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 約2年分の「週4〜5回走る市民ランナー」のデータを生成する */
export function generateDemoActivities(now = new Date()): Activity[] {
  const rand = mulberry32(42);
  const activities: Activity[] = [];
  const day = new Date(now);
  day.setFullYear(day.getFullYear() - 2);

  let id = 1;
  while (day <= now) {
    if (rand() < 0.62) {
      const isLongRun = day.getDay() === 0 && rand() < 0.7;
      const km = isLongRun ? 15 + rand() * 15 : 5 + rand() * 7;
      // たまにレース
      const race = rand() < 0.01 ? (rand() < 0.5 ? 21.0975 : 42.195) : null;
      const distance = Math.round((race ?? km) * 1000);
      const paceSecPerKm = 300 + rand() * 90;
      const hour = rand() < 0.15 ? 5 : rand() < 0.2 ? 21 : 7 + Math.floor(rand() * 12);
      activities.push({
        id: id++,
        name: race ? (race > 30 ? "フルマラソン" : "ハーフマラソン") : isLongRun ? "ロング走" : "ジョグ",
        sportType: "Run",
        distance,
        movingTime: Math.round((distance / 1000) * paceSecPerKm),
        startDateLocal: `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${pad(hour)}:${pad(Math.floor(rand() * 60))}:00`,
      });
    }
    day.setDate(day.getDate() + 1);
  }
  return activities;
}
