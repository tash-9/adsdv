import mqtt from "mqtt";
import { ReadingPipelineFacade } from "../application/ingest";
import { SensorReading } from "../domain/models";

export class MqttSubscriber {
  private client: mqtt.MqttClient | null = null;

  constructor(
    private readonly ingest: ReadingPipelineFacade,
    private readonly host: string,
    private readonly port: number,
    private readonly topic: string,
  ) {}

  start(): void {
    this.client = mqtt.connect(`mqtt://${this.host}:${this.port}`, { clientId: "cloud-backend" });
    this.client.on("connect", () => {
      this.client?.subscribe(this.topic);
    });
    this.client.on("message", (_topic, payload) => {
      const body = JSON.parse(payload.toString()) as Record<string, string | number>;
      const reading: SensorReading = {
        readingId: String(body.reading_id),
        nodeId: String(body.node_id),
        temperatureC: Number(body.temperature_c),
        humidityPct: Number(body.humidity_pct),
        workloadPct: Number(body.workload_pct),
        recordedAt: new Date(String(body.recorded_at)),
      };
      this.ingest.ingest(reading);
    });
  }

  stop(): void {
    this.client?.end(true);
    this.client = null;
  }
}
