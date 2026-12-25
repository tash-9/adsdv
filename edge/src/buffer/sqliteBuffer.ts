import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ReadingBuffer, SensorPayload } from "./readingBuffer";

export class SqliteBuffer implements ReadingBuffer {
  private readonly conn: DatabaseSync;

  constructor(filePath: string) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    this.conn = new DatabaseSync(filePath);
    this.conn.exec(`
      CREATE TABLE IF NOT EXISTS buffered_readings (
        reading_id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        sent INTEGER NOT NULL DEFAULT 0
      )
    `);
  }

  save(reading: SensorPayload): void {
    this.conn
      .prepare("INSERT OR REPLACE INTO buffered_readings (reading_id, payload, sent) VALUES (?, ?, 0)")
      .run(reading.reading_id, JSON.stringify(reading));
  }

  pending(limit = 100): SensorPayload[] {
    const rows = this.conn
      .prepare("SELECT payload FROM buffered_readings WHERE sent = 0 ORDER BY reading_id LIMIT ?")
      .all(limit) as Array<{ payload: string }>;
    return rows.map((row) => JSON.parse(row.payload) as SensorPayload);
  }

  markSent(readingId: string): void {
    this.conn.prepare("UPDATE buffered_readings SET sent = 1 WHERE reading_id = ?").run(readingId);
  }

  pendingCount(): number {
    const row = this.conn.prepare("SELECT COUNT(*) AS n FROM buffered_readings WHERE sent = 0").get() as {
      n: number;
    };
    return Number(row.n);
  }
}
