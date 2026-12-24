import { useEffect, useMemo } from "react";
import type { Celebration, CelebrationSection } from "../celebration.ts";
import { fmtDate } from "../game.ts";

const CONFETTI_COLORS = ["#fc4c02", "#fbbf24", "#fb923c", "#38bdf8", "#a78bfa", "#4ade80"];

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        duration: 2.4 + Math.random() * 1.6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotate: Math.random() * 360,
      })),
    [],
  );
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function Section({ section }: { section: CelebrationSection }) {
  const { year, completions, arrivals, badges } = section;
  return (
    <section>
      <h3>{year === undefined ? "累計" : `${year}年 年間チャレンジ`}</h3>
      <ul className="celebration-list">
        {completions.map(({ course, completedAt }) => (
          <li key={course.id} className="completion">
            <span className="item-emoji">🏁</span>
            <div>
              <strong>
                {course.emoji} {course.title} 完走！
              </strong>
              <span className="muted">
                {Math.round(course.totalKm).toLocaleString()}km を走破 ・ {fmtDate(completedAt)}
              </span>
            </div>
          </li>
        ))}
        {arrivals.map(({ course, names, reachedAt }) => (
          <li key={course.id}>
            <span className="item-emoji">{course.emoji}</span>
            <div>
              <strong>{names.join(" → ")} に到達</strong>
              <span className="muted">
                {course.title} ・ {fmtDate(reachedAt)}
              </span>
            </div>
          </li>
        ))}
        {badges.map((b) => (
          <li key={b.id}>
            <span className="item-emoji">{b.emoji}</span>
            <div>
              <strong>実績「{b.name}」を解除</strong>
              <span className="muted">{b.description}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CelebrationModal({ celebration, onClose }: { celebration: Celebration; onClose: () => void }) {
  const { levelUp, newTitle, sections } = celebration;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="celebration-overlay" onClick={onClose}>
      <Confetti />
      <div className="celebration" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <div className="celebration-hero">🎉</div>
        <h2>おめでとうございます！</h2>

        {levelUp && (
          <div className="celebration-level">
            <span className="muted">LEVEL UP</span>
            <div>
              Lv.{levelUp.from} <span className="arrow">→</span> <strong>Lv.{levelUp.to}</strong>
            </div>
            {newTitle && <div className="celebration-title">称号「{newTitle}」を獲得</div>}
          </div>
        )}

        {sections.length > 0 && (
          <div className="celebration-sections">
            {sections.map((section) => (
              <Section key={section.year ?? "total"} section={section} />
            ))}
          </div>
        )}

        <button className="primary" onClick={onClose} autoFocus>
          やったね！
        </button>
      </div>
    </div>
  );
}
