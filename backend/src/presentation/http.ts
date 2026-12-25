import { Express, Response } from "express";
import { Container } from "../composition/container";
import { createToken, verifyPassword } from "../core/security";
import { SensorReading } from "../domain/models";
import { AuthedRequest, requireAdmin, requireUser } from "./auth";

function readingPayload(item: SensorReading) {
  return {
    reading_id: item.readingId,
    node_id: item.nodeId,
    temperature_c: item.temperatureC,
    humidity_pct: item.humidityPct,
    workload_pct: item.workloadPct,
    recorded_at: item.recordedAt.toISOString(),
  };
}

export function createApp(app: Express, container: Container): void {
  app.use((req, _res, next) => {
    (req as AuthedRequest).container = container;
    next();
  });

  app.post("/auth/login", (req, res) => {
    const user = container.users.find(String(req.body.username ?? ""));
    if (!user || !verifyPassword(String(req.body.password ?? ""), user.passwordHash)) {
      res.status(401).json({ detail: "invalid credentials" });
      return;
    }
    res.json({
      token: createToken(user.username, user.role, container.config.tokenSecret),
      role: user.role,
      username: user.username,
    });
  });

  app.post("/readings", requireUser, (req: AuthedRequest, res: Response) => {
    try {
      const result = container.ingest.ingest({
        readingId: String(req.body.reading_id),
        nodeId: String(req.body.node_id),
        temperatureC: Number(req.body.temperature_c),
        humidityPct: Number(req.body.humidity_pct),
        workloadPct: Number(req.body.workload_pct),
        recordedAt: req.body.recorded_at ? new Date(req.body.recorded_at) : new Date(),
      });
      res.json({
        stored: result.stored,
        duplicate: result.duplicate,
        prediction: result.prediction
          ? {
              predicted_temp_c: result.prediction.predictedTempC,
              model_name: result.prediction.modelName,
              horizon_minutes: result.prediction.horizonMinutes,
              duration_ms: result.prediction.durationMs,
            }
          : null,
        anomaly: result.anomaly
          ? { kind: result.anomaly.kind, severity: result.anomaly.severity, message: result.anomaly.message }
          : null,
        recommendation: result.recommendation
          ? { action: result.recommendation.action, reason: result.recommendation.reason }
          : null,
        alert: result.alert
          ? {
              alert_id: result.alert.alertId,
              severity: result.alert.severity,
              message: result.alert.message,
              status: result.alert.status,
            }
          : null,
      });
    } catch (error) {
      res.status(400).json({ detail: error instanceof Error ? error.message : "invalid reading" });
    }
  });

  app.get("/readings", requireUser, (req: AuthedRequest, res: Response) => {
    const limit = Number(req.query.limit ?? 50);
    const prediction = container.prediction.latest();
    const recommendation = container.recommendation.latest();
    res.json({
      count: container.monitoring.count(),
      readings: container.monitoring.recent(limit).map(readingPayload),
      latest_prediction: prediction
        ? {
            predicted_temp_c: prediction.predictedTempC,
            model_name: prediction.modelName,
            horizon_minutes: prediction.horizonMinutes,
            duration_ms: prediction.durationMs,
          }
        : null,
      latest_recommendation: recommendation
        ? { action: recommendation.action, reason: recommendation.reason }
        : null,
    });
  });

  app.get("/thresholds", requireUser, (_req: AuthedRequest, res: Response) => {
    const limits = container.thresholds.get();
    res.json({
      temp_warn_c: limits.tempWarnC,
      temp_crit_c: limits.tempCritC,
      humidity_warn_pct: limits.humidityWarnPct,
    });
  });

  app.put("/thresholds", requireUser, requireAdmin, (req: AuthedRequest, res: Response) => {
    try {
      container.commands.run(
        container.thresholdCommand({
          tempWarnC: Number(req.body.temp_warn_c),
          tempCritC: Number(req.body.temp_crit_c),
          humidityWarnPct: Number(req.body.humidity_warn_pct),
        }),
      );
      const limits = container.thresholds.get();
      res.json({
        temp_warn_c: limits.tempWarnC,
        temp_crit_c: limits.tempCritC,
        humidity_warn_pct: limits.humidityWarnPct,
      });
    } catch (error) {
      res.status(400).json({ detail: error instanceof Error ? error.message : "invalid thresholds" });
    }
  });

  app.post("/thresholds/undo", requireUser, requireAdmin, (_req: AuthedRequest, res: Response) => {
    try {
      container.commands.undoLast();
      const limits = container.thresholds.get();
      res.json({
        undone: true,
        temp_warn_c: limits.tempWarnC,
        temp_crit_c: limits.tempCritC,
        humidity_warn_pct: limits.humidityWarnPct,
      });
    } catch (error) {
      res.status(409).json({ detail: error instanceof Error ? error.message : "nothing to undo" });
    }
  });

  app.get("/alerts", requireUser, (req: AuthedRequest, res: Response) => {
    const limit = Number(req.query.limit ?? 50);
    res.json({
      alerts: container.alerts.recent(limit).map((item) => ({
        alert_id: item.alertId,
        reading_id: item.readingId,
        severity: item.severity,
        message: item.message,
        status: item.status,
        created_at: item.createdAt.toISOString(),
      })),
    });
  });

  app.post("/alerts/:alertId/acknowledge", requireUser, (req: AuthedRequest, res: Response) => {
    try {
      const alert = container.alerts.acknowledge(req.params.alertId);
      res.json({
        alert_id: alert.alertId,
        reading_id: alert.readingId,
        severity: alert.severity,
        message: alert.message,
        status: alert.status,
        created_at: alert.createdAt.toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "alert error";
      res.status(message === req.params.alertId ? 404 : 409).json({ detail: message });
    }
  });

  app.post("/alerts/:alertId/resolve", requireUser, (req: AuthedRequest, res: Response) => {
    try {
      const alert = container.alerts.resolve(req.params.alertId);
      res.json({
        alert_id: alert.alertId,
        reading_id: alert.readingId,
        severity: alert.severity,
        message: alert.message,
        status: alert.status,
        created_at: alert.createdAt.toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "alert error";
      res.status(message === req.params.alertId ? 404 : 409).json({ detail: message });
    }
  });

  app.get("/reports", requireUser, (req: AuthedRequest, res: Response) => {
    const report = container.reporting.buildReport(Number(req.query.hours ?? 1), String(req.query.fmt ?? "json"));
    const payload: Record<string, unknown> = {
      title: report.title,
      period_start: report.periodStart.toISOString(),
      period_end: report.periodEnd.toISOString(),
      charts: report.charts,
      summary: report.summary,
      format: report.fmt,
      generated_at: report.generatedAt.toISOString(),
      body: report.body,
    };
    if (report.fmt === "text") payload.text = report.body.text ?? `${report.title}\n${report.summary}`;
    res.json(payload);
  });
}
