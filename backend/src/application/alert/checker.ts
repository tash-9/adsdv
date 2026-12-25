import { Anomaly } from "../../domain/models";

export class AlertRuleChecker {
  needsAlert(anomaly: Anomaly | null): boolean {
    return anomaly !== null && (anomaly.severity === "warning" || anomaly.severity === "critical");
  }
}
