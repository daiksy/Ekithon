import type { Activity, Settings, Status } from "../shared/types.ts";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body as T;
}

export const api = {
  status: () => request<Status>("/api/status"),
  activities: () => request<Activity[]>("/api/activities"),
  settings: () => request<Settings>("/api/settings"),
  saveSettings: (s: Settings) => request<Settings>("/api/settings", { method: "PUT", body: JSON.stringify(s) }),
  sync: () => request<{ added: number; total: number }>("/api/sync", { method: "POST" }),
  demo: () => request<{ total: number }>("/api/demo", { method: "POST" }),
  logout: () => request<{ ok: boolean }>("/api/logout", { method: "POST" }),
};
