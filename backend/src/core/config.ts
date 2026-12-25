import path from "node:path";


export interface AppConfig {
  storage: string;
  sqlitePath: string;
  predictionModel: string;
  anomalyStrategy: string;
  mqttEnabled: boolean;
  mqttHost: string;
  mqttPort: number;
  mqttTopic: string;
  tokenSecret: string;
  tempWarnC: number;
  tempCritC: number;
  port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    storage: (env.STORAGE ?? "sqlite").toLowerCase(),
    sqlitePath: env.SQLITE_PATH ?? path.join(process.cwd(), "data", "cooling.db"),
    predictionModel: (env.PREDICTION_MODEL ?? "linear").toLowerCase(),
    anomalyStrategy: (env.ANOMALY_STRATEGY ?? "threshold").toLowerCase(),
    mqttEnabled: ["1", "true", "yes"].includes((env.MQTT_ENABLED ?? "false").toLowerCase()),
    mqttHost: env.MQTT_HOST ?? "localhost",
    mqttPort: Number(env.MQTT_PORT ?? "1883"),
    mqttTopic: env.MQTT_TOPIC ?? "datacenter/room1/readings",
    tokenSecret: env.TOKEN_SECRET ?? "dev-secret",
    tempWarnC: Number(env.TEMP_WARN_C ?? "27"),
    tempCritC: Number(env.TEMP_CRIT_C ?? "32"),
    port: Number(env.PORT ?? "8000"),
  };
}
