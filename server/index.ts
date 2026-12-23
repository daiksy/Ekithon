import path from "node:path";
import express from "express";
import type { Activity, Settings, Status } from "../shared/types.ts";
import { generateDemoActivities } from "./demo.ts";
import { store } from "./store.ts";
import { authorizeUrl, ensureFreshToken, exchangeCode, fetchRuns, isConfigured } from "./strava.ts";

const PORT = Number(process.env.PORT ?? 8787);
const APP_URL = process.env.APP_URL ?? "http://localhost:5173";
const REDIRECT_URI = `${APP_URL}/auth/strava/callback`;

const app = express();
app.use(express.json());

app.get("/api/status", async (_req, res) => {
  const [session, activities] = await Promise.all([store.getSession(), store.getActivities()]);
  const status: Status = {
    configured: isConfigured(),
    connected: Boolean(session.token),
    demo: Boolean(session.demo),
    athlete: session.athlete,
    lastSyncedAt: session.lastSyncedAt,
    activityCount: activities.length,
  };
  res.json(status);
});

app.get("/api/activities", async (_req, res) => {
  res.json(await store.getActivities());
});

app.get("/api/settings", async (_req, res) => {
  res.json(await store.getSettings());
});

app.put("/api/settings", async (req, res) => {
  const body = req.body as Partial<Settings>;
  const settings: Settings = { courseStartDates: body.courseStartDates ?? {} };
  await store.saveSettings(settings);
  res.json(settings);
});

app.get("/auth/strava", (_req, res) => {
  if (!isConfigured()) {
    res.status(500).send(".env に STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET を設定してください");
    return;
  }
  res.redirect(authorizeUrl(REDIRECT_URI));
});

app.get("/auth/strava/callback", async (req, res) => {
  const code = typeof req.query.code === "string" ? req.query.code : undefined;
  if (!code) {
    res.redirect(`${APP_URL}/?error=${encodeURIComponent(String(req.query.error ?? "認可がキャンセルされました"))}`);
    return;
  }
  try {
    const { token, athlete } = await exchangeCode(code);
    await store.clear();
    await store.saveSession({ token, athlete });
    res.redirect(`${APP_URL}/?connected=1`);
  } catch (e) {
    res.redirect(`${APP_URL}/?error=${encodeURIComponent((e as Error).message)}`);
  }
});

const DEMO_HOLDBACK_DAYS = 14;
const DEMO_SYNC_DAYS = 7;

/** YYYY-MM-DD に日数を足す (タイムゾーンの影響を受けないよう UTC で計算) */
function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** デモの同期: 取り置いていた直近2週間分のデータから、1週間分ずつ取り込む */
async function syncDemo(anchor: string) {
  const existing = await store.getActivities();
  const latest = existing.at(-1)?.startDateLocal.slice(0, 10) ?? "";
  const until = addDays(latest, DEMO_SYNC_DAYS);
  const added = generateDemoActivities(new Date(anchor)).filter((a) => {
    const date = a.startDateLocal.slice(0, 10);
    return date > latest && date <= until;
  });
  await store.saveActivities([...existing, ...added]);
  return { added: added.length, total: existing.length + added.length };
}

app.post("/api/sync", async (_req, res) => {
  const session = await store.getSession();
  if (session.demo && session.demoAnchor) {
    const result = await syncDemo(session.demoAnchor);
    await store.saveSession({ ...session, lastSyncedAt: new Date().toISOString() });
    res.json(result);
    return;
  }
  if (!session.token) {
    res.status(401).json({ error: "Strava に未接続です" });
    return;
  }
  try {
    const token = await ensureFreshToken(session.token);
    const existing = await store.getActivities();
    // 差分同期: 最新アクティビティの1日前以降を取得し、IDで重複排除
    const latest = existing.reduce<string | undefined>(
      (max, a) => (!max || a.startDateLocal > max ? a.startDateLocal : max),
      undefined,
    );
    const after = latest ? Math.floor(new Date(latest).getTime() / 1000) - 86400 : undefined;
    const fetched = await fetchRuns(token, after);
    const byId = new Map<number, Activity>(existing.map((a) => [a.id, a]));
    for (const a of fetched) byId.set(a.id, a);
    const merged = [...byId.values()].sort((a, b) => a.startDateLocal.localeCompare(b.startDateLocal));
    await store.saveActivities(merged);
    await store.saveSession({ ...session, token, lastSyncedAt: new Date().toISOString() });
    res.json({ added: merged.length - existing.length, total: merged.length });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.post("/api/demo", async (_req, res) => {
  const anchor = new Date();
  // 直近2週間分は取り置いて、「同期」で少しずつ取り込めるようにする
  const cutoff = addDays(localDate(anchor), -DEMO_HOLDBACK_DAYS);
  const activities = generateDemoActivities(anchor).filter((a) => a.startDateLocal.slice(0, 10) <= cutoff);
  await store.saveActivities(activities);
  await store.saveSession({
    demo: true,
    demoAnchor: anchor.toISOString(),
    athlete: { id: 0, name: "デモランナー" },
    lastSyncedAt: new Date().toISOString(),
  });
  res.json({ total: activities.length });
});

app.post("/api/logout", async (_req, res) => {
  await store.clear();
  res.json({ ok: true });
});

if (process.env.NODE_ENV === "production") {
  const dist = path.resolve(import.meta.dirname, "../dist");
  app.use(express.static(dist));
  app.get("/{*splat}", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
