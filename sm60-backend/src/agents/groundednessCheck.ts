import { GraphState } from "../graphState";
import { scoreGroundedness } from "../evals/groundedness";   // same evaluator as offline (D20)

export const GROUNDEDNESS_THRESHOLD = 0.75;                  // below this → ⚠️ for the planner

// Runs after agent2, before the approval2 pause: grades Agent 2's answer against the diary it retrieved
export const groundednessCheckNode = async (state: typeof GraphState.State) => {
  try {
    const r = await scoreGroundedness(state.agent2Result ?? "", state.ragContext ?? "");
    const ungrounded = [...r.ungrounded, ...r.rejected];     // both mean "not verified in the diary"
    const flag = r.score < GROUNDEDNESS_THRESHOLD;

    console.log(`Groundedness ${Math.round(r.score * 100)}% (${r.grounded.length}/${r.total}) flag=${flag}`);
    return { groundednessScore: r.score, ungroundedClaims: ungrounded, groundednessFlag: flag };
  } catch (error) {
    // Judge failed (e.g. Groq 429): don't block the campaign – show "not checked"
    console.error("Groundedness check failed – not blocking:", error);
    return { groundednessScore: null, ungroundedClaims: [], groundednessFlag: false };
  }
};