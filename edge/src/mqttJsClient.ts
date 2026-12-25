import mqtt from "mqtt";
import { MqttClientPort } from "./mqttClient";

export class MqttJsClient implements MqttClientPort {
  private client: mqtt.MqttClient | null = null;
  private connected = false;

  connect(host: string, port: number, clientId: string): boolean {
    try {
      this.client = mqtt.connect(`mqtt://${host}:${port}`, { clientId, reconnectPeriod: 0 });
      this.connected = true;
      this.client.on("close", () => {
        this.connected = false;
      });
      return true;
    } catch {
      this.connected = false;
      return false;
    }
  }

  publish(topic: string, message: string): boolean {
    if (!this.connected || !this.client) return false;
    this.client.publish(topic, message, { qos: 1 });
    return true;
  }
}
