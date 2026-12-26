import { GraphState } from "../graphState";
//import { searchResume } from "../tools/resumeSearch";
import { computeCoverage, THRESHOLD } from "../tools/skillCoverage";
import { checkMissingSkills } from "../tools/llmSkillCheck";
import type { Brief } from "../schemas/brief";
import { ChatOpenAI } from "@langchain/openai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
//import { createMcpClient, getDiaryTool, wrapDiaryToolForClient } from "../tools/diaryMcpTool";
import { createMcpClient, getDiaryTool } from "../tools/diaryMcpTool";

// Temporary defaults until Agent 1 extracts these from the JD PDF
const DEFAULT_TITLE = "Director Software Engineering";
const DEFAULT_SKILLS = ["Azure", "React", "TypeScript", "LangGraph", ".NET", "C#", "Kubernetes"];

// LLM for Agent 2's ReAct agent (Groq; switch baseURL + key to APIM later – D10)
const agent2Model = new ChatOpenAI({
  model: "openai/gpt-oss-20b",
  //apiKey: import.meta.env.VITE_GROQ_API_KEY,
  apiKey: process.env.GROQ_API_KEY,
  configuration: { baseURL: "https://api.groq.com/openai/v1" },
  temperature: 0,
  maxTokens: 3000,
  //reasoning: { effort: "low" }, 
  modelKwargs: { reasoning_effort: "low" },   // sent to Groq as is
});
/*
// System prompt (fixed instructions for the ReAct agent)
const AGENT2_SYSTEM_PROMPT =
  "You are the SM60 knowledge agent. Always call search_client_diary first to retrieve this client's diary. " +
  "Then summarize only what the diary says that is relevant to the brief: past results on the brief's channels, " +
  "KPIs and markets, and standing client preferences. Cite the diary title for each point. " +
  "If the diary has nothing on an item, say so. Never invent facts.";
*/
  // System prompt v2 (G.5): numbers must stay with their channel/campaign/market (fixes misattribution found by groundedness eval)
const AGENT2_SYSTEM_PROMPT =
  "You are the SM60 knowledge agent. Always call search_client_diary first to retrieve this client's diary. " +
  "Then summarize only what the diary says that is relevant to the brief: past results on the brief's channels, " +
  "KPIs and markets, and standing client preferences.\n" +
  "Rules for every number:\n" +
  "- Copy the number exactly as written in the diary.\n" +
  "- Keep it with the same channel, campaign and market the diary puts it with. Never move a metric to another channel.\n" +
  "- Write each result as: Campaign — Channel — Metric value.\n" +
  "Cite the diary title for each point. If the diary has nothing on an item, say so. " +
  "Never invent facts, and never present details from the brief as diary facts.";

// Turn the approved brief into the user message for Agent 2's ReAct agent
function buildDiaryRequest(brief: Brief): string {
  return [
    `Client: ${brief.client}`,
    `Campaign: ${brief.campaignName}`,
    `Objective: ${brief.objective}`,
    `Channels: ${brief.channels.join(", ")}`,
    `KPIs: ${brief.kpis.join(", ")}`,
    `Markets: ${brief.geo.join(", ")}`,
    `Audience: ${brief.targetAudience}`,
    "",
    "Find this client's past campaign history relevant to this brief: what worked on these channels, " +
      "results on these KPIs, experience in these markets, and any standing client preferences.",
  ].join("\n");
}
/*
// Agent 2 – RAG specialist: retrieve resume context + measure quality
export const agent2Node = async (state: typeof GraphState.State) => {
  const title = state.jdTitle || DEFAULT_TITLE;
  const skills = state.jdSkills?.length ? state.jdSkills : DEFAULT_SKILLS;

  // 1. Build the search query
  const query = `${title} ${skills.join(" ")}`;

  // 2. Retrieve (the "R" in RAG)
 const hits = await searchResume(query);

  if (hits.length === 0) {
    return {
      jdTitle: title,
      jdSkills: skills,
      agent2Result: "No matching resume found in the index.",
      coveragePercent: 0,
      currentStep: "agent2",
    };
  }

  const top = hits[0];

  // 3. Measure context quality (code check only for now)
  //const coverage = computeCoverage(skills, top.content);

  const coverage = computeCoverage(skills, top.content);
  
  const matched = [...coverage.matched];
  let missing = [...coverage.missing];
  const evidenceNotes: string[] = [];


  // 3. LLM check — only for skills code could not find
  if (missing.length > 0) {
    try {
      const judged = await checkMissingSkills(missing, top.content);
      console.log("LLM judge output:", judged);

      const resumeText = top.content.toLowerCase();

      for (const r of judged) {
        // 4. Verify the evidence really exists in the resume (anti-hallucination)
        const evidenceIsReal =
          r.covered && r.evidence.trim() !== "" && resumeText.includes(r.evidence.toLowerCase());

        if (evidenceIsReal) {
          matched.push(r.skill);
          missing = missing.filter((s) => s !== r.skill);
          evidenceNotes.push(`${r.skill} ≈ "${r.evidence}" (LLM)`);
        } else if (r.covered) {
          evidenceNotes.push(`${r.skill}: LLM claimed covered but evidence not found — rejected`);
        }
      }
    } catch (error) {
      // If the LLM fails (e.g. 429 rate limit), keep the code-only result
      console.error("LLM judge failed, using code result only:", error);
      evidenceNotes.push("LLM check skipped (error)");
    }
  }

  // 5. Final metric
  const percent = Math.round((matched.length / skills.length) * 100);
  const isGood = percent >= THRESHOLD;

return {
    jdTitle: title,
    jdSkills: skills,
    ragSource: top.fileName,
    ragContext: top.content,
    ragScore: top.score,
    matchedSkills: matched,
    missingSkills: missing,
    coveragePercent: percent,
    agent2Result:
      `${top.fileName} | BM25 ${top.score.toFixed(2)} | ` +
      `Coverage ${percent}% ${isGood ? "✅ Good" : "❌ Weak"} | ` +
      `Missing: ${missing.join(", ") || "none"}` +
      (evidenceNotes.length ? ` | ${evidenceNotes.join(" ; ")}` : ""),
    currentStep: "agent2",
  };
};

*/
export const agent2Node = async (state: typeof GraphState.State) => {
    const brief = state.brief;
  const mcp = createMcpClient(brief.client);   // D15 Option B: client sent as x-sm60-client header

  try {
    // 1. Load the MCP tool as-is: the server takes the client from the header, not from the LLM
    const diaryTool = await getDiaryTool(mcp);
  //  const clientDiaryTool = wrapDiaryToolForClient(diaryTool, brief.client);

    // 2. ReAct agent (D6): the LLM decides when to call the tool and writes the query
    const agent = createReactAgent({
      llm: agent2Model,
      //tools: [clientDiaryTool],
      tools: [diaryTool],
      prompt: AGENT2_SYSTEM_PROMPT,
    });
/*
    // 3. Run it with the user message built from the brief
    const result = await agent.invoke({
      messages: [{ role: "user", content: buildDiaryRequest(brief) }],
    });*/

          // 3. Build the user message: brief only, or brief + previous answer + feedback on a redo (W.2)
    const isRework = state.humanDecision === "revise" && !!state.feedback?.trim();
    // all notes, numbered, oldest first
    const allNotes = (state.feedbackHistory ?? [])
      .map((note, i) => `${i + 1}. ${note}`)
      .join("\n");
 
      const request = isRework
      ? [
          buildDiaryRequest(brief),
          "",
          "YOUR PREVIOUS ANSWER:",
          state.agent2Result,
          "",
          "PLANNER FEEDBACK (all notes, oldest first):",
          allNotes,
          "",
          "Search the diary again, then rewrite your answer. " +
            "The new answer must follow ALL the notes above, including the older ones. " +
            "If two notes conflict, follow the latest one. Keep everything else from your previous answer. " +
            "If a note conflicts with the diary, keep the diary's facts and say so.",
        ].join("\n")
      : buildDiaryRequest(brief);
    if (isRework) console.log(`Agent 2 rework, all notes:\n${allNotes}`);

    const result = await agent.invoke({
      messages: [{ role: "user", content: request }],
    });
    // 4. Agent 2's answer = the last message
    const last = result.messages[result.messages.length - 1];
    const answer = typeof last.content === "string" ? last.content : JSON.stringify(last.content);

    // 5. Retrieved diary docs = output of the tool call(s)
    type Hit = { title: string; score: number; content: string };
    const hits: Hit[] = [];
    for (const m of result.messages) {
      if (m.getType() !== "tool") continue;
      try {
        let parsed = JSON.parse(String(m.content));
        if (Array.isArray(parsed) && parsed[0]?.text) parsed = JSON.parse(parsed[0].text);
        hits.push(...(parsed.hits ?? []));
      } catch {
        // tool output was not JSON – ignore
      }
    }
/*
    return {
      
      ragSource: hits.map((h) => h.title).join(", ") || "no diary found",
      ragContext: hits.map((h) => h.content).join("\n\n---\n\n"),
      ragScore: hits[0]?.score ?? 0,
      agent2Result: answer,
      currentStep: "agent2",
      
    };
    */
       // 6. Coverage check (D9): which brief items does the retrieved diary cover?
    const diaryText = hits.map((h) => h.content).join("\n\n");
    const items = [...brief.channels, ...brief.kpis, ...brief.geo];

    // 6a. Code: exact matches
    const coverage = computeCoverage(items, diaryText);
    const matched = [...coverage.matched];
    let missing = [...coverage.missing];
    const evidenceNotes: string[] = [];

    // 6b. LLM judge: only for items code could not find
    if (missing.length > 0 && diaryText) {
      try {
        const judged = await checkMissingSkills(missing, diaryText);
        const lowerText = diaryText.toLowerCase();
        for (const r of judged) {
          // 6c. Code verifies the judge's evidence really exists in the diary
          const evidenceIsReal =
            r.covered && r.evidence.trim() !== "" && lowerText.includes(r.evidence.toLowerCase());
          if (evidenceIsReal) {
            matched.push(r.skill);
            missing = missing.filter((s) => s !== r.skill);
            evidenceNotes.push(`${r.skill} ≈ "${r.evidence}" (LLM, verified)`);
          } else if (r.covered) {
            evidenceNotes.push(`${r.skill}: LLM claimed covered but evidence not found – rejected`);
          }
        }
      } catch (error) {
        console.error("Coverage judge failed, using code result only:", error);
        evidenceNotes.push("LLM check skipped (error)");
      }
    }

    const percent = items.length ? Math.round((matched.length / items.length) * 100) : 0;
    console.log(`Coverage ${percent}% | missing: ${missing.join(", ") || "none"} | ${evidenceNotes.join(" ; ")}`);

    return {
      ragSource: hits.map((h) => h.title).join(", ") || "no diary found",
      ragContext: hits.map((h) => h.content).join("\n\n---\n\n"),
      ragScore: hits[0]?.score ?? 0,
      matchedSkills: matched,
      missingSkills: missing,
      coveragePercent: percent,
      agent2Result: answer,
      currentStep: "agent2",
    };
  } finally {
    // Always close the MCP connection, even if something failed
    await mcp.close();
  }
};