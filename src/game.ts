import type { Activity } from "../shared/types.ts";
import type { CourseProgress } from "./progress.ts";

// ---- レベルと称号 ----

/** 累計 km からレベルを求める。レベル n に必要な累計距離は 5·(n-1)² km */
export function levelOf(totalKm: number) {
  const level = Math.floor(Math.sqrt(totalKm / 5)) + 1;
  const floorKm = 5 * (level - 1) ** 2;
  const nextKm = 5 * level ** 2;
  return { level, floorKm, nextKm, ratio: (totalKm - floorKm) / (nextKm - floorKm) };
}

const TITLES: [number, string][] = [
  [0, "駆け出しランナー"],
  [50, "ジョガー"],
  [200, "市民ランナー"],
  [500, "健脚"],
  [1000, "飛脚"],
  [3000, "韋駄天"],
  [10000, "伊能忠敬級"],
  [40075, "地球を一周した者"],
];

export function titleOf(totalKm: number): string {
  return TITLES.findLast(([km]) => totalKm >= km)![1];
}

// ---- バッジ ----

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  description: string;
  earnedAt?: string;
}

const km = (a: Activity) => a.distance / 1000;
const dateOf = (a: Activity) => a.startDateLocal.slice(0, 10);

/** 条件を初めて満たしたランの日時を返すヘルパ */
function firstWhere(runs: Activity[], pred: (a: Activity) => boolean) {
  return runs.find(pred)?.startDateLocal;
}

function cumulativeReached(runs: Activity[], target: number) {
  let cum = 0;
  for (const r of runs) {
    cum += km(r);
    if (cum >= target) return r.startDateLocal;
  }
  return undefined;
}

function monthlyReached(runs: Activity[], target: number) {
  const byMonth = new Map<string, number>();
  for (const r of runs) {
    const m = r.startDateLocal.slice(0, 7);
    const total = (byMonth.get(m) ?? 0) + km(r);
    byMonth.set(m, total);
    if (total >= target) return r.startDateLocal;
  }
  return undefined;
}

function streakReached(runs: Activity[], days: number) {
  let streak = 0;
  let prev: Date | undefined;
  for (const r of runs) {
    const d = new Date(`${dateOf(r)}T00:00:00`);
    if (prev && d.getTime() === prev.getTime()) continue;
    streak = prev && d.getTime() - prev.getTime() === 86400000 ? streak + 1 : 1;
    prev = d;
    if (streak >= days) return r.startDateLocal;
  }
  return undefined;
}

const hourOf = (a: Activity) => Number(a.startDateLocal.slice(11, 13));

const TOTAL_TARGETS = [100, 500, 1000, 3000, 5000, 10000];
const YEAR_TARGETS = [100, 500, 1000, 1500, 2000, 3000];

/** year を渡すと年間チャレンジ用の文言・目標になる (activities はその年のものに絞って渡す) */
export function computeBadges(activities: Activity[], courses: CourseProgress[], year?: number): Badge[] {
  const span = year === undefined ? "累計" : "年間";
  const runs = [...activities].sort((a, b) => a.startDateLocal.localeCompare(b.startDateLocal));
  const badges: Badge[] = [
    { id: "first", emoji: "👟", name: "はじめの一歩", description: year === undefined ? "初めてのラン" : `${year}年最初のラン`, earnedAt: runs[0]?.startDateLocal },
    { id: "10k", emoji: "🔟", name: "10K", description: "1回で10km以上走る", earnedAt: firstWhere(runs, (a) => km(a) >= 10) },
    { id: "half", emoji: "🥈", name: "ハーフ", description: "1回でハーフマラソン距離を走る", earnedAt: firstWhere(runs, (a) => km(a) >= 21.0975) },
    { id: "full", emoji: "🥇", name: "フル", description: "1回でフルマラソン距離を走る", earnedAt: firstWhere(runs, (a) => km(a) >= 42.195) },
    { id: "early", emoji: "🌅", name: "朝ラン", description: "6時前にスタート", earnedAt: firstWhere(runs, (a) => hourOf(a) < 6) },
    { id: "night", emoji: "🌙", name: "夜ラン", description: "21時以降にスタート", earnedAt: firstWhere(runs, (a) => hourOf(a) >= 21) },
    { id: "streak7", emoji: "🔥", name: "7日連続", description: "7日連続で走る", earnedAt: streakReached(runs, 7) },
    { id: "streak30", emoji: "☄️", name: "30日連続", description: "30日連続で走る", earnedAt: streakReached(runs, 30) },
    { id: "month100", emoji: "📅", name: "月間100km", description: "1ヶ月で100km走る", earnedAt: monthlyReached(runs, 100) },
    { id: "month200", emoji: "🗓️", name: "月間200km", description: "1ヶ月で200km走る", earnedAt: monthlyReached(runs, 200) },
    ...(year === undefined ? TOTAL_TARGETS : YEAR_TARGETS).map((t) => ({
      id: `total${t}`,
      emoji: t >= 5000 ? "💎" : t >= 1000 ? "🏆" : "🎖️",
      name: `${span}${t.toLocaleString()}km`,
      description: `${span}で${t.toLocaleString()}km走る`,
      earnedAt: cumulativeReached(runs, t),
    })),
    ...courses.map((p) => ({
      id: `course-${p.course.id}`,
      emoji: p.course.emoji,
      name: `${p.course.title} 完走`,
      description: `${p.course.title} (${Math.round(p.course.totalKm).toLocaleString()}km) を走破`,
      earnedAt: p.completedAt,
    })),
  ];
  return badges;
}

// ---- 表示用ユーティリティ ----

export const fmtKm = (v: number, digits = 1) =>
  v.toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtDate = (iso?: string) => (iso ? iso.slice(0, 10).replaceAll("-", "/") : "");
