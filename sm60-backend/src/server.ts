import "dotenv/config"; // MUST be first: loads sm60-backend/.env into process.env
import express from "express";
import cors from "cors";
import { orchestrator } from "./orchestrator";
import { Command } from "@langchain/langgraph";

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

// Allow the React app to call this server
app.use(cors({ origin: "http://localhost:5173" }));

// Read JSON request bodies (the brief PDF arrives as base64 text, so allow up to 10 MB)
app.use(express.json({ limit: "10mb" }));

// Health check: proves the server is up
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});


// --- Run endpoints ---

// Start a new campaign-planning run → pauses before Agent 1 (waiting for the brief)
app.post("/runs", async (_req, res) => {
  try {
    const threadId = crypto.randomUUID();
    const config = { configurable: { thread_id: threadId } };

    await orchestrator.invoke({ userPrompt: "Campaign planning" }, config);
    const snapshot = await orchestrator.getState(config);

    res.json({ threadId, next: snapshot.next });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

// Upload the brief PDF (base64) → Agent 1 runs → pauses at Approval 1
app.post("/runs/:id/brief", async (req, res) => {
  try {
    const config = { configurable: { thread_id: req.params.id } };
    const { fileBase64 } = req.body as { fileBase64?: string };

    if (!fileBase64) {
      res.status(400).json({ error: "fileBase64 is required" });
      return;
    }

        // Guard: the run must exist and be waiting for a brief (paused before agent1)
    const before = await orchestrator.getState(config);
    if (!before.values || Object.keys(before.values).length === 0) {
      res.status(404).json({ error: "Run not found (the server may have restarted)" });
      return;
    }
    if (!before.next.includes("agent1")) {
      res.status(409).json({ error: "This run is not waiting for a brief", next: before.next });
      return;
    }
    // Give the file to the orchestrator, then resume → agent1Node runs
    await orchestrator.updateState(config, { briefFileBase64: fileBase64 });
    await orchestrator.invoke(null, config);

    const snapshot = await orchestrator.getState(config);
    res.json({ next: snapshot.next, brief: snapshot.values.brief });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

// Read a run's current state (used by the Agent 1 and Agent 2 pages)
app.get("/runs/:id", async (req, res) => {
  try {
    const config = { configurable: { thread_id: req.params.id } };
    const snapshot = await orchestrator.getState(config);

    if (!snapshot.values || Object.keys(snapshot.values).length === 0) {
      res.status(404).json({ error: "Run not found (the server may have restarted)" });
      return;
    }

    // Send everything except the large PDF base64
    const { briefFileBase64, ...values } = snapshot.values;
    res.json({ next: snapshot.next, values });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

// Human decision at an approval step → resume the orchestrator
app.post("/runs/:id/decision", async (req, res) => {
  try {
    const config = { configurable: { thread_id: req.params.id } };
    //const { decision } = req.body as { decision?: string };
    const { decision, feedback } = req.body as { decision?: string; feedback?: unknown };
    /*
    if (decision !== "approved" && decision !== "rejected") {
      res.status(400).json({ error: 'decision must be "approved" or "rejected"' });
      return;
    }*/
    if (decision !== "approved" && decision !== "rejected" && decision !== "revise") {
      res.status(400).json({ error: 'decision must be "approved", "rejected" or "revise"' });
      return;
    }

    // W.4: a redo needs a note telling Agent 2 what to fix
    const note = typeof feedback === "string" ? feedback.trim() : "";
    if (decision === "revise" && !note) {
      res.status(400).json({ error: "feedback is required when sending back for rework" });
      return;
    }
        // Guard: the run must exist and be paused at an approval step
    const before = await orchestrator.getState(config);
    if (!before.values || Object.keys(before.values).length === 0) {
      res.status(404).json({ error: "Run not found (the server may have restarted)" });
      return;
    }

    const atApproval = before.next.includes("approval1") || before.next.includes("approval2");
    if (!atApproval) {
      res.status(409).json({ error: "This run is not waiting for a decision", next: before.next });
      return;
    }
     // W.4: only Agent 2's answer can be sent back
    if (decision === "revise" && !before.next.includes("approval2")) {
      res.status(409).json({ error: "Rework is only available at approval 2", next: before.next });
      return;
    }
    /*
    await orchestrator.updateState(config, { 
      humanDecision: decision ,
      feedback: decision === "revise" ? note : "",
    });
    await orchestrator.invoke(null, config);
    */
   
        if (before.next.includes("approval2")) {
      // Dynamic pause: one call sends the answer and resumes the run
      await orchestrator.invoke(
        new Command({ resume: { decision, feedback: note } }),
        config
      );
    } else {
      // Static pause (approval1): save the decision, then resume
      await orchestrator.updateState(config, {
        humanDecision: decision,
        feedback: "",
      });
      await orchestrator.invoke(null, config);
    }

    // Read the new state AFTER the run has moved on, then respond
    const snapshot = await orchestrator.getState(config);
    const { briefFileBase64, ...values } = snapshot.values;
    res.json({ next: snapshot.next, values });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

app.listen(PORT, () => {
  console.log(`SM60 backend listening on http://localhost:${PORT}`);
});