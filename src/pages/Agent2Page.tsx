import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { getRun, sendDecision, type RunValues } from "../api";

function Agent2Page() {
  const { threadId } = useParams();
  const [data, setData] = useState<RunValues | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
    const [feedback, setFeedback] = useState("");   // W.6: planner's note for a redo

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

    // W.6: send Agent 2's answer back with a note, then show the new version
  const handleRework = async () => {
    if (!threadId || !feedback.trim()) return;
    setIsLoading(true);
    setMessage("");
    try {
      const run = await sendDecision(threadId, "revise", feedback.trim());
      setData(run.values);                               // new answer, coverage and both scores
      setIsPaused(run.next.includes("approval2"));       // paused again → buttons stay
      setFeedback("");
      setMessage("Agent 2 has updated its answer. Please review it again.");
    } catch (error) {
      console.error(error);
      setMessage("Could not redo the answer: " + String(error));
    } finally {
      setIsLoading(false);
    }
  };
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

      {/* G.7: in-app groundedness check (Agent 2's answer vs the retrieved diary) */}
{data.groundednessScore === null ? (
  <p style={{ color: "#888" }}>Groundedness: not checked (judge unavailable)</p>
) : data.groundednessScore !== undefined && (
  <div
    style={{
      padding: "10px",
      margin: "12px 0",
      border: `1px solid ${data.groundednessFlag ? "#e0a000" : "#2e7d32"}`,
      borderRadius: "6px",
    }}
  >
    <strong>
      {data.groundednessFlag ? "⚠️ " : "✅ "}
      Groundedness: {Math.round(data.groundednessScore * 100)}%
    </strong>
    {data.groundednessFlag && <span> – please double-check before approving</span>}

    {data.ungroundedClaims && data.ungroundedClaims.length > 0 && (
      <>
        <p style={{ margin: "8px 0 4px" }}>Not verified in the client diary:</p>
        <ul style={{ margin: 0 }}>
          {data.ungroundedClaims.map((claim) => (
            <li key={claim}>{claim}</li>
          ))}
        </ul>
      </>
    )}
  </div>
)}
        {/* R.7: in-app relevance check (Agent 2's answer vs the campaign brief) */}
      {data.relevanceScore === null ? (
        <p style={{ color: "#888" }}>Relevance: not checked (judge unavailable or empty answer)</p>
      ) : data.relevanceScore !== undefined && (
        <div
          style={{
            padding: "10px",
            margin: "12px 0",
            border: `1px solid ${data.relevanceFlag ? "#e0a000" : "#2e7d32"}`,
            borderRadius: "6px",
          }}
        >
          <strong>
            {data.relevanceFlag ? "⚠️ " : "✅ "}
            Relevance: {Math.round(data.relevanceScore * 100)}%
          </strong>
          {data.relevanceFlag && <span> – parts of this may not help this campaign</span>}

          {data.irrelevantStatements && data.irrelevantStatements.length > 0 && (
            <>
              <p style={{ margin: "8px 0 4px" }}>Not related to this brief:</p>
              <ul style={{ margin: 0 }}>
                {data.irrelevantStatements.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      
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
      {data.feedbackHistory && data.feedbackHistory.length > 0 && (
  <div style={{ marginTop: "16px" }}>
    <strong>Feedback so far</strong>
    <ol>
      {data.feedbackHistory.map((note, i) => (
        <li key={i}>{note}</li>
      ))}
    </ol>
  </div>
)}

      {/* W.6: send Agent 2's answer back with a note */}
      {isPaused && (
        <div style={{ marginTop: "16px" }}>
          <label htmlFor="feedback"><strong>Or send it back to Agent 2:</strong></label>
          <textarea
            id="feedback"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            disabled={isLoading}
            rows={3}
            placeholder="What should Agent 2 fix?"
            style={{ width: "100%", padding: "8px", margin: "6px 0", boxSizing: "border-box" }}
          />
          <button onClick={handleRework} disabled={isLoading || !feedback.trim()}>
            🔁 Send back for rework
          </button>
        </div>
      )}

      {message && <p style={{ marginTop: "20px" }}><strong>{message}</strong></p>}
      <p style={{ fontSize: "12px", color: "#888" }}>Thread: {threadId}</p>
    </div>
    
  );
}

export default Agent2Page;