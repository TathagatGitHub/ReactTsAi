import { GraphState } from "../graphState";
import { scoreRelevance } from "../evals/relevance";

export const RELEVANCE_THRESHOLD = 0.75;   // same starting point as groundedness

// Runs after groundednessCheck: does Agent 2's answer help plan this campaign?
export const relevanceCheckNode = async (state: typeof GraphState.State) => {
  try {
    const r = await scoreRelevance(state.agent2Result ?? "", state.brief);
    const flag = r.score !== null && r.score < RELEVANCE_THRESHOLD;

    console.log(`Relevance ${r.relevant}/${r.total} flag=${flag}`);
    return {
      relevanceScore: r.score,
      irrelevantStatements: r.irrelevant,
      relevanceFlag: flag,
    };
  } catch (error) {
    // A judge failure must never block the planner
    console.error("Relevance check failed:", error);
    return { relevanceScore: null, irrelevantStatements: [], relevanceFlag: false };
  }
};