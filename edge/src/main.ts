import path from "node:path";
import { SqliteBuffer } from "./buffer/sqliteBuffer";
import { EdgeService } from "./edgeService";
import { MqttConnectionManager } from "./mqttClient";
import { MqttJsClient } from "./mqttJsClient";
import { LoggingPublisher, RetryingPublisher } from "./publisherDecorators";
import { RoomSimulator } from "./simulator";

async function main(): Promise<void> {
  const nodeId = process.env.NODE_ID ?? "edge-1";
  const topic = process.env.MQTT_TOPIC ?? "datacenter/room1/readings";
  const host = process.env.MQTT_HOST ?? "localhost";
  const port = Number(process.env.MQTT_PORT ?? "1883");
  const interval = Number(process.env.INTERVAL_SECONDS ?? "10") * 1000;
  const dbPath = process.env.EDGE_DB ?? path.join(__dirname, "..", "data", "edge_buffer.db");

  const buffer = new SqliteBuffer(dbPath);
  const manager = MqttConnectionManager.getInstance(new MqttJsClient());
  const publisher = new LoggingPublisher(new RetryingPublisher(manager, 3));
  publisher.connect(host, port, nodeId);
  const service = new EdgeService(buffer, publisher, topic);
  const simulator = new RoomSimulator(nodeId);
  let backoff = 1000;

  console.log(`edge node ${nodeId} started; interval=${interval / 1000}s`);
  while (true) {
    const reading = simulator.nextReading();
    const sent = service.handleReading(reading);
    if (sent) {
      const replayed = service.replayPending();
      backoff = 1000;
      console.log(`published ${reading.reading_id} temp=${reading.temperature_c} replayed=${replayed} state=${service.state.name}`);
      await sleep(interval);
    } else {
      publisher.connect(host, port, nodeId);
      console.log(`buffered ${reading.reading_id} pending=${buffer.pendingCount()} state=${service.state.name} retry_in=${backoff / 1000}s`);
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 30_000);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

void main();
