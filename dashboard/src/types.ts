export interface Session {
  token: string | null;
  role: string | null;
  username: string | null;
}

export interface Reading {
  reading_id: string;
  node_id: string;
  temperature_c: number;
  humidity_pct: number;
  workload_pct: number;
  recorded_at: string;
}

export interface ReadingsResponse {
  count: number;
  readings: Reading[];
  latest_prediction: {
    predicted_temp_c: number;
    model_name: string;
    horizon_minutes: number;
    duration_ms?: number;
  } | null;
  latest_recommendation: { action: string; reason: string } | null;
}

export interface AlertItem {
  alert_id: string;
  reading_id: string;
  severity: string;
  message: string;
  status: string;
  created_at: string;
}

export interface ReportResponse {
  summary: string;
}

export interface Thresholds {
  temp_warn_c: number;
  temp_crit_c: number;
  humidity_warn_pct: number;
}
