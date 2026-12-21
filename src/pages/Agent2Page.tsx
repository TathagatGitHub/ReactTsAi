import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { getRun, sendDecision, type RunValues } from "../api";

function Agent2Page() {
  const { threadId } = useParams();
  const [data, setData] = useState<RunValues | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Ask the backend for the run's state
  useEffect(() => {
    if (!threadId) return;
    const load = async () => {
      try {
        const run = await getRun(threadId);
        setData(run.values);
        setIsPaused(run.next.includes("approval2"));
      } catch (err) {
        setMessage(String(err));
      }
    };
    load();
  }, [threadId]);

  // Approval 2 → backend resumes → approval2Node → END
  const handleDecision = async (decision: "approved" | "rejected") => {
    if (!threadId) return;
    setIsLoading(true);
    try {
      const run = await sendDecision(threadId, decision);
      setIsPaused(false);
      setMessage(
        decision === "approved"
          ? `✅ Approved. Next step: ${run.values.currentStep} (Agent 3 – coming later)`
          : `❌ Rejected. Flow stopped (step: ${run.values.currentStep})`
      );
    } catch (err) {
      console.error(err);
      setMessage("Error: " + String(err));
    } finally {
      setIsLoading(false);
    }
  };

  if (message && !data) return <p style={{ padding: "40px", color: "crimson" }}>{message}</p>;
  if (!data) return <p style={{ padding: "40px" }}>Loading…</p>;

  const percent = data.coveragePercent ?? 0;

  return (
    <div style={{ padding: "40px", maxWidth: "800px", margin: "0 auto" }}>
      <h1>Agent 2 – Client Diary Check</h1>

      <table cellPadding={6}>
        <tbody>
          <tr><td><strong>Client</strong></td><td>{data.brief?.client}</td></tr>
          <tr><td><strong>Diary found</strong></td><td>{data.ragSource}</td></tr>
          <tr><td><strong>BM25 score</strong></td><td>{data.ragScore?.toFixed(2)}</td></tr>
          <tr><td><strong>Brief coverage</strong></td><td>{percent}% {percent >= 70 ? "✅ Good" : "❌ Weak"}</td></tr>
          <tr><td><strong>Covered items</strong></td><td>{data.matchedSkills?.join(", ")}</td></tr>
          <tr><td><strong>Not covered</strong></td><td>{data.missingSkills?.join(", ") || "none"}</td></tr>
        </tbody>
      </table>

      <h3>Agent 2's summary (from the diary)</h3>
      <pre style={{ whiteSpace: "pre-wrap", background: "#f5f5f5", padding: "12px" }}>
        {data.agent2Result}
      </pre>

      <h3>Retrieved diary text (first 500 characters)</h3>
      <pre style={{ whiteSpace: "pre-wrap", background: "#f5f5f5", padding: "12px" }}>
        {data.ragContext?.slice(0, 500)}
      </pre>

      {isPaused && (
        <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
          <button onClick={() => handleDecision("approved")} disabled={isLoading}>✅ Approve context</button>
          <button onClick={() => handleDecision("rejected")} disabled={isLoading}>❌ Reject context</button>
        </div>
      )}

      {message && <p style={{ marginTop: "20px" }}><strong>{message}</strong></p>}
      <p style={{ fontSize: "12px", color: "#888" }}>Thread: {threadId}</p>
    </div>
  );
}

export default Agent2Page;