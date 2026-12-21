import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { getRun, uploadBrief, sendDecision, type RunValues } from "../api";

type Stage = "loading" | "upload" | "review";

// File → base64 text, so it can be sent to the backend as JSON
async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function Agent1Page() {
  const { threadId } = useParams();
  const navigate = useNavigate();

  const [stage, setStage] = useState<Stage>("loading");
  const [data, setData] = useState<RunValues | null>(null);
  const [fileName, setFileName] = useState("");
  const [fileBase64, setFileBase64] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Ask the backend where the run is paused
  useEffect(() => {
    if (!threadId) return;
    const load = async () => {
      try {
        const run = await getRun(threadId);
        if (run.next.includes("agent1")) {
          setStage("upload");
        } else if (run.next.includes("approval1")) {
          setData(run.values);
          setStage("review");
        } else {
          setMessage("This run is not waiting for a brief or an approval.");
        }
      } catch (err) {
        setMessage(String(err));
      }
    };
    load();
  }, [threadId]);

  // User picks the PDF (UI only)
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setMessage("");
    setFileBase64(await fileToBase64(file));
  };

  // Send the PDF to the backend → Agent 1 runs on the server → pauses at Approval 1
  const handleRunAgent1 = async () => {
    if (!threadId) return;
    setIsLoading(true);
    try {
      await uploadBrief(threadId, fileBase64);
      const run = await getRun(threadId);
      if (run.next.includes("approval1")) {
        setData(run.values);
        setStage("review");
      }
    } catch (err) {
      console.error(err);
      setMessage("Agent 1 failed: " + String(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Approval 1 → backend resumes → Agent 2 runs → go to the Agent 2 page
  const handleDecision = async (decision: "approved" | "rejected") => {
    if (!threadId) return;
    setIsLoading(true);
    try {
      const run = await sendDecision(threadId, decision);
      if (run.next.includes("approval2")) {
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

  const brief = data?.brief;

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

      {stage === "review" && brief && (
        <>
          <h3>Extracted brief – please review</h3>
          <table cellPadding={6}>
            <tbody>
              <tr><td><strong>Client</strong></td><td>{brief.client}</td></tr>
              <tr><td><strong>Campaign</strong></td><td>{brief.campaignName}</td></tr>
              <tr><td><strong>Objective</strong></td><td>{brief.objective}</td></tr>
              <tr><td><strong>Budget</strong></td><td>{brief.budget ?? "not stated"}</td></tr>
              <tr><td><strong>Flight</strong></td><td>{brief.flightStart} → {brief.flightEnd}</td></tr>
              <tr><td><strong>Channels</strong></td><td>{brief.channels.join(", ")}</td></tr>
              <tr><td><strong>Audience</strong></td><td>{brief.targetAudience}</td></tr>
              <tr><td><strong>Markets</strong></td><td>{brief.geo.join(", ")}</td></tr>
              <tr><td><strong>KPIs</strong></td><td>{brief.kpis.join(", ")}</td></tr>
            </tbody>
          </table>
          <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
            <button onClick={() => handleDecision("approved")} disabled={isLoading}>✅ Approve brief</button>
            <button onClick={() => handleDecision("rejected")} disabled={isLoading}>❌ Reject brief</button>
          </div>
          {isLoading && <p>Working… (Agent 2 is searching the client diary)</p>}
        </>
      )}

      {message && <p><strong>{message}</strong></p>}
      <p style={{ fontSize: "12px", color: "#888" }}>Thread: {threadId}</p>
    </div>
  );
}

export default Agent1Page;