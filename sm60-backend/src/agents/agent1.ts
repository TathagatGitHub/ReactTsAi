import { GraphState } from "../graphState";
//import { parseFileTool } from "../tools/parseFileTool";
import { extractBrief } from "../tools/briefExtractTool";
import { pdfToText } from "../tools/pdfToText";

// Agent 1 – Brief specialist: brief text → structured brief (LLM)
// Agent 1 – Brief specialist: PDF → text (code) → structured brief (LLM)
export const agent1Node = async (state: typeof GraphState.State) => {
  const briefText = await pdfToText(state.briefFileBase64);
  const brief = await extractBrief(briefText);

  return {
    briefText,
    brief,
    agent1Result:
      `${brief.client} | ${brief.campaignName} | ${brief.objective} | ` +
      `Budget ${brief.budget ?? "not stated"} | ${brief.channels.join(", ")}`,
    currentStep: "agent1",
     briefFileBase64: "",   // PDF already parsed, so don't carry it to later nodes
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