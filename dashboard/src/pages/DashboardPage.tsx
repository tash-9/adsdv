import { FormEvent, useEffect, useRef, useState } from "react";
import StatCard from "../components/StatCard";
import { useDashboard } from "../hooks/useDashboard";
import { api } from "../services/api";
import { Session, Thresholds } from "../types";

interface DashboardPageProps {
  session: Session;
  onLogout: () => void;
}

export default function DashboardPage({ session, onLogout }: DashboardPageProps) {
  const { readings, alerts, report, thresholds, error, refresh } = useDashboard(true);
  const latest = readings?.readings?.[readings.readings.length - 1];
  const [draft, setDraft] = useState<Thresholds>({
    temp_warn_c: 27,
    temp_crit_c: 32,
    humidity_warn_pct: 70,
  });
  const editingThresholds = useRef(false);

  useEffect(() => {
    if (thresholds && !editingThresholds.current) setDraft(thresholds);
  }, [thresholds]);

  async function sendSample(spike: boolean) {
    const now = new Date();
    await api.ingest({
      reading_id: `dash-${now.getTime()}`,
      node_id: "dashboard-sim",
      temperature_c: spike ? 33.4 : 24.2,
      humidity_pct: 46,
      workload_pct: spike ? 88 : 52,
      recorded_at: now.toISOString(),
    });
    await refresh();
  }

  async function acknowledge(alertId: string) {
    await api.acknowledge(alertId);
    await refresh();
  }

  async function resolve(alertId: string) {
    await api.resolve(alertId);
    await refresh();
  }

  async function saveThresholds(event: FormEvent) {
    event.preventDefault();
    await api.updateThresholds(draft);
    editingThresholds.current = false;
    await refresh();
  }

  async function undoThresholds() {
    await api.undoThresholds();
    editingThresholds.current = false;
    await refresh();
  }

  return (
    <main className="page">
      <header>
        <div>
          <h1>Room 1 cooling</h1>
          <p>
            Signed in as {session.username} ({session.role})
          </p>
        </div>
        <button onClick={onLogout}>Sign out</button>
      </header>

      {error ? <p className="error">{error}</p> : null}

      <section className="grid">
        <StatCard label="Temperature" value={latest ? `${latest.temperature_c} C` : "—"} />
        <StatCard label="Humidity" value={latest ? `${latest.humidity_pct} %` : "—"} />
        <StatCard label="Workload" value={latest ? `${latest.workload_pct} %` : "—"} />
        <StatCard
          label="15 min forecast"
          value={
            readings?.latest_prediction ? `${readings.latest_prediction.predicted_temp_c} C` : "—"
          }
          hint={
            readings?.latest_prediction
              ? `${readings.latest_prediction.model_name} · ${readings.latest_prediction.duration_ms ?? 0} ms`
              : undefined
          }
        />
      </section>

      <section className="panel">
        <h2>Cooling recommendation</h2>
        <p>
          {readings?.latest_recommendation
            ? `${readings.latest_recommendation.action}: ${readings.latest_recommendation.reason}`
            : "No recommendation yet."}
        </p>
        <div className="actions">
          <button onClick={() => void sendSample(false)}>Send normal reading</button>
          <button onClick={() => void sendSample(true)}>Send temperature spike</button>
        </div>
      </section>

      {session.role === "admin" ? (
        <section className="panel">
          <h2>Thresholds</h2>
          <form className="threshold-form" onSubmit={(event) => void saveThresholds(event)}>
            <label>
              Warning C
              <input
                type="number"
                value={draft.temp_warn_c}
                onChange={(e) => {
                  editingThresholds.current = true;
                  setDraft({ ...draft, temp_warn_c: Number(e.target.value) });
                }}
              />
            </label>
            <label>
              Critical C
              <input
                type="number"
                value={draft.temp_crit_c}
                onChange={(e) => {
                  editingThresholds.current = true;
                  setDraft({ ...draft, temp_crit_c: Number(e.target.value) });
                }}
              />
            </label>
            <label>
              Humidity %
              <input
                type="number"
                value={draft.humidity_warn_pct}
                onChange={(e) => {
                  editingThresholds.current = true;
                  setDraft({ ...draft, humidity_warn_pct: Number(e.target.value) });
                }}
              />
            </label>
            <div className="actions">
              <button type="submit">Save thresholds</button>
              <button type="button" onClick={() => void undoThresholds()}>
                Undo last threshold change
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="panel">
        <h2>Alerts</h2>
        {alerts.length === 0 ? <p>No alerts.</p> : null}
        <ul className="alerts">
          {alerts.map((alert) => (
            <li key={alert.alert_id}>
              <div>
                <strong>{alert.severity}</strong> {alert.message}
                <span className="status">{alert.status || "raised"}</span>
              </div>
              <div className="actions">
                {alert.status === "raised" ? (
                  <button onClick={() => void acknowledge(alert.alert_id)}>Acknowledge</button>
                ) : null}
                {alert.status === "acknowledged" ? (
                  <button onClick={() => void resolve(alert.alert_id)}>Resolve</button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Report</h2>
        <p>{report?.summary || "No report yet."}</p>
      </section>
    </main>
  );
}
