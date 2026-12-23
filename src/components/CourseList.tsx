import { fmtKm } from "../game.ts";
import type { CourseProgress } from "../progress.ts";

interface Props {
  progresses: CourseProgress[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function CourseList({ progresses, selectedId, onSelect }: Props) {
  return (
    <section className="course-list">
      {progresses.map((p) => (
        <button
          key={p.course.id}
          className={`course-card ${p.course.id === selectedId ? "selected" : ""} ${p.completed ? "completed" : ""}`}
          onClick={() => onSelect(p.course.id)}
        >
          <div className="course-card-head">
            <span className="course-emoji">{p.course.emoji}</span>
            <span className="difficulty">{"★".repeat(p.course.difficulty)}</span>
          </div>
          <div className="course-title">{p.course.title}</div>
          <div className="muted">{fmtKm(p.course.totalKm, 0)} km</div>
          <div className="progress-bar">
            <div style={{ width: `${p.ratio * 100}%` }} />
          </div>
          <div className="course-card-foot">
            {p.completed ? "🏁 完走!" : `${(p.ratio * 100).toFixed(1)}%  ・ 次: ${p.next?.point.name ?? ""}`}
          </div>
        </button>
      ))}
    </section>
  );
}
