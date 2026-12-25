import "dotenv/config";                          // FIRST: LangSmith + Groq keys must load before the other imports run
import { evaluate } from "langsmith/evaluation";
import { agent2Target } from "./target";
import { groundednessEvaluator } from "./groundedness";
import { relevanceEvaluator } from "./relevance";

// Both judges share the 120b tokens-per-minute limit, so wait before the second one
async function relevanceAfterPause(args: Parameters<typeof relevanceEvaluator>[0]) {
  await new Promise((resolve) => setTimeout(resolve, 60_000));
  return relevanceEvaluator(args);
}
async function main() {
  // LangSmith: for each dataset example → run target → pass outputs to each evaluator → upload as an experiment
  const results = await evaluate(agent2Target, {
    data: "sm60-groundedness",                   // dataset from G.1
    evaluators: [groundednessEvaluator, relevanceAfterPause],   // G.3 + R.4
    numRepetitions: 1,                                          // 1 while testing, back to 3 later       // G.3
    experimentPrefix: "agent2-groundedness",     // experiment name in LangSmith = prefix + random suffix
    description: "Is Agent 2's diary summary grounded in the retrieved diary?",
    maxConcurrency: 3,   
                        // one example at a time – Groq free-tier rate limits
    metadata: { 
      agent2Model: "openai/gpt-oss-20b", 
      judgeModel: "openai/gpt-oss-120b",
    agent2Prompt: "v2", 
  },
      
  });

  console.log(`Done – experiment: ${results.experimentName}`);
}

main().catch((err) => { console.error(err); process.exit(1); });