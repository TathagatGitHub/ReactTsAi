import { useState } from "react";
import { useNavigate } from "react-router";
import { orchestrator } from "../orchestrator";

function Home() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");

  // Home calls the orchestrator; it pauses before Agent 1 to wait for the brief
  const handleCampaignPlanning = async () => {
    try {
      const threadId = crypto.randomUUID();
      const config = { configurable: { thread_id: threadId } };

      await orchestrator.invoke({ userPrompt: "Campaign planning" }, config);
      const snapshot = await orchestrator.getState(config);

      if (snapshot.next.includes("agent1")) {
        navigate(`/agent1/${threadId}`);
      }
    } catch (err) {
      console.error(err);
      setMessage("Orchestrator failed: " + String(err));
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