
import { useEffect, useState } from "react";
import "./App.css";
import FootballPitch from "./components/FootballPitch";

function App() {
  const [backendStatus, setBackendStatus] = useState("checking");

  useEffect(() => {
    fetch("http://127.0.0.1:8000/health")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Backend request failed");
        }
        return response.json();
      })
      .then((data) => {
        setBackendStatus(
          data.status === "healthy" ? "connected" : "error"
        );
      })
      .catch(() => {
        setBackendStatus("disconnected");
      });
  }, []);

  return (
    <main className="app">
      <header className="app-header">
        <div>
          <h1>TacticalLab</h1>
          <p>AI-Assisted Football Tactical Scenario Simulator</p>
        </div>

        <div className="backend-status">
          <span
            className={`status-indicator ${backendStatus}`}
          />
          <span>
            {backendStatus === "checking" && "Checking backend..."}
            {backendStatus === "connected" && "Backend Connected"}
            {backendStatus === "disconnected" && "Backend Disconnected"}
            {backendStatus === "error" && "Backend Error"}
          </span>
        </div>
      </header>

      <section className="tactical-section">
        <h2>Tactical Board</h2>
        <p>Build and explore football tactical scenarios.</p>

        <FootballPitch />
      </section>
    </main>
  );
}

export default App;
