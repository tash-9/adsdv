import {
  Alert,
  Anomaly,
  Prediction,
  Recommendation,
  SensorReading,
  Thresholds,
  User,
} from "../domain/models";
import { SqliteDatabase } from "../database/connection";
import {
  AlertRepository,
  AnomalyRepository,
  PredictionRepository,
  ReadingRepository,
  RecommendationRepository,
  ThresholdRepository,
  UserRepository,
} from "./interfaces";

function parseDate(value: string): Date {
  return new Date(value);
}

export class SqliteReadingRepository implements ReadingRepository {
  constructor(private readonly db: SqliteDatabase) {}

  save(reading: SensorReading): boolean {
    const result = this.db.conn
      .prepare(
        `INSERT OR IGNORE INTO readings
         (reading_id, node_id, temperature_c, humidity_pct, workload_pct, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        reading.readingId,
        reading.nodeId,
        reading.temperatureC,
        reading.humidityPct,
        reading.workloadPct,
        reading.recordedAt.toISOString(),
      );
    return Number(result.changes) === 1;
  }

  latest(limit = 50): SensorReading[] {
    const rows = this.db.conn
      .prepare("SELECT * FROM readings ORDER BY recorded_at DESC LIMIT ?")
      .all(limit) as Array<Record<string, string | number>>;
    return rows
      .map((row) => ({
        readingId: String(row.reading_id),
        nodeId: String(row.node_id),
        temperatureC: Number(row.temperature_c),
        humidityPct: Number(row.humidity_pct),
        workloadPct: Number(row.workload_pct),
        recordedAt: parseDate(String(row.recorded_at)),
      }))
      .reverse();
  }

  count(): number {
    const row = this.db.conn.prepare("SELECT COUNT(*) AS n FROM readings").get() as { n: number };
    return Number(row.n);
  }
}

export class SqlitePredictionRepository implements PredictionRepository {
  constructor(private readonly db: SqliteDatabase) {}

  save(prediction: Prediction): void {
    this.db.conn
      .prepare(
        `INSERT INTO predictions
         (reading_id, predicted_temp_c, horizon_minutes, model_name, duration_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        prediction.readingId,
        prediction.predictedTempC,
        prediction.horizonMinutes,
        prediction.modelName,
        prediction.durationMs,
        prediction.createdAt.toISOString(),
      );
  }

  latest(): Prediction | null {
    const row = this.db.conn.prepare("SELECT * FROM predictions ORDER BY id DESC LIMIT 1").get() as
      | Record<string, string | number>
      | undefined;
    if (!row) return null;
    return {
      readingId: String(row.reading_id),
      predictedTempC: Number(row.predicted_temp_c),
      horizonMinutes: Number(row.horizon_minutes),
      modelName: String(row.model_name),
      durationMs: Number(row.duration_ms ?? 0),
      createdAt: parseDate(String(row.created_at)),
    };
  }
}

export class SqliteAnomalyRepository implements AnomalyRepository {
  constructor(private readonly db: SqliteDatabase) {}

  save(anomaly: Anomaly): void {
    this.db.conn
      .prepare(
        `INSERT INTO anomalies (reading_id, kind, severity, message, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        anomaly.readingId,
        anomaly.kind,
        anomaly.severity,
        anomaly.message,
        anomaly.createdAt.toISOString(),
      );
  }

  latest(limit = 50): Anomaly[] {
    const rows = this.db.conn
      .prepare("SELECT * FROM anomalies ORDER BY id DESC LIMIT ?")
      .all(limit) as Array<Record<string, string>>;
    return rows.map((row) => ({
      readingId: row.reading_id,
      kind: row.kind,
      severity: row.severity,
      message: row.message,
      createdAt: parseDate(row.created_at),
    }));
  }
}

export class SqliteRecommendationRepository implements RecommendationRepository {
  constructor(private readonly db: SqliteDatabase) {}

  save(recommendation: Recommendation): void {
    this.db.conn
      .prepare(
        `INSERT INTO recommendations (reading_id, action, reason, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(
        recommendation.readingId,
        recommendation.action,
        recommendation.reason,
        recommendation.createdAt.toISOString(),
      );
  }

  latest(): Recommendation | null {
    const row = this.db.conn
      .prepare("SELECT * FROM recommendations ORDER BY id DESC LIMIT 1")
      .get() as Record<string, string> | undefined;
    if (!row) return null;
    return {
      readingId: row.reading_id,
      action: row.action,
      reason: row.reason,
      createdAt: parseDate(row.created_at),
    };
  }
}

export class SqliteAlertRepository implements AlertRepository {
  constructor(private readonly db: SqliteDatabase) {}

  save(alert: Alert): void {
    this.db.conn
      .prepare(
        `INSERT INTO alerts (alert_id, reading_id, severity, message, created_at, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        alert.alertId,
        alert.readingId,
        alert.severity,
        alert.message,
        alert.createdAt.toISOString(),
        alert.status,
      );
  }

  latest(limit = 50): Alert[] {
    const rows = this.db.conn
      .prepare("SELECT * FROM alerts ORDER BY created_at DESC LIMIT ?")
      .all(limit) as Array<Record<string, string>>;
    return rows.map((row) => this.toAlert(row));
  }

  get(alertId: string): Alert | null {
    const row = this.db.conn.prepare("SELECT * FROM alerts WHERE alert_id = ?").get(alertId) as
      | Record<string, string>
      | undefined;
    return row ? this.toAlert(row) : null;
  }

  update(alert: Alert): void {
    this.db.conn.prepare("UPDATE alerts SET status = ? WHERE alert_id = ?").run(alert.status, alert.alertId);
  }

  private toAlert(row: Record<string, string>): Alert {
    return {
      alertId: row.alert_id,
      readingId: row.reading_id,
      severity: row.severity,
      message: row.message,
      createdAt: parseDate(row.created_at),
      status: row.status ?? "raised",
    };
  }
}

export class SqliteThresholdRepository implements ThresholdRepository {
  constructor(
    private readonly db: SqliteDatabase,
    defaults: Thresholds,
  ) {
    const existing = this.db.conn.prepare("SELECT id FROM thresholds WHERE id = 1").get();
    if (!existing) this.save(defaults);
  }

  get(): Thresholds {
    const row = this.db.conn.prepare("SELECT * FROM thresholds WHERE id = 1").get() as Record<
      string,
      number
    >;
    return {
      tempWarnC: Number(row.temp_warn_c),
      tempCritC: Number(row.temp_crit_c),
      humidityWarnPct: Number(row.humidity_warn_pct),
    };
  }

  save(thresholds: Thresholds): void {
    this.db.conn
      .prepare(
        `INSERT INTO thresholds (id, temp_warn_c, temp_crit_c, humidity_warn_pct)
         VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           temp_warn_c = excluded.temp_warn_c,
           temp_crit_c = excluded.temp_crit_c,
           humidity_warn_pct = excluded.humidity_warn_pct`,
      )
      .run(thresholds.tempWarnC, thresholds.tempCritC, thresholds.humidityWarnPct);
  }
}

export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: SqliteDatabase) {}

  find(username: string): User | null {
    const row = this.db.conn.prepare("SELECT * FROM users WHERE username = ?").get(username) as
      | Record<string, string>
      | undefined;
    if (!row) return null;
    return { username: row.username, passwordHash: row.password_hash, role: row.role };
  }

  save(user: User): void {
    this.db.conn
      .prepare(
        `INSERT INTO users (username, password_hash, role)
         VALUES (?, ?, ?)
         ON CONFLICT(username) DO UPDATE SET
           password_hash = excluded.password_hash,
           role = excluded.role`,
      )
      .run(user.username, user.passwordHash, user.role);
  }
}
