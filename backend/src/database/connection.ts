import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS readings (
  reading_id TEXT PRIMARY KEY,
  node_id TEXT NOT NULL,
  temperature_c REAL NOT NULL,
  humidity_pct REAL NOT NULL,
  workload_pct REAL NOT NULL,
  recorded_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS predictions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reading_id TEXT NOT NULL,
  predicted_temp_c REAL NOT NULL,
  horizon_minutes INTEGER NOT NULL,
  model_name TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS anomalies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reading_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recommendations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reading_id TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS alerts (
  alert_id TEXT PRIMARY KEY,
  reading_id TEXT NOT NULL,
  severity TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'raised'
);
CREATE TABLE IF NOT EXISTS thresholds (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  temp_warn_c REAL NOT NULL,
  temp_crit_c REAL NOT NULL,
  humidity_warn_pct REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL
);
`;

export class SqliteDatabase {
  readonly conn: DatabaseSync;

  constructor(filePath: string) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    this.conn = new DatabaseSync(filePath);
    this.conn.exec(SCHEMA);
    const columns = this.conn.prepare("PRAGMA table_info(alerts)").all() as Array<{ name: string }>;
    if (!columns.some((column) => column.name === "status")) {
      this.conn.exec("ALTER TABLE alerts ADD COLUMN status TEXT NOT NULL DEFAULT 'raised'");
    }
    const predictionColumns = this.conn.prepare("PRAGMA table_info(predictions)").all() as Array<{
      name: string;
    }>;
    if (!predictionColumns.some((column) => column.name === "duration_ms")) {
      this.conn.exec("ALTER TABLE predictions ADD COLUMN duration_ms INTEGER NOT NULL DEFAULT 0");
    }
  }
}
