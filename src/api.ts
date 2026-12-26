import type { Brief } from "./schemas/brief";

const API_URL = import.meta.env.VITE_API_URL;

// What the backend returns for a run
export type RunValues = {
  brief?: Brief;
  briefText?: string;
  agent1Result?: string;
  agent2Result?: string;
  ragSource?: string;
  ragContext?: string;
  ragScore?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  coveragePercent?: number;
  currentStep?: string;
  groundednessScore?: number | null;   // G.7: 0–1; null = check failed ("not checked")
  ungroundedClaims?: string[];         // G.7: claims the judge could not verify in the diary
  groundednessFlag?: boolean;          // G.7: true = below threshold → show ⚠️

  relevanceScore?: number | null;      // R.7: 0–1; null = not checked
  irrelevantStatements?: string[];     // R.7: statements that don't help plan this campaign
  relevanceFlag?: boolean;             // R.7: true = below threshold → show ⚠️
  feedbackHistory?: string[];   // every rework note, oldest first
};

export type RunState = {
  next: string[];
  values: RunValues;
};

// Shared helper: send a request, throw a clear error if it fails
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? `Request failed: ${response.status}`);
  }
  return data as T;
}

// POST /runs → start a run (pauses before Agent 1)
export function startRun() {
  return request<{ threadId: string; next: string[] }>("/runs", { method: "POST" });
}

// POST /runs/:id/brief → upload the PDF (base64); Agent 1 runs
export function uploadBrief(threadId: string, fileBase64: string) {
  return request<{ next: string[]; brief: Brief }>(`/runs/${threadId}/brief`, {
    method: "POST",
    body: JSON.stringify({ fileBase64 }),
  });
}

// GET /runs/:id → current pause point + state
export function getRun(threadId: string) {
  return request<RunState>(`/runs/${threadId}`);
}

// POST /runs/:id/decision → Approve / Reject
export function sendDecision(threadId: string, decision: "approved" | "rejected" | "revise", feedback?: string) 
{
  return request<RunState>(`/runs/${threadId}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, feedback }),
  });
}