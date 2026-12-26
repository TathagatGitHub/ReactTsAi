import { ChatOpenAI } from "@langchain/openai";
import { BriefSchema, type Brief } from "../schemas/brief";

const model = new ChatOpenAI({
  model: "openai/gpt-oss-20b",
 // apiKey: import.meta.env.VITE_GROQ_API_KEY,
  apiKey: process.env.GROQ_API_KEY,
  configuration: { baseURL: "https://api.groq.com/openai/v1" },
  temperature: 0,
   maxTokens: 2000,                 // was 800: reasoning tokens count too
  //reasoning: { effort: "low" },    // same setting as Agent 2
  modelKwargs: { reasoning_effort: "low" },
});

// The LLM must return exactly the BriefSchema shape
const extractor = model.withStructuredOutput(BriefSchema);

const MAX_BRIEF_CHARS = 8000;

export async function extractBrief(briefText: string): Promise<Brief> {
  const prompt = `You extract structured fields from a media campaign brief.

Rules:
- Use only information stated in the brief. Never invent values.
- objective: the PRIMARY objective only (e.g. Awareness), not secondary goals.
- budget: total media budget as a plain number (e.g. "$250K" → 250000). null if not stated.
- flightStart / flightEnd: the campaign flight dates as YYYY-MM-DD. Do NOT use the brief date or creative delivery dates. Empty string if not stated.
- channels: short platform names (e.g. Meta, DV360, YouTube, Amazon, TikTok).
- geo and kpis: lists; use short KPI abbreviations where the brief gives them (e.g. CPM, VCR, CTR).

Brief:
"""
${briefText.slice(0, MAX_BRIEF_CHARS)}
"""`;

  return extractor.invoke(prompt);
}