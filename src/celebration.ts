import type { Activity } from "../shared/types.ts";
import { computeBadges, levelOf, titleOf, type Badge } from "./game.ts";
import { computeProgress, type Course, type CourseProgress } from "./progress.ts";
import { runsInYear, yearsOf, yearStart } from "./year.ts";

/** 累計または特定の年で、新しく達成したこと */
export interface CelebrationSection {
  /** 年間チャレンジの年。累計なら undefined */
  year?: number;
  /** 完走はしていないが、新しくチェックポイントを通過したコース */
  arrivals: { course: Course; names: string[]; reachedAt: string }[];
  completions: { course: Course; completedAt: string }[];
  badges: Badge[];
}

/** 同期によって新しく達成したことのまとめ */
export interface Celebration {
  levelUp?: { from: number; to: number };
  newTitle?: string;
  /** 達成があったものだけ。累計、年間 (新しい順) の順に並ぶ */
  sections: CelebrationSection[];
}

const totalKmOf = (activities: Activity[]) => activities.reduce((s, a) => s + a.distance / 1000, 0);

function snapshot(courses: Course[], activities: Activity[], startDateOf: (c: Course) => string | undefined, year?: number) {
  const progresses = courses.map((c) => computeProgress(c, activities, startDateOf(c)));
  return { progresses, badges: computeBadges(activities, progresses, year) };
}

/** 到達済みチェックポイントの添字 (同名の駅が複数あるコースがあるので名前ではなく添字で見る) */
const reachedIndexes = (p: CourseProgress) => new Set(p.arrivals.flatMap((a, i) => (a.reachedAt ? [i] : [])));

function diffSection(
  courses: Course[],
  before: Activity[],
  after: Activity[],
  startDateOf: (c: Course) => string | undefined,
  year?: number,
): CelebrationSection | undefined {
  const prev = snapshot(courses, before, startDateOf, year);
  const next = snapshot(courses, after, startDateOf, year);

  const arrivals: CelebrationSection["arrivals"] = [];
  const completions: CelebrationSection["completions"] = [];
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

  if (!arrivals.length && !completions.length && !badges.length) return undefined;
  return { year, arrivals, completions, badges };
}

/** 同期前後のアクティビティを比べ、累計と各年の新しい達成があればまとめて返す */
export function diffCelebration(
  courses: Course[],
  before: Activity[],
  after: Activity[],
  startDates: Record<string, string>,
): Celebration | undefined {
  // 年またぎの同期では複数の年に達成がありうるので、すべての年を比べる
  const sections = [
    diffSection(courses, before, after, (c) => startDates[c.id]),
    ...yearsOf(after).map((y) =>
      diffSection(courses, runsInYear(before, y), runsInYear(after, y), () => yearStart(y), y),
    ),
  ].filter((s) => s !== undefined);

  const prevKm = totalKmOf(before);
  const nextKm = totalKmOf(after);
  const from = levelOf(prevKm).level;
  const to = levelOf(nextKm).level;
  const nextTitle = titleOf(nextKm);

  const celebration: Celebration = {
    levelUp: to > from ? { from, to } : undefined,
    newTitle: nextTitle !== titleOf(prevKm) ? nextTitle : undefined,
    sections,
  };
  const empty = !celebration.levelUp && !celebration.newTitle && !sections.length;
  return empty ? undefined : celebration;
}
