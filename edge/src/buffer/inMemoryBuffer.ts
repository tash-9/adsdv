import { ReadingBuffer, SensorPayload } from "./readingBuffer";

export class InMemoryBuffer implements ReadingBuffer {
  private readonly rows = new Map<string, SensorPayload>();
  private readonly sent = new Set<string>();

  save(reading: SensorPayload): void {
    this.rows.set(reading.reading_id, { ...reading });
  }

  pending(limit = 100): SensorPayload[] {
    return [...this.rows.values()].filter((row) => !this.sent.has(row.reading_id)).slice(0, limit);
  }

  markSent(readingId: string): void {
    this.sent.add(readingId);
  }

  pendingCount(): number {
    return this.pending(10_000).length;
  }
}
