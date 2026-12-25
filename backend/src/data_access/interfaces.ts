import {
  Alert,
  Anomaly,
  Prediction,
  Recommendation,
  SensorReading,
  Thresholds,
  User,
} from "../domain/models";

export interface ReadingRepository {
  save(reading: SensorReading): boolean;
  latest(limit?: number): SensorReading[];
  count(): number;
}

export interface PredictionRepository {
  save(prediction: Prediction): void;
  latest(): Prediction | null;
}

export interface AnomalyRepository {
  save(anomaly: Anomaly): void;
  latest(limit?: number): Anomaly[];
}

export interface RecommendationRepository {
  save(recommendation: Recommendation): void;
  latest(): Recommendation | null;
}

export interface AlertRepository {
  save(alert: Alert): void;
  latest(limit?: number): Alert[];
  get(alertId: string): Alert | null;
  update(alert: Alert): void;
}

export interface ThresholdRepository {
  get(): Thresholds;
  save(thresholds: Thresholds): void;
}

export interface UserRepository {
  find(username: string): User | null;
  save(user: User): void;
}
