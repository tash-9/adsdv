import { ReadingRepository } from "../../data_access/interfaces";
import { SensorReading, validateReading } from "../../domain/models";

export class MonitoringService {
  constructor(private readonly readings: ReadingRepository) {}

  ingest(reading: SensorReading): boolean {
    validateReading(reading);
    return this.readings.save(reading);
  }

  recent(limit = 50): SensorReading[] {
    return this.readings.latest(limit);
  }

  temperatures(limit = 30): number[] {
    return this.readings.latest(limit).map((item) => item.temperatureC);
  }

  count(): number {
    return this.readings.count();
  }
}
