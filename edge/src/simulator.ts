import { SensorPayload } from "./buffer/readingBuffer";

export class RoomSimulator {
  private counter = 0;
  private temperature = 24;

  constructor(private readonly nodeId = "edge-1") {}

  nextReading(spike = false): SensorPayload {
    this.counter += 1;
    const drift = Math.sin(this.counter / 8) * 0.4;
    const noise = Math.random() * 0.3 - 0.15;
    this.temperature = Math.max(18, Math.min(40, this.temperature + drift * 0.05 + noise));
    if (spike) this.temperature = 33.5;
    const recordedAt = new Date();
    return {
      reading_id: `${this.nodeId}-${Math.floor(recordedAt.getTime() / 1000)}-${this.counter}`,
      node_id: this.nodeId,
      temperature_c: Math.round(this.temperature * 100) / 100,
      humidity_pct: Math.round((45 + Math.random() * 6 - 3) * 100) / 100,
      workload_pct: Math.round((55 + Math.random() * 30 - 10) * 100) / 100,
      recorded_at: recordedAt.toISOString(),
    };
  }
}
