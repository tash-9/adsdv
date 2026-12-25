import { Alert } from "../../domain/models";

export interface AlertObserver {
  onAlert(alert: Alert): void;
}

export class AlertPublisher {
  private readonly observers: AlertObserver[] = [];

  subscribe(observer: AlertObserver): void {
    this.observers.push(observer);
  }

  publish(alert: Alert): void {
    for (const observer of this.observers) {
      observer.onAlert(alert);
    }
  }
}

export class DashboardFeedObserver implements AlertObserver {
  readonly events: Alert[] = [];
  onAlert(alert: Alert): void {
    this.events.push(alert);
  }
}

export class AuditAlertObserver implements AlertObserver {
  readonly entries: string[] = [];
  onAlert(alert: Alert): void {
    this.entries.push(`${alert.alertId}:${alert.severity}:${alert.status}`);
  }
}

export class NotifyingObserver implements AlertObserver {
  readonly sent: Alert[] = [];
  onAlert(alert: Alert): void {
    this.sent.push(alert);
  }
}
