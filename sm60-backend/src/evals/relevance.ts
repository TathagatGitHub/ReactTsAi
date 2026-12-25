import { z } from "zod";
import { ChatOpenAI } from "@langchain/openai";
import type { Brief } from "../schemas/brief";
// What the judge returns: one entry per statement in Agent 2's answer
const RelevanceSchema = z.object({
  statements: z.array(
    z.object({
      statement: z.string().describe("One statement from the answer, kept short"),
      briefField: z
        .enum([
          "objective",
          "channels",
          "kpis",
          "geo",
          "targetAudience",
          "budget",
          "flightDates",
          "clientRule",
          "none",
        ])
        .describe("The brief field this statement helps with, or none"),
      reason: z.string().describe("Why it helps, in under 12 words"),
    })
  ),
});
// Same judge settings as groundedness.ts (D20)
const relevanceJudge = new ChatOpenAI({
  model: "openai/gpt-oss-120b",
  apiKey: process.env.GROQ_API_KEY,
  configuration: { baseURL: "https://api.groq.com/openai/v1" },
  temperature: 0,
  maxTokens: 3000,
}).withStructuredOutput(RelevanceSchema, { method: "functionCalling" });

// LLM's job: split the answer into statements and link each one to a brief field
export async function judgeRelevance(answer: string, brief: Brief) {
  const result = await relevanceJudge.invoke([
    [
      "system",
      `You check whether an answer helps a media planner plan ONE campaign.
Split the answer into at most 15 statements. Group small related facts together.
For each statement, choose the ONE brief field it helps with most.

Rules:
- Past results help only if they relate to a channel, KPI, market or audience in this brief.
- "No data found for X" is useful when X is in the brief. Link it to X's field.
- Use clientRule for a standing client preference or restriction that affects this campaign.
- Use none if the statement would not change how this campaign is planned.
- Do NOT judge whether a statement is true. Judge only whether it helps.`,
    ],
    ["human", `BRIEF:\n${JSON.stringify(brief, null, 2)}\n\nANSWER:\n${answer}`],
  ]);

  return result.statements;
}

// Code's job: turn the judge's labels into a score
export async function scoreRelevance(answer: string, brief: Brief) {
  // Empty answer = not scored, so it doesn't look like an irrelevant one
  if (!answer.trim()) {
    return { score: null, relevant: 0, total: 0, irrelevant: [] as string[] };
  }

  const statements = await judgeRelevance(answer, brief);
  if (statements.length === 0) {
    return { score: null, relevant: 0, total: 0, irrelevant: [] as string[] };
  }

  const irrelevant = statements
    .filter((s) => s.briefField === "none")
    .map((s) => `${s.statement} (${s.reason})`);

  const total = statements.length;
  const relevant = total - irrelevant.length;

  return { score: relevant / total, relevant, total, irrelevant };
}

// LangSmith wrapper: reads the target's outputs (G.2) and returns a named score
export async function relevanceEvaluator({
  inputs,
  outputs,
}: {
  inputs: Record<string, unknown>;
  outputs?: Record<string, unknown>;
}) {
  const r = await scoreRelevance(String(outputs?.answer ?? ""), inputs.brief as Brief);

  const comment =
    r.score === null
      ? "NOT SCORED: empty answer or no statements"
      : `${r.relevant}/${r.total} relevant` +
        r.irrelevant.map((s) => ` ;; IRRELEVANT: ${s}`).join("");

  return { key: "answer_relevance", score: r.score, comment };
}