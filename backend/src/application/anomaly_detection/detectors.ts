import { Anomaly, Prediction, SensorReading, Thresholds } from "../../domain/models";

export interface AnomalyDetector {
  readonly name: string;
  detect(reading: SensorReading, prediction: Prediction, limits: Thresholds): Anomaly | null;
}

export class ThresholdAnomalyDetector implements AnomalyDetector {
  readonly name = "threshold";

  detect(reading: SensorReading, prediction: Prediction, limits: Thresholds): Anomaly | null {
    if (reading.temperatureC >= limits.tempCritC || prediction.predictedTempC >= limits.tempCritC) {
      return {
        readingId: reading.readingId,
        kind: "temperature_spike",
        severity: "critical",
        message: `Temperature ${reading.temperatureC.toFixed(1)}C / forecast ${prediction.predictedTempC.toFixed(1)}C is critical`,
        createdAt: new Date(),
      };
    }
    if (reading.temperatureC >= limits.tempWarnC || prediction.predictedTempC >= limits.tempWarnC) {
      return {
        readingId: reading.readingId,
        kind: "temperature_high",
        severity: "warning",
        message: `Temperature ${reading.temperatureC.toFixed(1)}C / forecast ${prediction.predictedTempC.toFixed(1)}C is high`,
        createdAt: new Date(),
      };
    }
    if (reading.humidityPct >= limits.humidityWarnPct) {
      return {
        readingId: reading.readingId,
        kind: "humidity_high",
        severity: "warning",
        message: `Humidity ${reading.humidityPct.toFixed(1)}% is high`,
        createdAt: new Date(),
      };
    }
    return null;
  }
}

export class ModelAnomalyDetector implements AnomalyDetector {
  readonly name = "model";

  detect(reading: SensorReading, prediction: Prediction, limits: Thresholds): Anomaly | null {
    const gap = Math.abs(prediction.predictedTempC - reading.temperatureC);
    if (reading.temperatureC >= limits.tempCritC) {
      return {
        readingId: reading.readingId,
        kind: "temperature_spike",
        severity: "critical",
        message: `Model check: temperature ${reading.temperatureC.toFixed(1)}C is critical`,
        createdAt: new Date(),
      };
    }
    if (gap >= 3) {
      return {
        readingId: reading.readingId,
        kind: "forecast_divergence",
        severity: "warning",
        message: `Model check: reading ${reading.temperatureC.toFixed(1)}C and forecast ${prediction.predictedTempC.toFixed(1)}C differ by ${gap.toFixed(1)}C`,
        createdAt: new Date(),
      };
    }
    return null;
  }
}

export function detectorFromConfig(name: string): AnomalyDetector {
  if (name === "model") return new ModelAnomalyDetector();
  return new ThresholdAnomalyDetector();
}
