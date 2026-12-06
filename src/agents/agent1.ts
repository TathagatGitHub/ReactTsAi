import { GraphState } from "../graphState";
//import { parseFileTool } from "../tools/parseFileTool";
import { extractBrief } from "../tools/briefExtractTool";

// Agent 1 – Brief specialist: brief text → structured brief (LLM)
export const agent1Node = async (state: typeof GraphState.State) => {
  const brief = await extractBrief(state.briefText ?? "");

  return {
    brief,
    agent1Result:
      `${brief.client} | ${brief.campaignName} | ${brief.objective} | ` +
      `Budget ${brief.budget ?? "not stated"} | ${brief.channels.join(", ")}`,
    currentStep: "agent1",
  };
};
/*
// Agent 1 – File parsing specialist (tool only, no LLM yet)
export const agent1Node = async (state: typeof GraphState.State) => {
  const parsed = await parseFileTool.invoke({
    fileContent: state.fileContent ?? "",
  });

  return {
    parsedResult: parsed,
    agent1Result: `Agent 1 parsed the file → ${parsed}`,
    currentStep: "agent1",
  };
};*/