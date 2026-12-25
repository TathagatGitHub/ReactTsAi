import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

// Judge model (D20): bigger and different from Agent 2's 20b, so it doesn't grade itself
const judgeModel = new ChatOpenAI({
  model: "openai/gpt-oss-120b",
  apiKey: process.env.GROQ_API_KEY,
  configuration: { baseURL: "https://api.groq.com/openai/v1" },
  temperature: 0,
  maxTokens: 3000,
});

// What the judge must return: every factual claim in the answer, checked against the diary
const ClaimsSchema = z.object({
  claims: z.array(
    z.object({
      claim: z.string().describe("One factual statement from the answer, e.g. 'DV360 CTR was 0.42%'"),
      supported: z.boolean().describe("true only if the diary text states this, including which channel/market it belongs to"),
      evidence: z.string().describe("Exact sentence or phrase copied word-for-word from the diary that supports it; empty if not supported"),
    })
  ),
});
export type JudgedClaim = z.infer<typeof ClaimsSchema>["claims"][number];

const JUDGE_PROMPT = `You check whether an AI answer is grounded in a client's campaign diary.
1. Split the ANSWER into separate factual claims (numbers, results, channel or market attributions, client preferences).
2. Skip statements that only say the diary has no information on something, and skip citations/titles.
3. For each claim, decide if the DIARY states it. A number attributed to the wrong channel or market is NOT supported.
4. For supported claims, copy the evidence word-for-word from the DIARY. Never paraphrase the evidence.
5. Group related facts from the same campaign into one claim; return at most 15 claims.
6. Keep each evidence quote short: the shortest exact phrase from the DIARY that proves the claim.`;

// Ask the judge (LLM) for claims + verdicts
export async function judgeClaims(answer: string, diary: string): Promise<JudgedClaim[]> {
  //const judge = judgeModel.withStructuredOutput(ClaimsSchema);
  const judge = judgeModel.withStructuredOutput(ClaimsSchema, { method: "functionCalling" });
  const result = await judge.invoke([
    { role: "system", content: JUDGE_PROMPT },
    { role: "user", content: `DIARY:\n${diary}\n\nANSWER:\n${answer}` },
  ]);
  return result.claims;
}

// ---- Score: code verifies the judge's evidence, then counts (same idea as N.9) ----
const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export type GroundednessResult = {
  score: number;          // 0–1 = grounded claims / all claims
  total: number;
  grounded: string[];     // judge said supported AND the quote really is in the diary
  ungrounded: string[];   // judge said not supported
  rejected: string[];     // judge said supported but its quote is not in the diary → counted as ungrounded
};

export async function scoreGroundedness(answer: string, diary: string): Promise<GroundednessResult> {
  if (!answer.trim() || !diary.trim()) {
    return { score: 0, total: 0, grounded: [], ungrounded: ["no answer or no diary text"], rejected: [] };
  }

  const claims = await judgeClaims(answer, diary);
  const diaryText = normalize(diary);
  const grounded: string[] = [];
  const ungrounded: string[] = [];
  const rejected: string[] = [];

  for (const c of claims) {
    const quoteIsReal = c.evidence.trim() !== "" && diaryText.includes(normalize(c.evidence));
    if (c.supported && quoteIsReal) grounded.push(c.claim);
    else if (c.supported) rejected.push(c.claim);
    else ungrounded.push(c.claim);
  }

  const total = claims.length;
  // No factual claims at all (e.g. "the diary has nothing relevant") → nothing ungrounded
  const score = total ? grounded.length / total : 1;
  return { score, total, grounded, ungrounded, rejected };
}

// ---- LangSmith evaluator: reads the target's outputs (G.2) and returns a named score ----
export async function groundednessEvaluator({ outputs }: { outputs?: Record<string, unknown> }) {
  const r = await scoreGroundedness(String(outputs?.answer ?? ""), String(outputs?.context ?? ""));
  const notes = [
    `${r.grounded.length}/${r.total} claims grounded`,
    r.ungrounded.length ? `UNGROUNDED: ${r.ungrounded.join(" | ")}` : "",
    r.rejected.length ? `QUOTE NOT FOUND: ${r.rejected.join(" | ")}` : "",
  ].filter(Boolean);

  return { key: "groundedness", score: r.score, comment: notes.join(" ;; ") };
}