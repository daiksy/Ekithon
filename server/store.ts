import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Activity, Athlete, Settings } from "../shared/types.ts";

// DATA_DIR で保存先を変えられる (動作確認で本番データを汚さないため)
const DATA_DIR = path.resolve(process.env.DATA_DIR ?? path.join(import.meta.dirname, "../data"));

export interface Token {
  accessToken: string;
  refreshToken: string;
  /** UNIX 秒 */
  expiresAt: number;
}

export interface Session {
  token?: Token;
  athlete?: Athlete;
  demo?: boolean;
  /** デモデータ生成の基準日時。デモの同期で同じデータ列から続きを取り出すのに使う */
  demoAnchor?: string;
  lastSyncedAt?: string;
}

async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path.join(DATA_DIR, name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(name: string, value: unknown): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(path.join(DATA_DIR, name), JSON.stringify(value, null, 2));
}

export const store = {
  getSession: () => readJson<Session>("session.json", {}),
  saveSession: (s: Session) => writeJson("session.json", s),

  getActivities: () => readJson<Activity[]>("activities.json", []),
  saveActivities: (a: Activity[]) => writeJson("activities.json", a),

  getSettings: () => readJson<Settings>("settings.json", { courseStartDates: {} }),
  saveSettings: (s: Settings) => writeJson("settings.json", s),

  async clear(): Promise<void> {
    await rm(path.join(DATA_DIR, "session.json"), { force: true });
    await rm(path.join(DATA_DIR, "activities.json"), { force: true });
  },
};
