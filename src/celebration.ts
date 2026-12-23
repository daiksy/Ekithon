import type { Activity } from "../shared/types.ts";
import { computeBadges, levelOf, titleOf, type Badge } from "./game.ts";
import { computeProgress, type Course, type CourseProgress } from "./progress.ts";

/** 同期によって新しく達成したことのまとめ */
export interface Celebration {
  levelUp?: { from: number; to: number };
  newTitle?: string;
  /** 完走はしていないが、新しくチェックポイントを通過したコース */
  arrivals: { course: Course; names: string[]; reachedAt: string }[];
  completions: { course: Course; completedAt: string }[];
  badges: Badge[];
}

function snapshot(courses: Course[], activities: Activity[], startDates: Record<string, string>) {
  const progresses = courses.map((c) => computeProgress(c, activities, startDates[c.id]));
  const totalKm = activities.reduce((s, a) => s + a.distance / 1000, 0);
  return { progresses, badges: computeBadges(activities, progresses), totalKm };
}

/** 到達済みチェックポイントの添字 (同名の駅が複数あるコースがあるので名前ではなく添字で見る) */
const reachedIndexes = (p: CourseProgress) => new Set(p.arrivals.flatMap((a, i) => (a.reachedAt ? [i] : [])));

/** 同期前後のアクティビティを比べ、新しい達成があればまとめて返す */
export function diffCelebration(
  courses: Course[],
  before: Activity[],
  after: Activity[],
  startDates: Record<string, string>,
): Celebration | undefined {
  const prev = snapshot(courses, before, startDates);
  const next = snapshot(courses, after, startDates);

  const arrivals: Celebration["arrivals"] = [];
  const completions: Celebration["completions"] = [];
  next.progresses.forEach((p, ci) => {
    const was = prev.progresses[ci];
    if (p.completed && !was.completed) {
      completions.push({ course: p.course, completedAt: p.completedAt! });
      return;
    }
    const already = reachedIndexes(was);
    const fresh = p.arrivals.filter((a, i) => a.reachedAt && !already.has(i));
    if (fresh.length > 0) {
      arrivals.push({ course: p.course, names: fresh.map((a) => a.point.name!), reachedAt: fresh.at(-1)!.reachedAt! });
    }
  });

  const earned = new Set(prev.badges.filter((b) => b.earnedAt).map((b) => b.id));
  // コース完走バッジは completions で紹介するので除く
  const badges = next.badges.filter((b) => b.earnedAt && !earned.has(b.id) && !b.id.startsWith("course-"));

  const from = levelOf(prev.totalKm).level;
  const to = levelOf(next.totalKm).level;
  const prevTitle = titleOf(prev.totalKm);
  const nextTitle = titleOf(next.totalKm);

  const celebration: Celebration = {
    levelUp: to > from ? { from, to } : undefined,
    newTitle: nextTitle !== prevTitle ? nextTitle : undefined,
    arrivals,
    completions,
    badges,
  };
  const empty =
    !celebration.levelUp && !celebration.newTitle && !arrivals.length && !completions.length && !badges.length;
  return empty ? undefined : celebration;
}
