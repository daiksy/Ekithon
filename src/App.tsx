import { useCallback, useEffect, useMemo, useState } from "react";
import type { Activity, Settings, Status } from "../shared/types.ts";
import { api } from "./api.ts";
import { diffCelebration, type Celebration } from "./celebration.ts";
import { Badges } from "./components/Badges.tsx";
import { CelebrationModal } from "./components/CelebrationModal.tsx";
import { CourseDetail } from "./components/CourseDetail.tsx";
import { CourseList } from "./components/CourseList.tsx";
import { PlayerCard } from "./components/PlayerCard.tsx";
import { COURSES } from "./courses.ts";
import { computeBadges } from "./game.ts";
import { computeProgress, resolveCourse } from "./progress.ts";
import { runsInYear, yearsOf, yearStart } from "./year.ts";

const courses = COURSES.map(resolveCourse);

export function App() {
  const [status, setStatus] = useState<Status>();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [settings, setSettings] = useState<Settings>({ courseStartDates: {} });
  const [tab, setTab] = useState<"total" | "year">("total");
  const [pickedYear, setPickedYear] = useState<number>();
  const [selectedId, setSelectedId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [celebration, setCelebration] = useState<Celebration>();

  const load = useCallback(async () => {
    const [s, a, st] = await Promise.all([api.status(), api.activities(), api.settings()]);
    setStatus(s);
    setActivities(a);
    setSettings(st);
    return { activities: a, settings: st };
  }, []);

  const run = useCallback(
    async (fn: () => Promise<string | void>) => {
      setBusy(true);
      setMessage(undefined);
      try {
        const msg = await fn();
        await load();
        if (msg) setMessage(msg);
      } catch (e) {
        setMessage(`⚠️ ${(e as Error).message}`);
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const sync = useCallback(async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      const before = await api.activities();
      const { added } = await api.sync();
      const { activities: after, settings: st } = await load();
      // 初回同期はすべてが「新しい達成」になってしまうので紹介しない
      if (before.length > 0) setCelebration(diffCelebration(courses, before, after, st.courseStartDates));
      setMessage(`同期完了: ${added} 件の新しいランを取り込みました`);
    } catch (e) {
      setMessage(`⚠️ ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const error = params.get("error");
    const connected = params.has("connected");
    if (error || connected) history.replaceState(null, "", "/");
    if (error) setMessage(`⚠️ ${error}`);
    if (connected) void sync();
    else void load().catch((e: Error) => setMessage(`⚠️ ${e.message}`));
  }, [load, sync]);

  const thisYear = new Date().getFullYear();
  const years = useMemo(() => yearsOf(activities, thisYear), [activities, thisYear]);
  // 年間タブで表示中の年。累計タブなら undefined
  const year = tab === "year" ? (years.find((y) => y === pickedYear) ?? thisYear) : undefined;

  const visibleRuns = useMemo(
    () => (year === undefined ? activities : runsInYear(activities, year)),
    [activities, year],
  );
  const progresses = useMemo(
    () =>
      courses.map((c) =>
        computeProgress(c, visibleRuns, year === undefined ? settings.courseStartDates[c.id] : yearStart(year)),
      ),
    [visibleRuns, settings, year],
  );
  const badges = useMemo(() => computeBadges(visibleRuns, progresses, year), [visibleRuns, progresses, year]);
  const lifetimeKm = useMemo(() => activities.reduce((s, a) => s + a.distance / 1000, 0), [activities]);
  // 未選択なら挑戦中 (未完走) の最初のコースを表示
  const selected =
    progresses.find((p) => p.course.id === selectedId) ?? progresses.find((p) => !p.completed) ?? progresses.at(-1)!;

  const changeStartDate = (date: string | undefined) => {
    const courseStartDates = { ...settings.courseStartDates };
    if (date) courseStartDates[selected.course.id] = date;
    else delete courseStartDates[selected.course.id];
    const next = { courseStartDates };
    setSettings(next);
    void api.saveSettings(next);
  };

  if (!status) return <div className="loading">Loading...</div>;

  const hasData = status.connected || status.demo;

  return (
    <div className="app">
      <header className="topbar">
        <h1>
          Eki<span>thon</span>
        </h1>
        <div className="topbar-actions">
          {status.demo && <span className="chip">デモモード</span>}
          {status.lastSyncedAt && <span className="muted">最終同期 {new Date(status.lastSyncedAt).toLocaleString("ja-JP")}</span>}
          {(status.connected || status.demo) && (
            <button className="primary" disabled={busy} onClick={sync}>
              {busy ? "同期中..." : status.demo ? "同期 (デモ)" : "Strava と同期"}
            </button>
          )}
          {hasData && (
            <button disabled={busy} onClick={() => run(async () => void (await api.logout()))}>
              {status.demo ? "デモ終了" : "切断"}
            </button>
          )}
        </div>
      </header>

      {message && <div className="message">{message}</div>}
      {celebration && <CelebrationModal celebration={celebration} onClose={() => setCelebration(undefined)} />}

      {!hasData ? (
        <Welcome configured={status.configured} busy={busy} onDemo={() => run(async () => void (await api.demo()))} />
      ) : (
        <main className="dashboard">
          <nav className="tabs" aria-label="集計期間">
            <button aria-pressed={tab === "total"} onClick={() => setTab("total")}>
              累計
            </button>
            <button aria-pressed={tab === "year"} onClick={() => setTab("year")}>
              年間チャレンジ
            </button>
            {year !== undefined && (
              <select aria-label="年" value={year} onChange={(e) => setPickedYear(Number(e.target.value))}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}年
                  </option>
                ))}
              </select>
            )}
          </nav>
          <PlayerCard athlete={status.athlete} activities={visibleRuns} lifetimeKm={lifetimeKm} year={year} />
          <CourseList progresses={progresses} selectedId={selected.course.id} onSelect={setSelectedId} />
          <CourseDetail
            progress={selected}
            year={year}
            startDate={settings.courseStartDates[selected.course.id]}
            onStartDateChange={changeStartDate}
          />
          <Badges badges={badges} />
        </main>
      )}
    </div>
  );
}

function Welcome({ configured, busy, onDemo }: { configured: boolean; busy: boolean; onDemo: () => void }) {
  return (
    <main className="welcome panel">
      <div className="welcome-emoji">🏃‍♂️🗾🌏</div>
      <h2>あなたの走った距離で、旅をしよう。</h2>
      <p>
        Strava のランニング記録を積み上げて、山手線一周から日本縦断、ルート66、シルクロード、ユーラシア大陸横断まで、10の旅に挑戦。
        <br />
        各チェックポイントに「いつ到達したか」が記録されていきます。
      </p>
      <div className="welcome-actions">
        {configured ? (
          <a className="button strava" href="/auth/strava">
            Strava と接続する
          </a>
        ) : (
          <p className="muted">
            Strava と接続するには <code>.env</code> に <code>STRAVA_CLIENT_ID</code> と{" "}
            <code>STRAVA_CLIENT_SECRET</code> を設定してサーバを再起動してください。
          </p>
        )}
        <button disabled={busy} onClick={onDemo}>
          デモデータで試す
        </button>
      </div>
    </main>
  );
}
