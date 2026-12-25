export interface SensorReading {
  readingId: string;
  nodeId: string;
  temperatureC: number;
  humidityPct: number;
  workloadPct: number;
  recordedAt: Date;
}

export function validateReading(reading: SensorReading): void {
  if (!reading.readingId || !reading.nodeId) {
    throw new Error("reading_id and node_id are required");
  }
  if (reading.temperatureC < -20 || reading.temperatureC > 80) {
    throw new Error("temperature_c is out of range");
  }
  if (reading.humidityPct < 0 || reading.humidityPct > 100) {
    throw new Error("humidity_pct is out of range");
  }
  if (reading.workloadPct < 0 || reading.workloadPct > 100) {
    throw new Error("workload_pct is out of range");
  }
}

export interface Prediction {
  readingId: string;
  predictedTempC: number;
  horizonMinutes: number;
  modelName: string;
  durationMs: number;
  createdAt: Date;
}

export interface Anomaly {
  readingId: string;
  kind: string;
  severity: string;
  message: string;
  createdAt: Date;
}

export interface Recommendation {
  readingId: string;
  action: string;
  reason: string;
  createdAt: Date;
}

export interface Alert {
  alertId: string;
  readingId: string;
  severity: string;
  message: string;
  createdAt: Date;
  status: string;
}

export interface Thresholds {
  tempWarnC: number;
  tempCritC: number;
  humidityWarnPct: number;
}

export interface User {
  username: string;
  passwordHash: string;
  role: string;
}

export interface Report {
  title: string;
  periodStart: Date;
  periodEnd: Date;
  charts: string[];
  summary: string;
  fmt: string;
  generatedAt: Date;
  body: Record<string, unknown>;
}
