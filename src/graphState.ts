import { Annotation } from "@langchain/langgraph";
import type { Brief } from "./schemas/brief";
export const GraphState = Annotation.Root({
  // Original user request
  userPrompt: Annotation<string>,

  // File related (Agent 1)
  fileContent: Annotation<string>,
  parsedResult: Annotation<string>,

  // Results from each agent
  agent1Result: Annotation<string>,
  agent2Result: Annotation<string>,
  agent3Result: Annotation<string>,
    // From Agent 1 (campaign brief)
  briefFileBase64: Annotation<string>,   // uploaded PDF as base64 text
  briefText: Annotation<string>,   // raw text extracted from the PDF
  brief: Annotation<Brief>,        // structured brief extracted by the LLM

    // From Agent 1 (job description)
  jdTitle: Annotation<string>,
  jdSkills: Annotation<string[]>,

  // From Agent 2 (RAG search + quality metric)
  ragSource: Annotation<string>,        // title of the best-matching resume
  ragContext: Annotation<string>,       // resume text returned by Azure AI Search
  ragScore: Annotation<number>,         // BM25 score of the top result
  matchedSkills: Annotation<string[]>,
  missingSkills: Annotation<string[]>,
  coveragePercent: Annotation<number>,
  
  // Human-in-the-loop control
  currentStep: Annotation<string>,          // "agent1" | "agent2" | "agent3" | "finished"
  humanDecision: Annotation<string>,        // "approved" | "rejected" | ""
  
  groundednessScore: Annotation<number | null>,   // G.7: 0–1 share of Agent 2's claims backed by the diary; null = check failed
  ungroundedClaims: Annotation<string[]>,         // G.7: claims the judge could not verify (shown to the planner)
  groundednessFlag: Annotation<boolean>,          // G.7: true when score < threshold → ⚠️ on the Agent 2 page
});