import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { buildContainer, Container } from "../src/composition/container";

export async function startTestServer(env: NodeJS.ProcessEnv = {}): Promise<{
  container: Container;
  server: Server;
  baseUrl: string;
  token: string;
}> {
  const container = buildContainer({ STORAGE: "memory", TOKEN_SECRET: "test-secret", ...env });
  const server = container.app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const login = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin123" }),
  });
  const body = (await login.json()) as { token: string };
  return { container, server, baseUrl, token: body.token };
}

export function authHeaders(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, "content-type": "application/json" };
}

export function sampleReading(readingId: string, temperature: number) {
  return {
    reading_id: readingId,
    node_id: "edge-1",
    temperature_c: temperature,
    humidity_pct: 45,
    workload_pct: 50,
    recorded_at: new Date().toISOString(),
  };
}
