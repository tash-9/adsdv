import crypto from "node:crypto";
import { AlertRepository } from "../../data_access/interfaces";
import { Alert, Anomaly, SensorReading } from "../../domain/models";
import { AlertRuleChecker } from "./checker";
import { AlertMessageWriter } from "./formatter";
import { AlertPublisher } from "./observers";
import { stateFor } from "./states";

export class AlertService {
  constructor(
    private readonly checker: AlertRuleChecker,
    private readonly formatter: AlertMessageWriter,
    private readonly repository: AlertRepository,
    private readonly publisher: AlertPublisher,
  ) {}

  handle(reading: SensorReading, anomaly: Anomaly | null): Alert | null {
    if (!this.checker.needsAlert(anomaly) || anomaly === null) return null;
    const alert: Alert = {
      alertId: crypto.randomUUID(),
      readingId: reading.readingId,
      severity: anomaly.severity,
      message: this.formatter.format(reading, anomaly),
      createdAt: new Date(),
      status: "raised",
    };
    this.repository.save(alert);
    this.publisher.publish(alert);
    return alert;
  }

  recent(limit = 50): Alert[] {
    return this.repository.latest(limit);
  }

  get(alertId: string): Alert | null {
    return this.repository.get(alertId);
  }

  acknowledge(alertId: string): Alert {
    return this.transition(alertId, "acknowledge");
  }

  resolve(alertId: string): Alert {
    return this.transition(alertId, "resolve");
  }

  private transition(alertId: string, action: "acknowledge" | "resolve"): Alert {
    const alert = this.repository.get(alertId);
    if (!alert) throw new Error(alertId);
    const state = stateFor(alert.status);
    const next = action === "acknowledge" ? state.acknowledge() : state.resolve();
    const updated = { ...alert, status: next.name };
    this.repository.update(updated);
    return updated;
  }
}
