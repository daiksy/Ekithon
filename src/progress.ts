import type { Activity } from "../shared/types.ts";
import type { CourseDef, RoutePoint } from "./courses.ts";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface ResolvedPoint extends RoutePoint {
  km: number;
}

export interface Course extends Omit<CourseDef, "points"> {
  points: ResolvedPoint[];
  totalKm: number;
}

export interface Arrival {
  point: ResolvedPoint;
  /** 到達した日 (ラン開始日時)。未到達なら undefined */
  reachedAt?: string;
}

export interface CourseProgress {
  course: Course;
  doneKm: number;
  ratio: number;
  completed: boolean;
  completedAt?: string;
  position: LatLng;
  arrivals: Arrival[];
  next?: { point: ResolvedPoint; remainingKm: number };
}

const R = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 各ポイントのスタートからの距離を確定させる */
export function resolveCourse(def: CourseDef): Course {
  const geo: number[] = [0];
  for (let i = 1; i < def.points.length; i++) geo.push(geo[i - 1] + haversineKm(def.points[i - 1], def.points[i]));

  const known = def.points.flatMap((p, i) => (p.km === undefined ? [] : [i]));
  if (known.length > 0 && (known[0] !== 0 || known.at(-1) !== def.points.length - 1)) {
    throw new Error(`${def.id}: km を指定する場合は最初と最後のポイントに必須です`);
  }

  const points = def.points.map((p, i): ResolvedPoint => {
    if (p.km !== undefined) return { ...p, km: p.km };
    if (known.length === 0) return { ...p, km: geo[i] };
    const b = known.find((k) => k > i)!;
    const a = known.findLast((k) => k < i)!;
    const t = (geo[i] - geo[a]) / (geo[b] - geo[a]);
    return { ...p, km: def.points[a].km! + t * (def.points[b].km! - def.points[a].km!) };
  });

  return { ...def, points, totalKm: points.at(-1)!.km };
}

/** コース上で距離 km の地点の座標 */
export function positionAt(course: Course, km: number): LatLng {
  const pts = course.points;
  if (km <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (km <= pts[i].km) {
      const a = pts[i - 1];
      const b = pts[i];
      const t = b.km === a.km ? 1 : (km - a.km) / (b.km - a.km);
      return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    }
  }
  return pts.at(-1)!;
}

/** 走破済み区間のポリライン */
export function pathUntil(course: Course, km: number): LatLng[] {
  const done: LatLng[] = course.points.filter((p) => p.km <= km);
  if (km < course.totalKm) done.push(positionAt(course, km));
  return done;
}

/** 日付順のランを積み上げてコースの進捗を計算する */
export function computeProgress(course: Course, activities: Activity[], startDate?: string): CourseProgress {
  const runs = activities
    .filter((a) => !startDate || a.startDateLocal.slice(0, 10) >= startDate)
    .sort((a, b) => a.startDateLocal.localeCompare(b.startDateLocal));

  const checkpoints = course.points.filter((p) => p.name);
  const arrivals: Arrival[] = checkpoints.map((point) => ({ point }));
  let cum = 0;
  let ai = 0;
  // スタート地点は挑戦開始時点で到達済み
  while (ai < arrivals.length && arrivals[ai].point.km <= 0) {
    arrivals[ai].reachedAt = runs[0]?.startDateLocal ?? startDate;
    ai++;
  }
  for (const run of runs) {
    cum += run.distance / 1000;
    while (ai < arrivals.length && arrivals[ai].point.km <= cum) {
      arrivals[ai].reachedAt = run.startDateLocal;
      ai++;
    }
    if (cum >= course.totalKm) break;
  }

  const doneKm = Math.min(cum, course.totalKm);
  const completed = cum >= course.totalKm;
  const nextArrival = arrivals.find((a) => !a.reachedAt);
  return {
    course,
    doneKm,
    ratio: doneKm / course.totalKm,
    completed,
    completedAt: completed ? arrivals.at(-1)?.reachedAt : undefined,
    position: positionAt(course, doneKm),
    arrivals,
    next: nextArrival && { point: nextArrival.point, remainingKm: nextArrival.point.km - doneKm },
  };
}
