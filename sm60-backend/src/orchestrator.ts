import { StateGraph, START, END, MemorySaver, interrupt } from "@langchain/langgraph";
import { GraphState } from "./graphState";
import { agent1Node } from "./agents/agent1";
import { agent2Node } from "./agents/agent2";
import { groundednessCheckNode } from "./agents/groundednessCheck";
import { relevanceCheckNode } from "./agents/relevanceCheck";
// Node 1: placeholder for Agent 1 (no AI yet)
/*
const agent1Node = async (state: typeof GraphState.State) => {
  return {
    agent1Result: `Agent 1 received: ${state.userPrompt}`,
    currentStep: "agent1",
  };
};
*/

type Approval2Answer = {
  decision: "approved" | "rejected" | "revise";
  feedback?: string;
};
// Node 2: Human approval for Agent 1 (pauses the graph)
const approval1Node = async (state: typeof GraphState.State) => {
  /*
    const decision = interrupt({
    question: "Do you approve Agent 1's result?",
    agent1Result: state.agent1Result,
  });

  return { humanDecision: decision as string };
  */
 return {
    currentStep: state.humanDecision === "approved" ? "agent2" : "stopped",
  };
};

// Approval 2: runs AFTER the human reviews Agent 2's RAG result
const approval2Node = async (state: typeof GraphState.State) => {
  /*
  return {
    currentStep: state.humanDecision === "approved" ? "agent3" : "stopped",
  };
*/
 // Pauses here. On resume, the human's answer comes back into `answer`.
  const answer = interrupt({
    question: "Approve Agent 2's result?",
    groundednessScore: state.groundednessScore,
    relevanceScore: state.relevanceScore,
  }) as Approval2Answer;

  const nextStep = {
    approved: "agent3",
    rejected: "stopped",
    revise: "agent2",
  }[answer.decision];

  return {
    humanDecision: answer.decision,
    feedback: answer.decision === "revise" ? answer.feedback ?? "" : "",
    // send only the NEW note; the reducer adds it to the list
    feedbackHistory:
      answer.decision === "revise" && answer.feedback ? [answer.feedback] : [],
    currentStep: nextStep,
  };
};

// Build the graph: START → agent1 → END
// Build the graph:
// START → agent1 → ⏸ approval1 → (approved) agent2 → ⏸ approval2 → END
//                               → (rejected) END
const graph = new StateGraph(GraphState)
  .addNode("agent1", agent1Node)
  .addNode("approval1", approval1Node)
  .addNode("agent2", agent2Node)
  .addNode("approval2", approval2Node)
  .addNode("groundednessCheck", groundednessCheckNode)
  .addNode("relevanceCheck", relevanceCheckNode)
  .addEdge(START, "agent1")
  .addEdge("agent1", "approval1")
  .addConditionalEdges(
    "approval1",
    (state) => (state.currentStep === "agent2" ? "agent2" : END),
    ["agent2", END]
  )
  //.addEdge("agent2", "approval2")
  .addEdge("agent2", "groundednessCheck")
  .addEdge("groundednessCheck", "relevanceCheck")         // R.7
  .addEdge("relevanceCheck", "approval2")                 // R.7
    // W.3: revise → back to agent2 (then both checks and the approval2 pause again)
  .addConditionalEdges(
    "approval2",
    (state) => (state.currentStep === "agent2" ? "agent2" : END),
    ["agent2", END]
  );

const checkpointer = new MemorySaver();

export const orchestrator = graph.compile({
  checkpointer,
  //interruptBefore: ["approval1", "approval2"],
  // agent1: wait for the PDF upload; approval1/2: wait for the human decision
  //interruptBefore: ["agent1", "approval1", "approval2"],
  interruptBefore: ["agent1", "approval1"],
});