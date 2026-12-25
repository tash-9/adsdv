import { AlertService } from "../alert/service";
import { MonitoringService } from "../monitoring/service";
import { PredictionModule } from "../prediction/service";
import { RecommendationService } from "../recommendation/service";
import { Report } from "../../domain/models";
import { ReportBuilder } from "./builder";
import { ReportGroup, ReportLeaf, temperatureTree } from "./composite";

interface ReportData {
  start: Date;
  end: Date;
  readings: ReturnType<MonitoringService["recent"]>;
  alerts: ReturnType<AlertService["recent"]>;
  tree: ReportGroup;
  prediction: ReturnType<PredictionModule["latest"]>;
  recommendation: ReturnType<RecommendationService["latest"]>;
}

export abstract class ReportGenerator {
  constructor(
    protected readonly monitoring: MonitoringService,
    protected readonly prediction: PredictionModule,
    protected readonly recommendation: RecommendationService,
    protected readonly alerts: AlertService,
  ) {}

  generate(hours = 1): Report {
    const data = this.load(hours);
    const summary = this.summarize(data);
    return this.render(data, summary);
  }

  protected load(hours: number): ReportData {
    const end = new Date();
    const start = new Date(end.getTime() - hours * 3600_000);
    const readings = this.monitoring.recent(200);
    const alerts = this.alerts.recent(20);
    const tree = new ReportGroup("room")
      .add(temperatureTree(readings.map((item) => item.temperatureC)))
      .add(new ReportGroup("alerts").add(new ReportLeaf("count", String(alerts.length))));
    return {
      start,
      end,
      readings,
      alerts,
      tree,
      prediction: this.prediction.latest(),
      recommendation: this.recommendation.latest(),
    };
  }

  protected summarize(data: ReportData): string {
    return `${data.readings.length} readings, ${data.tree.summarize()}, ${data.alerts.length} recent alerts.`;
  }

  protected abstract render(data: ReportData, summary: string): Report;

  protected body(data: ReportData): Record<string, unknown> {
    return {
      reading_count: data.readings.length,
      tree: data.tree.summarize(),
      tree_items: data.tree.itemCount(),
      latest_prediction: data.prediction
        ? {
            predicted_temp_c: data.prediction.predictedTempC,
            model_name: data.prediction.modelName,
            duration_ms: data.prediction.durationMs,
          }
        : null,
      latest_recommendation: data.recommendation
        ? { action: data.recommendation.action, reason: data.recommendation.reason }
        : null,
      alerts: data.alerts.map((alert) => ({
        severity: alert.severity,
        message: alert.message,
        status: alert.status,
      })),
    };
  }
}

export class JsonReportGenerator extends ReportGenerator {
  protected render(data: ReportData, summary: string): Report {
    return new ReportBuilder()
      .setPeriod(data.start, data.end)
      .addChart("temperature")
      .addChart("humidity")
      .addSummary(summary)
      .setFormat("json")
      .setBody(this.body(data))
      .build();
  }
}

export class TextReportGenerator extends ReportGenerator {
  protected render(data: ReportData, summary: string): Report {
    const body = this.body(data);
    body.text = `${summary}\n${data.tree.summarize()}`;
    return new ReportBuilder()
      .setPeriod(data.start, data.end)
      .addChart("temperature")
      .addChart("humidity")
      .addSummary(summary)
      .setFormat("text")
      .setBody(body)
      .build();
  }
}
