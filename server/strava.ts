import type { Activity, Athlete } from "../shared/types.ts";
import type { Token } from "./store.ts";

const API = "https://www.strava.com/api/v3";

/** 集計対象にするスポーツ種別 */
export const RUN_TYPES = new Set(["Run", "TrailRun", "VirtualRun"]);

interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  athlete?: { id: number; firstname?: string; lastname?: string; profile_medium?: string };
}

interface StravaActivity {
  id: number;
  name: string;
  type: string;
  sport_type?: string;
  distance: number;
  moving_time: number;
  start_date: string;
  start_date_local: string;
}

function credentials() {
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET が未設定です");
  return { clientId, clientSecret };
}

export function isConfigured(): boolean {
  return Boolean(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET);
}

export function authorizeUrl(redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: credentials().clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    approval_prompt: "auto",
    scope: "read,activity:read_all",
  });
  return `https://www.strava.com/oauth/authorize?${params}`;
}

async function tokenRequest(body: Record<string, string>): Promise<StravaTokenResponse> {
  const { clientId, clientSecret } = credentials();
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, ...body }),
  });
  if (!res.ok) throw new Error(`Strava token error: ${res.status} ${await res.text()}`);
  return (await res.json()) as StravaTokenResponse;
}

function toToken(r: StravaTokenResponse): Token {
  return { accessToken: r.access_token, refreshToken: r.refresh_token, expiresAt: r.expires_at };
}

export async function exchangeCode(code: string): Promise<{ token: Token; athlete?: Athlete }> {
  const r = await tokenRequest({ code, grant_type: "authorization_code" });
  const athlete = r.athlete && {
    id: r.athlete.id,
    name: [r.athlete.firstname, r.athlete.lastname].filter(Boolean).join(" "),
    avatar: r.athlete.profile_medium,
  };
  return { token: toToken(r), athlete };
}

/** 期限切れ間近ならリフレッシュしたトークンを返す */
export async function ensureFreshToken(token: Token): Promise<Token> {
  if (token.expiresAt - 60 > Date.now() / 1000) return token;
  return toToken(await tokenRequest({ refresh_token: token.refreshToken, grant_type: "refresh_token" }));
}

/** `after` (UNIX 秒) 以降のランを全ページ取得する */
export async function fetchRuns(token: Token, after?: number): Promise<Activity[]> {
  const runs: Activity[] = [];
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({ per_page: "200", page: String(page) });
    if (after) params.set("after", String(after));
    const res = await fetch(`${API}/athlete/activities?${params}`, {
      headers: { Authorization: `Bearer ${token.accessToken}` },
    });
    if (res.status === 429) throw new Error("Strava API のレート制限に達しました。15分ほど待ってから再同期してください");
    if (!res.ok) throw new Error(`Strava API error: ${res.status} ${await res.text()}`);
    const items = (await res.json()) as StravaActivity[];
    for (const a of items) {
      const sportType = a.sport_type ?? a.type;
      if (!RUN_TYPES.has(sportType)) continue;
      runs.push({
        id: a.id,
        name: a.name,
        sportType,
        distance: a.distance,
        movingTime: a.moving_time,
        startDateLocal: a.start_date_local.replace(/Z$/, ""),
      });
    }
    if (items.length < 200) return runs;
  }
}
