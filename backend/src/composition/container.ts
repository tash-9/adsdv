import cors from "cors";
import express, { Express } from "express";
import { creatorFromConfig } from "../../../ml/factory/predictionCreator";
import { CommandInvoker, UpdateThresholdCommand } from "../application/alert/commands";
import { AlertRuleChecker } from "../application/alert/checker";
import { AlertMessageWriter } from "../application/alert/formatter";
import {
  AlertPublisher,
  AuditAlertObserver,
  DashboardFeedObserver,
  NotifyingObserver,
} from "../application/alert/observers";
import { AlertService } from "../application/alert/service";
import { detectorFromConfig } from "../application/anomaly_detection/detectors";
import { AnomalyDetectionService } from "../application/anomaly_detection/service";
import { ReadingPipelineFacade } from "../application/ingest";
import { MonitoringService } from "../application/monitoring/service";
import { PredictionModule } from "../application/prediction/service";
import { RecommendationService } from "../application/recommendation/service";
import { ReportingService } from "../application/reporting/service";
import { AppConfig, loadConfig } from "../core/config";
import { hashPassword } from "../core/security";
import { CachingReadingRepository } from "../data_access/cachingReadingRepository";
import {
  AlertRepository,
  AnomalyRepository,
  PredictionRepository,
  ReadingRepository,
  RecommendationRepository,
  ThresholdRepository,
  UserRepository,
} from "../data_access/interfaces";
import {
  InMemoryAlertRepository,
  InMemoryAnomalyRepository,
  InMemoryPredictionRepository,
  InMemoryReadingRepository,
  InMemoryRecommendationRepository,
  InMemoryThresholdRepository,
  InMemoryUserRepository,
} from "../data_access/memory";
import { Thresholds, User } from "../domain/models";
import { createApp } from "../presentation/http";
import { MqttSubscriber } from "../presentation/mqttSubscriber";
import { VERSION } from "../version";

export interface Container {
  config: AppConfig;
  app: Express;
  users: UserRepository;
  thresholds: ThresholdRepository;
  monitoring: MonitoringService;
  prediction: PredictionModule;
  recommendation: RecommendationService;
  alerts: AlertService;
  reporting: ReportingService;
  ingest: ReadingPipelineFacade;
  commands: CommandInvoker;
  dashboardFeed: DashboardFeedObserver;
  auditLog: AuditAlertObserver;
  notifier: NotifyingObserver;
  mqtt: MqttSubscriber | null;
  thresholdCommand(next: Thresholds): UpdateThresholdCommand;
}

function seedUsers(users: UserRepository): void {
  if (!users.find("admin")) users.save({ username: "admin", passwordHash: hashPassword("admin123"), role: "admin" });
  if (!users.find("operator")) {
    users.save({ username: "operator", passwordHash: hashPassword("operator123"), role: "operator" });
  }
}

export function buildContainer(env: NodeJS.ProcessEnv = process.env): Container {
  const config = loadConfig(env);
  let readings: ReadingRepository;
  let predictions: PredictionRepository;
  let anomalies: AnomalyRepository;
  let recommendations: RecommendationRepository;
  let alertsRepo: AlertRepository;
  let thresholds: ThresholdRepository;
  let users: UserRepository;

  if (config.storage === "memory") {
    readings = new InMemoryReadingRepository();
    predictions = new InMemoryPredictionRepository();
    anomalies = new InMemoryAnomalyRepository();
    recommendations = new InMemoryRecommendationRepository();
    alertsRepo = new InMemoryAlertRepository();
    thresholds = new InMemoryThresholdRepository({
      tempWarnC: config.tempWarnC,
      tempCritC: config.tempCritC,
      humidityWarnPct: 70,
    });
    users = new InMemoryUserRepository();
  } else {
    const { SqliteDatabase } = require("../database/connection") as typeof import("../database/connection");
    const sqlite = require("../data_access/sqlite") as typeof import("../data_access/sqlite");
    const db = new SqliteDatabase(config.sqlitePath);
    readings = new sqlite.SqliteReadingRepository(db);
    predictions = new sqlite.SqlitePredictionRepository(db);
    anomalies = new sqlite.SqliteAnomalyRepository(db);
    recommendations = new sqlite.SqliteRecommendationRepository(db);
    alertsRepo = new sqlite.SqliteAlertRepository(db);
    thresholds = new sqlite.SqliteThresholdRepository(db, {
      tempWarnC: config.tempWarnC,
      tempCritC: config.tempCritC,
      humidityWarnPct: 70,
    });
    users = new sqlite.SqliteUserRepository(db);
  }

  readings = new CachingReadingRepository(readings, 3000);
  seedUsers(users);

  const monitoring = new MonitoringService(readings);
  const prediction = new PredictionModule(creatorFromConfig(config.predictionModel), predictions);
  const anomaly = new AnomalyDetectionService(anomalies, thresholds, detectorFromConfig(config.anomalyStrategy));
  const recommendation = new RecommendationService(recommendations, thresholds);
  const publisher = new AlertPublisher();
  const dashboardFeed = new DashboardFeedObserver();
  const auditLog = new AuditAlertObserver();
  const notifier = new NotifyingObserver();
  publisher.subscribe(dashboardFeed);
  publisher.subscribe(auditLog);
  publisher.subscribe(notifier);
  const alerts = new AlertService(new AlertRuleChecker(), new AlertMessageWriter(), alertsRepo, publisher);
  const reporting = new ReportingService(monitoring, prediction, recommendation, alerts);
  const ingest = new ReadingPipelineFacade(monitoring, prediction, anomaly, recommendation, alerts);
  const commands = new CommandInvoker();

  const app = express();
  app.use(cors());
  app.use(express.json());

  const container: Container = {
    config,
    app,
    users,
    thresholds,
    monitoring,
    prediction,
    recommendation,
    alerts,
    reporting,
    ingest,
    commands,
    dashboardFeed,
    auditLog,
    notifier,
    mqtt: null,
    thresholdCommand(next: Thresholds) {
      return new UpdateThresholdCommand(thresholds, next);
    },
  };

  createApp(app, container);

  if (config.mqttEnabled) {
    container.mqtt = new MqttSubscriber(ingest, config.mqttHost, config.mqttPort, config.mqttTopic);
    container.mqtt.start();
  }

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", version: VERSION });
  });

  return container;
}
