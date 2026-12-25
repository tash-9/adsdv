import { useState } from "react";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import { clearSession, getSession } from "./services/api";
import { Session } from "./types";

export default function App() {
  const [session, setSession] = useState<Session>(getSession());

  if (!session.token) {
    return <LoginPage onLogin={setSession} />;
  }

  return (
    <DashboardPage
      session={session}
      onLogout={() => {
        clearSession();
        setSession({ token: null, role: null, username: null });
      }}
    />
  );
}
