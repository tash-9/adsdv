export interface Publisher {
  publish(topic: string, payload: Record<string, unknown>): boolean;
  connect?(host: string, port: number, clientId?: string): boolean;
}

export interface MqttClientPort {
  connect(host: string, port: number, clientId: string): boolean;
  publish(topic: string, message: string): boolean;
}

export class MqttLibraryAdapter implements Publisher {
  constructor(private readonly client: MqttClientPort) {}

  connect(host: string, port: number, clientId = "edge-node-1"): boolean {
    return this.client.connect(host, port, clientId);
  }

  publish(topic: string, payload: Record<string, unknown>): boolean {
    return this.client.publish(topic, JSON.stringify(payload));
  }
}

export class FakeMqttClient implements MqttClientPort {
  online = true;
  published: Array<{ topic: string; message: string }> = [];

  connect(): boolean {
    return this.online;
  }

  publish(topic: string, message: string): boolean {
    if (!this.online) return false;
    this.published.push({ topic, message });
    return true;
  }
}

export class FakePublisher implements Publisher {
  online = true;
  published: Array<[string, Record<string, unknown>]> = [];
  failuresBeforeSuccess = 0;

  connect(): boolean {
    return this.online;
  }

  publish(topic: string, payload: Record<string, unknown>): boolean {
    if (this.failuresBeforeSuccess > 0) {
      this.failuresBeforeSuccess -= 1;
      return false;
    }
    if (!this.online) return false;
    this.published.push([topic, payload]);
    return true;
  }
}

export class MqttConnectionManager {
  private static instance: MqttConnectionManager | null = null;
  private adapter: MqttLibraryAdapter;

  private constructor(client: MqttClientPort) {
    this.adapter = new MqttLibraryAdapter(client);
  }

  static getInstance(client?: MqttClientPort): MqttConnectionManager {
    if (!MqttConnectionManager.instance) {
      if (!client) throw new Error("MQTT client is required for the first connection");
      MqttConnectionManager.instance = new MqttConnectionManager(client);
    }
    return MqttConnectionManager.instance;
  }

  static resetForTesting(): void {
    MqttConnectionManager.instance = null;
  }

  connect(host: string, port: number, clientId = "edge-node-1"): boolean {
    return this.adapter.connect(host, port, clientId);
  }

  publish(topic: string, payload: Record<string, unknown>): boolean {
    return this.adapter.publish(topic, payload);
  }
}
