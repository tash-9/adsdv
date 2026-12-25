import { RecommendationRepository, ThresholdRepository } from "../../data_access/interfaces";
import { Anomaly, Prediction, Recommendation, SensorReading } from "../../domain/models";

export class RecommendationService {
  constructor(
    private readonly recommendations: RecommendationRepository,
    private readonly thresholds: ThresholdRepository,
  ) {}

  suggest(reading: SensorReading, prediction: Prediction, anomaly: Anomaly | null): Recommendation {
    const limits = this.thresholds.get();
    let action = "maintain";
    let reason = "Temperature is within the safe band. Keep the current cooling level.";
    if (anomaly?.severity === "critical") {
      action = "increase_cooling";
      reason = "Critical temperature: raise cooling immediately.";
    } else if (prediction.predictedTempC >= limits.tempWarnC || reading.temperatureC >= limits.tempWarnC) {
      action = "increase_cooling";
      reason = "Forecast or current temperature is above the warning limit.";
    } else if (reading.workloadPct >= 80) {
      action = "watch_workload";
      reason = "High workload may raise temperature soon. Keep cooling ready.";
    }
    const recommendation: Recommendation = {
      readingId: reading.readingId,
      action,
      reason,
      createdAt: new Date(),
    };
    this.recommendations.save(recommendation);
    return recommendation;
  }

  latest(): Recommendation | null {
    return this.recommendations.latest();
  }
}
