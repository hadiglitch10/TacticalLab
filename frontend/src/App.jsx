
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
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <a className="brand" href="#workspace" aria-label="TacticalLab workspace">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>Tactical<span className="brand-accent">Lab</span></span>
        </a>

        <nav className="sidebar-nav" aria-label="Workspace">
          <a className="sidebar-link active" href="#tactical-board">
            <span className="nav-indicator" aria-hidden="true" />
            Tactical Board
          </a>
          <a className="sidebar-link" href="#passing-analysis">
            <span className="nav-indicator" aria-hidden="true" />
            Passing Analysis
          </a>
        </nav>

        <div className="sidebar-footer">
          <span className={`status-indicator ${backendStatus}`} />
          <div>
            <span className="status-label">Backend</span>
            <span className="status-value">
              {backendStatus === "checking" && "Connecting"}
              {backendStatus === "connected" && "Connected"}
              {backendStatus === "disconnected" && "Disconnected"}
              {backendStatus === "error" && "Error"}
            </span>
          </div>
        </div>
      </aside>

      <main className="app-main" id="workspace">
        <header className="workspace-header">
          <div>
            <span className="eyebrow">TACTICAL WORKSPACE</span>
            <h1>Tactical Board</h1>
          </div>
          <div className="workspace-context">
            <span className="mode-dot" aria-hidden="true" />
            <span>Passing analysis</span>
            <span className="context-divider" aria-hidden="true" />
            <span className="formation-label">4-3-3 <span>vs</span> 4-4-2</span>
          </div>
        </header>

        <FootballPitch />
      </main>
    </div>
  );
}

export default App;
