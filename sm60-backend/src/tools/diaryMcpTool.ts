import { MCPAdapter } from "@langchain/mcp-adapters";
//import { tool, type StructuredToolInterface } from "@langchain/core/tools";
//import { z } from "zod";

//const MCP_URL = import.meta.env.VITE_MCP_URL;
const MCP_URL = process.env.MCP_URL;

// 1. Create the MCP adapter (Flow B – direct to our Azure Function MCP server)
//    D15 Option B: the client travels as an HTTP header, set by code for this run
export function createMcpClient(client: string) {
  return new MCPAdapter({
    prefixToolNameWithServerName: false, // keep the tool name exactly "search_client_diary"
    servers: {
      knowledge: {
        url: MCP_URL,                              // HTTP URL → Streamable HTTP
        headers: { "x-sm60-client": client },      // read by the MCP handler (B.3)
      },
    },
  });
}

// 2. Ask the server for its tools (tools/list) and pick ours
export async function getDiaryTool(mcp: MCPAdapter) {
  const tools = await mcp.listTools();
  const tool = tools.find((t) => t.name === "search_client_diary");
  if (!tool) {
    throw new Error("search_client_diary not found on the MCP server");
  }
  return tool;
}

// 3. Wrapper (D14): the LLM sees only `query`; code fixes `client` for this run
/*
export function wrapDiaryToolForClient(diaryTool: StructuredToolInterface, client: string) {
  return tool(
    async ({ query }) => {
      // Call the real MCP tool with the client set by code, not by the LLM
      const result = await diaryTool.invoke({ client, query });
      return typeof result === "string" ? result : JSON.stringify(result);
    },
    {
      name: "search_client_diary",
      description:
        "Search this client's campaign diary (past campaigns, results, preferences). " +
        "Provide keywords such as objective, channels, KPIs and markets.",
      schema: z.object({
        query: z.string().describe("Keywords to search the client's diary for"),
      }),
    }
  );
}
  */