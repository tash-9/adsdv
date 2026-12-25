import { Alert, Anomaly, Prediction, Recommendation, SensorReading } from "../domain/models";
import { AlertService } from "./alert/service";
import { AnomalyDetectionService } from "./anomaly_detection/service";
import { MonitoringService } from "./monitoring/service";
import { PredictionModule } from "./prediction/service";
import { RecommendationService } from "./recommendation/service";

export interface IngestResult {
  stored: boolean;
  duplicate: boolean;
  prediction: Prediction | null;
  anomaly: Anomaly | null;
  recommendation: Recommendation | null;
  alert: Alert | null;
}

export class ReadingPipelineFacade {
  constructor(
    private readonly monitoring: MonitoringService,
    private readonly prediction: PredictionModule,
    private readonly anomaly: AnomalyDetectionService,
    private readonly recommendation: RecommendationService,
    private readonly alerts: AlertService,
  ) {}

  ingest(reading: SensorReading): IngestResult {
    const stored = this.monitoring.ingest(reading);
    if (!stored) {
      return {
        stored: false,
        duplicate: true,
        prediction: null,
        anomaly: null,
        recommendation: null,
        alert: null,
      };
    }
    const history = this.monitoring.temperatures();
    const prediction = this.prediction.forecast(reading, history);
    const anomaly = this.anomaly.inspect(reading, prediction);
    const recommendation = this.recommendation.suggest(reading, prediction, anomaly);
    const alert = this.alerts.handle(reading, anomaly);
    return { stored: true, duplicate: false, prediction, anomaly, recommendation, alert };
  }
}
