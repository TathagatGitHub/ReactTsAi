import { useState } from "react";
import { useNavigate } from "react-router";
import { startRun } from "../api";

function Home() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");

  // Home asks the BACKEND to start a run → it pauses before Agent 1
  const handleCampaignPlanning = async () => {
    try {
      const { threadId, next } = await startRun();
      if (next.includes("agent1")) {
        navigate(`/agent1/${threadId}`);
      }
    } catch (err) {
      console.error(err);
      setMessage("Could not start a run: " + String(err));
    }
  };

  return (
    <div style={{ padding: "40px", maxWidth: "600px", margin: "0 auto" }}>
      <h1>SM60 Home</h1>
      {/* Later: list of active plans */}
      <button onClick={handleCampaignPlanning} style={{ padding: "10px 20px" }}>
        Campaign Planning
      </button>
      {message && <p style={{ color: "crimson" }}>{message}</p>}
    </div>
  );
}

export default Home;