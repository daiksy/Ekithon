// サーバとクライアントで共有する型

export interface Activity {
  id: number;
  name: string;
  sportType: string;
  /** メートル */
  distance: number;
  /** 秒 */
  movingTime: number;
  /** ローカル時刻 (ISO8601, タイムゾーン表記なし相当) */
  startDateLocal: string;
}

export interface Athlete {
  id: number;
  name: string;
  avatar?: string;
}

export interface Status {
  configured: boolean;
  connected: boolean;
  demo: boolean;
  athlete?: Athlete;
  lastSyncedAt?: string;
  activityCount: number;
}

export interface Settings {
  /** コースIDごとの挑戦開始日 (YYYY-MM-DD)。未設定なら全期間 */
  courseStartDates: Record<string, string>;
}
