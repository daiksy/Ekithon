import type { Activity } from "../shared/types.ts";

// 年間チャレンジ: 毎年1月1日にゼロからスタートし、その年のランだけを積み上げる

export const yearOf = (a: Activity) => Number(a.startDateLocal.slice(0, 4));

export const yearStart = (year: number) => `${year}-01-01`;

export const runsInYear = (activities: Activity[], year: number) => activities.filter((a) => yearOf(a) === year);

/** ランのある年の一覧 (新しい順)。include の年はランがなくても含める */
export function yearsOf(activities: Activity[], include?: number): number[] {
  const years = new Set(activities.map(yearOf));
  if (include !== undefined) years.add(include);
  return [...years].sort((a, b) => b - a);
}
