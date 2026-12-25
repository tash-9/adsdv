import assert from "node:assert/strict";
import test from "node:test";
import { authHeaders, sampleReading, startTestServer } from "./helpers";

test("health is public and protected routes need a token", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.equal(((await health.json()) as { version: string }).version, "0.5.0");
    for (const path of ["/readings", "/alerts", "/reports", "/thresholds"]) {
      assert.equal((await fetch(`${baseUrl}${path}`)).status, 401);
    }
  } finally {
    server.close();
  }
});

test("login rejects a bad password and stores a hash", async () => {
  const { container, server, baseUrl } = await startTestServer();
  try {
    const bad = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "wrong" }),
    });
    assert.equal(bad.status, 401);
    const admin = container.users.find("admin");
    assert.ok(admin);
    assert.notEqual(admin.passwordHash, "admin123");
    assert.match(admin.passwordHash, /\$/);
  } finally {
    server.close();
  }
});

test("operator cannot change thresholds and admin can", async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const operatorLogin = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "operator", password: "operator123" }),
    });
    const operator = (await operatorLogin.json()) as { token: string };
    const denied = await fetch(`${baseUrl}/thresholds`, {
      method: "PUT",
      headers: authHeaders(operator.token),
      body: JSON.stringify({ temp_warn_c: 26, temp_crit_c: 31, humidity_warn_pct: 65 }),
    });
    assert.equal(denied.status, 403);

    const adminLogin = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "admin123" }),
    });
    const admin = (await adminLogin.json()) as { token: string };
    const allowed = await fetch(`${baseUrl}/thresholds`, {
      method: "PUT",
      headers: authHeaders(admin.token),
      body: JSON.stringify({ temp_warn_c: 26, temp_crit_c: 31, humidity_warn_pct: 65 }),
    });
    assert.equal(allowed.status, 200);
    assert.equal(((await allowed.json()) as { temp_warn_c: number }).temp_warn_c, 26);
  } finally {
    server.close();
  }
});

test("normal reading, duplicate, spike, and report pipeline", async () => {
  const { container, server, baseUrl, token } = await startTestServer();
  try {
    const first = await fetch(`${baseUrl}/readings`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(sampleReading("r1", 24)),
    });
    const firstBody = (await first.json()) as { stored: boolean; prediction: { horizon_minutes: number } };
    assert.equal(firstBody.stored, true);
    assert.equal(firstBody.prediction.horizon_minutes, 15);

    const duplicate = await fetch(`${baseUrl}/readings`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(sampleReading("r1", 24.5)),
    });
    assert.equal(((await duplicate.json()) as { duplicate: boolean }).duplicate, true);
    assert.equal(container.monitoring.count(), 1);

    const spike = await fetch(`${baseUrl}/readings`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(sampleReading("hot-1", 33.5)),
    });
    const spikeBody = (await spike.json()) as {
      anomaly: { severity: string };
      alert: { severity: string };
      recommendation: { action: string };
    };
    assert.equal(spikeBody.anomaly.severity, "critical");
    assert.equal(spikeBody.alert.severity, "critical");
    assert.equal(spikeBody.recommendation.action, "increase_cooling");

    const report = await fetch(`${baseUrl}/reports`, { headers: authHeaders(token) });
    const reportBody = (await report.json()) as { summary: string; charts: string[]; body: { reading_count: number } };
    assert.ok(reportBody.summary);
    assert.ok(reportBody.charts.includes("temperature"));
    assert.equal(reportBody.body.reading_count, 2);
  } finally {
    server.close();
  }
});
