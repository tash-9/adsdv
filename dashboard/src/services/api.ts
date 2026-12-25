import { AlertItem, ReadingsResponse, ReportResponse, Session, Thresholds } from "../types";

const TOKEN_KEY = "dc_token";
const ROLE_KEY = "dc_role";
const USER_KEY = "dc_user";

export function getSession(): Session {
  return {
    token: localStorage.getItem(TOKEN_KEY),
    role: localStorage.getItem(ROLE_KEY),
    username: localStorage.getItem(USER_KEY),
  };
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const response = await fetch(`/api${path}`, { ...options, headers });
  const data = (await response.json().catch(() => ({}))) as { detail?: string };
  if (!response.ok) {
    const error = new Error(data.detail || "request failed") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export async function login(username: string, password: string): Promise<Session> {
  const data = await request<{ token: string; role: string; username: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(ROLE_KEY, data.role);
  localStorage.setItem(USER_KEY, data.username);
  return data;
}

export const api = {
  readings: () => request<ReadingsResponse>("/readings"),
  alerts: () => request<{ alerts: AlertItem[] }>("/alerts"),
  reports: () => request<ReportResponse>("/reports"),
  thresholds: () => request<Thresholds>("/thresholds"),
  ingest: (reading: Record<string, unknown>) =>
    request("/readings", { method: "POST", body: JSON.stringify(reading) }),
  acknowledge: (alertId: string) => request(`/alerts/${alertId}/acknowledge`, { method: "POST" }),
  resolve: (alertId: string) => request(`/alerts/${alertId}/resolve`, { method: "POST" }),
  updateThresholds: (thresholds: Thresholds) =>
    request<Thresholds>("/thresholds", { method: "PUT", body: JSON.stringify(thresholds) }),
  undoThresholds: () => request<Thresholds & { undone: boolean }>("/thresholds/undo", { method: "POST" }),
};
