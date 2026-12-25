import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { InMemoryBuffer } from "../src/buffer/inMemoryBuffer";
import { SqliteBuffer } from "../src/buffer/sqliteBuffer";
import { EdgeService } from "../src/edgeService";
import { FakeMqttClient, FakePublisher, MqttConnectionManager, MqttLibraryAdapter } from "../src/mqttClient";
import { LoggingPublisher, RetryingPublisher } from "../src/publisherDecorators";
import { RoomSimulator } from "../src/simulator";
import { SensorPayload } from "../src/buffer/readingBuffer";

function reading(id: string): SensorPayload {
  return {
    reading_id: id,
    node_id: "edge-1",
    temperature_c: 24,
    humidity_pct: 45,
    workload_pct: 50,
    recorded_at: "2026-12-22T00:00:00.000Z",
  };
}

test("edge service works with in-memory buffer", () => {
  const publisher = new FakePublisher();
  const service = new EdgeService(new InMemoryBuffer(), publisher, "datacenter/room1/readings");
  assert.equal(service.handleReading(reading("a1")), true);
  assert.equal(publisher.published[0][1].reading_id, "a1");
});

test("offline edge keeps readings then replays", () => {
  const buffer = new InMemoryBuffer();
  const publisher = new FakePublisher();
  publisher.online = false;
  const service = new EdgeService(buffer, publisher, "datacenter/room1/readings");
  service.handleReading(reading("b1"));
  service.handleReading(reading("b2"));
  assert.equal(buffer.pendingCount(), 2);
  assert.equal(service.state.name, "offline");
  publisher.online = true;
  assert.equal(service.replayPending(), 2);
  assert.equal(buffer.pendingCount(), 0);
  assert.equal(service.state.name, "online");
});

test("sqlite buffer survives and marks sent", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "edge-")), "edge.db");
  const buffer = new SqliteBuffer(file);
  buffer.save(reading("c1"));
  assert.equal(buffer.pendingCount(), 1);
  buffer.markSent("c1");
  assert.equal(buffer.pendingCount(), 0);
});

test("mqtt manager is singleton and adapter accepts a fake client", () => {
  MqttConnectionManager.resetForTesting();
  const client = new FakeMqttClient();
  const first = MqttConnectionManager.getInstance(client);
  const second = MqttConnectionManager.getInstance();
  assert.equal(first, second);
  const adapter = new MqttLibraryAdapter(client);
  assert.equal(adapter.connect("localhost", 1883, "edge-1"), true);
  assert.equal(adapter.publish("topic", { reading_id: "x" }), true);
  MqttConnectionManager.resetForTesting();
});

test("retry and logging decorators stay short and forward connect", () => {
  const inner = new FakePublisher();
  inner.failuresBeforeSuccess = 2;
  const publisher = new LoggingPublisher(new RetryingPublisher(inner, 3));
  assert.equal(publisher.connect("localhost", 1883, "edge-1"), true);
  assert.equal(publisher.publish("datacenter/room1/readings", { reading_id: "d1" }), true);
  assert.deepEqual(publisher.events, [
    "connect:localhost:1883:true",
    "publish:datacenter/room1/readings:true",
  ]);
});

test("simulator ids are unique", () => {
  const simulator = new RoomSimulator("edge-1");
  const ids = new Set(Array.from({ length: 5 }, () => simulator.nextReading().reading_id));
  assert.equal(ids.size, 5);
});
