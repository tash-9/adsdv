import {
  Alert,
  Anomaly,
  Prediction,
  Recommendation,
  SensorReading,
  Thresholds,
  User,
} from "../domain/models";
import {
  AlertRepository,
  AnomalyRepository,
  PredictionRepository,
  ReadingRepository,
  RecommendationRepository,
  ThresholdRepository,
  UserRepository,
} from "./interfaces";

export class InMemoryReadingRepository implements ReadingRepository {
  private readonly rows = new Map<string, SensorReading>();
  private readonly order: string[] = [];

  save(reading: SensorReading): boolean {
    if (this.rows.has(reading.readingId)) return false;
    this.rows.set(reading.readingId, reading);
    this.order.push(reading.readingId);
    return true;
  }

  latest(limit = 50): SensorReading[] {
    return this.order.slice(-limit).map((id) => this.rows.get(id)!);
  }

  count(): number {
    return this.rows.size;
  }
}

export class InMemoryPredictionRepository implements PredictionRepository {
  private readonly rows: Prediction[] = [];
  save(prediction: Prediction): void {
    this.rows.push(prediction);
  }
  latest(): Prediction | null {
    return this.rows.at(-1) ?? null;
  }
}

export class InMemoryAnomalyRepository implements AnomalyRepository {
  private readonly rows: Anomaly[] = [];
  save(anomaly: Anomaly): void {
    this.rows.push(anomaly);
  }
  latest(limit = 50): Anomaly[] {
    return this.rows.slice(-limit);
  }
}

export class InMemoryRecommendationRepository implements RecommendationRepository {
  private readonly rows: Recommendation[] = [];
  save(recommendation: Recommendation): void {
    this.rows.push(recommendation);
  }
  latest(): Recommendation | null {
    return this.rows.at(-1) ?? null;
  }
}

export class InMemoryAlertRepository implements AlertRepository {
  private rows: Alert[] = [];
  save(alert: Alert): void {
    this.rows.push(alert);
  }
  latest(limit = 50): Alert[] {
    return [...this.rows.slice(-limit)].reverse();
  }
  get(alertId: string): Alert | null {
    return this.rows.find((alert) => alert.alertId === alertId) ?? null;
  }
  update(alert: Alert): void {
    const index = this.rows.findIndex((row) => row.alertId === alert.alertId);
    if (index < 0) throw new Error(alert.alertId);
    this.rows[index] = alert;
  }
}

export class InMemoryThresholdRepository implements ThresholdRepository {
  constructor(private thresholds: Thresholds = { tempWarnC: 27, tempCritC: 32, humidityWarnPct: 70 }) {}
  get(): Thresholds {
    return this.thresholds;
  }
  save(thresholds: Thresholds): void {
    this.thresholds = thresholds;
  }
}

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();
  find(username: string): User | null {
    return this.users.get(username) ?? null;
  }
  save(user: User): void {
    this.users.set(user.username, user);
  }
}
