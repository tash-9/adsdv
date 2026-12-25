export interface SensorPayload {
  reading_id: string;
  node_id: string;
  temperature_c: number;
  humidity_pct: number;
  workload_pct: number;
  recorded_at: string;
}

export interface ReadingBuffer {
  save(reading: SensorPayload): void;
  pending(limit?: number): SensorPayload[];
  markSent(readingId: string): void;
  pendingCount(): number;
}
