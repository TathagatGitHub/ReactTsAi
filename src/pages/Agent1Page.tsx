import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { orchestrator } from "../orchestrator";
import { GraphState } from "../graphState";

type State = typeof GraphState.State;
type Stage = "loading" | "upload" | "review";

// File → base64 text, so it can be stored in the graph state
async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function Agent1Page() {
  const { threadId } = useParams();
  const navigate = useNavigate();
  const config = { configurable: { thread_id: threadId } };

  const [stage, setStage] = useState<Stage>("loading");
  const [data, setData] = useState<State | null>(null);
  const [fileName, setFileName] = useState("");
  const [fileBase64, setFileBase64] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Where is the orchestrator paused?
  useEffect(() => {
    if (!threadId) return;
    const load = async () => {
      const snapshot = await orchestrator.getState({ configurable: { thread_id: threadId } });
      if (snapshot.next.includes("agent1")) {
        setStage("upload");
      } else if (snapshot.next.includes("approval1")) {
        setData(snapshot.values as State);
        setStage("review");
      } else {
        setMessage("No paused run found. (A browser refresh clears paused runs.)");
      }
    };
    load();
  }, [threadId]);

  // User picks the PDF (UI only; no parsing here)
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setMessage("");
    setFileBase64(await fileToBase64(file));
  };

  // Hand the file to the orchestrator → it runs agent1Node → pauses at approval1
  const handleRunAgent1 = async () => {
    setIsLoading(true);
    try {
      await orchestrator.updateState(config, { briefFileBase64: fileBase64 });
      await orchestrator.invoke(null, config);

      const snapshot = await orchestrator.getState(config);
      if (snapshot.next.includes("approval1")) {
        setData(snapshot.values as State);
        setStage("review");
      }
    } catch (err) {
      console.error(err);
      setMessage("Agent 1 failed: " + String(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Approval 1 → resume the orchestrator
const handleDecision = async (decision: "approved" | "rejected") => {
  setIsLoading(true);
  try {
    await orchestrator.updateState(config, { humanDecision: decision });
    await orchestrator.invoke(null, config);

    const snapshot = await orchestrator.getState(config);
    if (snapshot.next.includes("approval2")) {
      navigate(`/agent2/${threadId}`);
      return;
    }
    setStage("loading");
    setMessage("❌ Brief rejected. Flow stopped.");
  } catch (err) {
    console.error(err);
    setMessage("Error after approval: " + String(err));
  } finally {
    setIsLoading(false);
  }
};
  return (
    <div style={{ padding: "40px", maxWidth: "700px", margin: "0 auto" }}>
      <h1>Agent 1 – Campaign Brief</h1>

      {stage === "loading" && !message && <p>Loading…</p>}

      {stage === "upload" && (
        <>
          <p>Upload the campaign brief PDF.</p>
          <input type="file" accept="application/pdf" onChange={handleFile} />
          {fileBase64 && (
            <p>
              Selected <strong>{fileName}</strong>.{" "}
              <button onClick={handleRunAgent1} disabled={isLoading} style={{ padding: "8px 16px" }}>
                {isLoading ? "Running Agent 1…" : "Run Agent 1"}
              </button>
            </p>
          )}
        </>
      )}

      {/* Temporary review view (next piece replaces this with a table + Approve/Reject) */}
     {stage === "review" && data?.brief && (
  <>
    <h3>Extracted brief – please review</h3>
    <table cellPadding={6}>
      <tbody>
        <tr><td><strong>Client</strong></td><td>{data.brief.client}</td></tr>
        <tr><td><strong>Campaign</strong></td><td>{data.brief.campaignName}</td></tr>
        <tr><td><strong>Objective</strong></td><td>{data.brief.objective}</td></tr>
        <tr><td><strong>Budget</strong></td><td>{data.brief.budget ?? "not stated"}</td></tr>
        <tr><td><strong>Flight</strong></td><td>{data.brief.flightStart} → {data.brief.flightEnd}</td></tr>
        <tr><td><strong>Channels</strong></td><td>{data.brief.channels.join(", ")}</td></tr>
        <tr><td><strong>Audience</strong></td><td>{data.brief.targetAudience}</td></tr>
        <tr><td><strong>Markets</strong></td><td>{data.brief.geo.join(", ")}</td></tr>
        <tr><td><strong>KPIs</strong></td><td>{data.brief.kpis.join(", ")}</td></tr>
      </tbody>
    </table>

    <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
      <button onClick={() => handleDecision("approved")} disabled={isLoading}>✅ Approve brief</button>
      <button onClick={() => handleDecision("rejected")} disabled={isLoading}>❌ Reject brief</button>
    </div>
    {isLoading && <p>Working…</p>}
  </>
)}

      {message && <p><strong>{message}</strong></p>}
      <p style={{ fontSize: "12px", color: "#888" }}>Thread: {threadId}</p>
    </div>
  );
}

export default Agent1Page;