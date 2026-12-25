import { Anomaly, SensorReading } from "../../domain/models";

export class AlertMessageWriter {
  format(reading: SensorReading, anomaly: Anomaly): string {
    return `[${anomaly.severity.toUpperCase()}] ${anomaly.message} (node ${reading.nodeId}, reading ${reading.readingId})`;
  }
}
