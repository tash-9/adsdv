import { Publisher } from "./mqttClient";

export class RetryingPublisher implements Publisher {
  constructor(
    private readonly inner: Publisher,
    private readonly attempts = 3,
  ) {}

  connect(host: string, port: number, clientId?: string): boolean {
    return this.inner.connect ? this.inner.connect(host, port, clientId) : true;
  }

  publish(topic: string, payload: Record<string, unknown>): boolean {
    for (let attempt = 0; attempt < this.attempts; attempt += 1) {
      if (this.inner.publish(topic, payload)) return true;
    }
    return false;
  }
}

export class LoggingPublisher implements Publisher {
  readonly events: string[] = [];

  constructor(private readonly inner: Publisher) {}

  connect(host: string, port: number, clientId?: string): boolean {
    const ok = this.inner.connect ? this.inner.connect(host, port, clientId) : true;
    this.events.push(`connect:${host}:${port}:${ok}`);
    return ok;
  }

  publish(topic: string, payload: Record<string, unknown>): boolean {
    const ok = this.inner.publish(topic, payload);
    this.events.push(`publish:${topic}:${ok}`);
    return ok;
  }
}
