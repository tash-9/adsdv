import { Report } from "../../domain/models";
import { AlertService } from "../alert/service";
import { MonitoringService } from "../monitoring/service";
import { PredictionModule } from "../prediction/service";
import { RecommendationService } from "../recommendation/service";
import { JsonReportGenerator, TextReportGenerator } from "./generator";

export class ReportingService {
  private readonly json: JsonReportGenerator;
  private readonly text: TextReportGenerator;

  constructor(
    monitoring: MonitoringService,
    prediction: PredictionModule,
    recommendation: RecommendationService,
    alerts: AlertService,
  ) {
    this.json = new JsonReportGenerator(monitoring, prediction, recommendation, alerts);
    this.text = new TextReportGenerator(monitoring, prediction, recommendation, alerts);
  }

  buildReport(hours = 1, fmt = "json"): Report {
    return (fmt === "text" ? this.text : this.json).generate(hours);
  }
}
