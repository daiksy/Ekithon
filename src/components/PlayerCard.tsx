import type { Activity, Athlete } from "../../shared/types.ts";
import { fmtKm, levelOf, titleOf } from "../game.ts";

const EARTH_KM = 40075;
const MOON_KM = 384400;

interface Props {
  athlete?: Athlete;
  /** 統計の対象にするラン (累計なら全期間、年間ならその年) */
  activities: Activity[];
  /** レベルと称号はタブによらず全期間の累計で決まる */
  lifetimeKm: number;
  year?: number;
}

export function PlayerCard({ athlete, activities, lifetimeKm, year }: Props) {
  const totalKm = activities.reduce((s, a) => s + a.distance / 1000, 0);
  const totalHours = activities.reduce((s, a) => s + a.movingTime, 0) / 3600;
  const lv = levelOf(lifetimeKm);

  return (
    <section className="panel player">
      <div className="player-main">
        {athlete?.avatar ? <img className="avatar" src={athlete.avatar} alt="" /> : <div className="avatar">🏃</div>}
        <div>
          <div className="player-title">{titleOf(lifetimeKm)}</div>
          <div className="player-name">{athlete?.name ?? "ランナー"}</div>
        </div>
        <div className="level">
          <span>Lv.</span>
          {lv.level}
        </div>
      </div>
      <div className="xp">
        <div className="progress-bar">
          <div style={{ width: `${lv.ratio * 100}%` }} />
        </div>
        <span className="muted">
          次のレベルまで {fmtKm(lv.nextKm - lifetimeKm)} km
        </span>
      </div>
      <div className="player-stats">
        <div>
          <span className="stat-label">{year === undefined ? "累計距離" : `${year}年の距離`}</span>
          <span className="stat-value">
            {fmtKm(totalKm)}
            <small> km</small>
          </span>
        </div>
        <div>
          <span className="stat-label">ラン回数</span>
          <span className="stat-value">{activities.length.toLocaleString()}</span>
        </div>
        <div>
          <span className="stat-label">走行時間</span>
          <span className="stat-value">
            {Math.round(totalHours).toLocaleString()}
            <small> h</small>
          </span>
        </div>
        <div>
          <span className="stat-label">地球一周</span>
          <span className="stat-value">
            {((totalKm / EARTH_KM) * 100).toFixed(2)}
            <small> %</small>
          </span>
        </div>
        <div>
          <span className="stat-label">月まで</span>
          <span className="stat-value">
            {((totalKm / MOON_KM) * 100).toFixed(3)}
            <small> %</small>
          </span>
        </div>
      </div>
    </section>
  );
}
