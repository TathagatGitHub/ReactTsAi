import "dotenv/config";                         // must load .env before agent2 (its model reads GROQ_API_KEY at import)
import { agent2Node } from "../agents/agent2";
import type { GraphState } from "../graphState";
import type { Brief } from "../schemas/brief";

// Target for LangSmith evaluate(): one dataset example in → what we want to grade out
export async function agent2Target(inputs: { brief: Brief }) {
  // A node is just a function: give it the only state field it reads (brief)
    // Groq free tier: 8,000 tokens/min on gpt-oss-20b. Pause so back-to-back repetitions don't hit 429
  await new Promise((resolve) => setTimeout(resolve, 30_000)); // for Groq free rate limits limit 
  const result = await agent2Node({ brief: inputs.brief } as typeof GraphState.State);

  return {
    answer: result.agent2Result,        // Agent 2's summary  → what groundedness grades
    context: result.ragContext,         // diary text it retrieved → the evidence to grade against
    source: result.ragSource,           // diary title(s), for reading results
    coveragePercent: result.coveragePercent,
  };
}