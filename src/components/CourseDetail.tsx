import { fmtDate, fmtKm } from "../game.ts";
import type { CourseProgress } from "../progress.ts";
import { CourseMap } from "./CourseMap.tsx";

interface Props {
  progress: CourseProgress;
  /** 年間チャレンジの年。開始日は1月1日固定になる */
  year?: number;
  startDate?: string;
  onStartDateChange: (date: string | undefined) => void;
}

export function CourseDetail({ progress, year, startDate, onStartDateChange }: Props) {
  const { course, doneKm, next, completed, completedAt, arrivals } = progress;
  const reachedCount = arrivals.filter((a) => a.reachedAt).length;

  return (
    <section className="panel course-detail">
      <header className="detail-header">
        <div>
          <h2>
            {course.emoji} {course.title}
          </h2>
          <p className="muted">{course.subtitle}</p>
        </div>
        {year !== undefined ? (
          <span className="start-date">{year}/01/01 スタート</span>
        ) : (
          <label className="start-date">
            挑戦開始日
            <input
              type="date"
              value={startDate ?? ""}
              onChange={(e) => onStartDateChange(e.target.value || undefined)}
            />
            {startDate && (
              <button className="link" onClick={() => onStartDateChange(undefined)}>
                全期間
              </button>
            )}
          </label>
        )}
      </header>

      <div className="detail-stats">
        <div>
          <span className="stat-label">走破距離</span>
          <span className="stat-value">
            {fmtKm(doneKm)}
            <small> / {fmtKm(course.totalKm)} km</small>
          </span>
        </div>
        <div>
          <span className="stat-label">チェックポイント</span>
          <span className="stat-value">
            {reachedCount}
            <small> / {arrivals.length}</small>
          </span>
        </div>
        <div>
          {completed ? (
            <>
              <span className="stat-label">完走日</span>
              <span className="stat-value gold">🏁 {fmtDate(completedAt)}</span>
            </>
          ) : (
            next && (
              <>
                <span className="stat-label">次の目的地</span>
                <span className="stat-value">
                  {next.point.name}
                  <small> まであと {fmtKm(next.remainingKm)} km</small>
                </span>
              </>
            )
          )}
        </div>
      </div>

      <div className="progress-bar large">
        <div style={{ width: `${progress.ratio * 100}%` }} />
      </div>

      <div className="detail-body">
        <CourseMap progress={progress} />
        <ol className="timeline">
          {arrivals.map(({ point, reachedAt }, i) => {
            const isNext = !reachedAt && (i === 0 || arrivals[i - 1].reachedAt);
            return (
              <li key={`${point.name}-${i}`} className={reachedAt ? "reached" : isNext ? "next" : ""}>
                <span className="dot" />
                <span className="cp-name">{point.name}</span>
                <span className="cp-km">{fmtKm(point.km)}km</span>
                <span className="cp-date">{reachedAt ? fmtDate(reachedAt) : isNext ? "NEXT" : ""}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
