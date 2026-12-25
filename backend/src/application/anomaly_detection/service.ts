import { AnomalyRepository, ThresholdRepository } from "../../data_access/interfaces";
import { Anomaly, Prediction, SensorReading } from "../../domain/models";
import { AnomalyDetector, ThresholdAnomalyDetector } from "./detectors";

export class AnomalyDetectionService {
  constructor(
    private readonly anomalies: AnomalyRepository,
    private readonly thresholds: ThresholdRepository,
    private readonly detector: AnomalyDetector = new ThresholdAnomalyDetector(),
  ) {}

  inspect(reading: SensorReading, prediction: Prediction): Anomaly | null {
    const anomaly = this.detector.detect(reading, prediction, this.thresholds.get());
    if (anomaly) this.anomalies.save(anomaly);
    return anomaly;
  }
}
