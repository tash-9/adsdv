import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { CommandInvoker, UpdateThresholdCommand } from "../src/application/alert/commands";
import { AlertPublisher, AuditAlertObserver, DashboardFeedObserver } from "../src/application/alert/observers";
import { stateFor } from "../src/application/alert/states";
import { detectorFromConfig, ModelAnomalyDetector, ThresholdAnomalyDetector } from "../src/application/anomaly_detection/detectors";
import { ReportGroup, ReportLeaf, temperatureTree } from "../src/application/reporting/composite";
import { CachingReadingRepository } from "../src/data_access/cachingReadingRepository";
import { InMemoryReadingRepository, InMemoryThresholdRepository } from "../src/data_access/memory";
import { creatorFromConfig, LinearRegressionPredictionService, RandomForestPredictionService } from "../../ml/factory/predictionCreator";
import { LinearRegressionPredictor } from "../../ml/models/linearRegressionPredictor";
import { TimedPredictionModel } from "../../ml/models/timedPredictionModel";
import { authHeaders, sampleReading, startTestServer } from "./helpers";

test("factory method and timed model stay within the 1 second budget", () => {
  assert.ok(creatorFromConfig("linear") instanceof LinearRegressionPredictionService);
  assert.ok(creatorFromConfig("forest") instanceof RandomForestPredictionService);
  const timed = new TimedPredictionModel(new LinearRegressionPredictor());
  const forecast = timed.predictNext15Min([24.2, 33.4]);
  assert.ok(forecast >= 29.4 && forecast <= 37.4);
  assert.equal(timed.withinBudget, true);
});

test("caching proxy uses ttl and avoids a second repository read", async () => {
  const inner = new InMemoryReadingRepository();
  inner.save({
    readingId: "r1",
    nodeId: "edge-1",
    temperatureC: 24,
    humidityPct: 45,
    workloadPct: 50,
    recordedAt: new Date(),
  });
  const proxy = new CachingReadingRepository(inner, 50);
  proxy.latest(10);
  proxy.latest(10);
  assert.equal(proxy.misses, 1);
  await new Promise((resolve) => setTimeout(resolve, 60));
  proxy.latest(10);
  assert.equal(proxy.misses, 2);
});

test("report composite computes nested temperature min max and average", () => {
  const tree = new ReportGroup("room")
    .add(temperatureTree([20, 24, 28]))
    .add(new ReportGroup("alerts").add(new ReportLeaf("count", "1")));
  assert.equal(tree.itemCount(), 4);
  assert.match(tree.summarize(), /min_c: 20.00/);
  assert.match(tree.summarize(), /max_c: 28.00/);
  assert.match(tree.summarize(), /avg_c: 24.00/);
});

test("threshold and model strategies are interchangeable", () => {
  const limits = { tempWarnC: 27, tempCritC: 32, humidityWarnPct: 70 };
  const reading = {
    readingId: "hot",
    nodeId: "edge-1",
    temperatureC: 33.4,
    humidityPct: 45,
    workloadPct: 50,
    recordedAt: new Date(),
  };
  const prediction = {
    readingId: "hot",
    predictedTempC: 37,
    horizonMinutes: 15,
    modelName: "linear",
    durationMs: 1,
    createdAt: new Date(),
  };
  assert.equal(new ThresholdAnomalyDetector().detect(reading, prediction, limits)?.severity, "critical");
  assert.equal(new ModelAnomalyDetector().detect(reading, prediction, limits)?.severity, "critical");
  assert.ok(detectorFromConfig("model") instanceof ModelAnomalyDetector);
});

test("alert observers receive saved alerts and state rejects illegal moves", async () => {
  const publisher = new AlertPublisher();
  const feed = new DashboardFeedObserver();
  const audit = new AuditAlertObserver();
  publisher.subscribe(feed);
  publisher.subscribe(audit);
  const { container, server, baseUrl, token } = await startTestServer();
  try {
    await fetch(`${baseUrl}/readings`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(sampleReading("obs-1", 33.5)),
    });
    assert.equal(container.dashboardFeed.events.length, 1);
    assert.equal(container.auditLog.entries.length, 1);
    const alertId = container.alerts.recent()[0].alertId;
    const acknowledged = await fetch(`${baseUrl}/alerts/${alertId}/acknowledge`, {
      method: "POST",
      headers: authHeaders(token),
    });
    assert.equal(((await acknowledged.json()) as { status: string }).status, "acknowledged");
    assert.throws(() => stateFor("raised").resolve());
    assert.throws(() => stateFor("resolved").acknowledge());
  } finally {
    server.close();
  }
});

test("threshold command can be undone", async () => {
  const repo = new InMemoryThresholdRepository({ tempWarnC: 27, tempCritC: 32, humidityWarnPct: 70 });
  const invoker = new CommandInvoker();
  invoker.run(new UpdateThresholdCommand(repo, { tempWarnC: 25, tempCritC: 30, humidityWarnPct: 60 }));
  assert.equal(repo.get().tempWarnC, 25);
  invoker.undoLast();
  assert.equal(repo.get().tempWarnC, 27);

  const { server, baseUrl, token } = await startTestServer();
  try {
    await fetch(`${baseUrl}/thresholds`, {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify({ temp_warn_c: 25, temp_crit_c: 30, humidity_warn_pct: 60 }),
    });
    const undone = await fetch(`${baseUrl}/thresholds/undo`, { method: "POST", headers: authHeaders(token) });
    assert.equal(undone.status, 200);
    assert.equal(((await undone.json()) as { temp_warn_c: number }).temp_warn_c, 27);
  } finally {
    server.close();
  }
});

test("json and text reports share generation order and include the tree", async () => {
  const { server, baseUrl, token } = await startTestServer();
  try {
    await fetch(`${baseUrl}/readings`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(sampleReading("rep-1", 24.2)),
    });
    const jsonReport = (await (await fetch(`${baseUrl}/reports`, { headers: authHeaders(token) })).json()) as {
      format: string;
      body: { tree_items: number };
    };
    const textReport = (await (
      await fetch(`${baseUrl}/reports?fmt=text`, { headers: authHeaders(token) })
    ).json()) as { format: string; text: string };
    assert.equal(jsonReport.format, "json");
    assert.ok(jsonReport.body.tree_items >= 1);
    assert.equal(textReport.format, "text");
    assert.match(textReport.text, /temperature/);
  } finally {
    server.close();
  }
});

test("routes and mqtt subscriber enter through the reading pipeline facade", () => {
  const http = fs.readFileSync(path.resolve(__dirname, "../../../src/presentation/http.ts"), "utf8");
  const mqtt = fs.readFileSync(path.resolve(__dirname, "../../../src/presentation/mqttSubscriber.ts"), "utf8");
  assert.match(http, /container\.ingest\.ingest/);
  assert.match(mqtt, /this\.ingest\.ingest/);
  assert.doesNotMatch(http, /prediction\.forecast/);
  assert.doesNotMatch(mqtt, /prediction\.forecast/);
});
