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
  humanDecision: Annotation<string>,   
    groundednessScore: Annotation<number | null>,   // G.7: 0–1; null = check failed
  ungroundedClaims: Annotation<string[]>,         // G.7: claims the judge could not verify
  groundednessFlag: Annotation<boolean>,          // G.7: true = below threshold → ⚠️     // "approved" | "rejected" | ""

  relevanceScore: Annotation<number | null>,      // R.7: 0–1; null = not checked
  irrelevantStatements: Annotation<string[]>,     // R.7: statements that don't help plan this campaign
  relevanceFlag: Annotation<boolean>,             // R.7: true = below threshold → ⚠️
  
  feedback: Annotation<string>,                   // W.1: planner's note when sending Agent 2's answer back
  // every feedback note, oldest first
  feedbackHistory: Annotation<string[]>({
    reducer: (existing, incoming) => existing.concat(incoming),
    default: () => [],
  }),
});