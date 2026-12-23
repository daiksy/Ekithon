import { fmtDate, type Badge } from "../game.ts";

export function Badges({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earnedAt).length;
  return (
    <section className="panel">
      <h2>
        🏅 実績 <small className="muted">{earned} / {badges.length}</small>
      </h2>
      <ul className="badges">
        {badges.map((b) => (
          <li key={b.id} className={b.earnedAt ? "earned" : "locked"} title={b.description}>
            <span className="badge-emoji">{b.earnedAt ? b.emoji : "🔒"}</span>
            <span className="badge-name">{b.name}</span>
            <span className="badge-date">{b.earnedAt ? fmtDate(b.earnedAt) : b.description}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
