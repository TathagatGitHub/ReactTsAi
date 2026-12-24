import "dotenv/config";                          // FIRST: LangSmith + Groq keys must load before the other imports run
import { evaluate } from "langsmith/evaluation";
import { agent2Target } from "./target";
import { groundednessEvaluator } from "./groundedness";

async function main() {
  // LangSmith: for each dataset example → run target → pass outputs to each evaluator → upload as an experiment
  const results = await evaluate(agent2Target, {
    data: "sm60-groundedness",                   // dataset from G.1
    evaluators: [groundednessEvaluator],         // G.3
    experimentPrefix: "agent2-groundedness",     // experiment name in LangSmith = prefix + random suffix
    description: "Is Agent 2's diary summary grounded in the retrieved diary?",
    maxConcurrency: 1,   
    numRepetitions: 3,                        // one example at a time – Groq free-tier rate limits
    metadata: { 
      agent2Model: "openai/gpt-oss-20b", 
      judgeModel: "openai/gpt-oss-120b",
    agent2Prompt: "v2", 
  },
      
  });

  console.log(`Done – experiment: ${results.experimentName}`);
}

main().catch((err) => { console.error(err); process.exit(1); });