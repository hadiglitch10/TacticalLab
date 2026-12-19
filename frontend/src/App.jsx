
import { useEffect, useState } from "react";
import "./App.css";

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
        setBackendStatus(data.status === "healthy" ? "connected" : "error");
      })
      .catch(() => {
        setBackendStatus("disconnected");
      });
  }, []);

  return (
    <main>
      <h1>TacticalLab</h1>
      <p>AI-Assisted Football Tactical Scenario Simulator</p>

      <h2>Backend Connection</h2>

      {backendStatus === "checking" && <p>Checking connection...</p>}
      {backendStatus === "connected" && <p>Backend connected successfully!</p>}
      {backendStatus === "disconnected" && <p>Backend is disconnected.</p>}
      {backendStatus === "error" && <p>Backend returned an unexpected response.</p>}
    </main>
  );
}

export default App;
