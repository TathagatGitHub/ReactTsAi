// Settings from local.settings.json (server side – never sent to the browser)
import { app, arg, InvocationContext } from "@azure/functions";
const endpoint = process.env.SEARCH_ENDPOINT;
const indexName = process.env.SEARCH_INDEX;
const queryKey = process.env.SEARCH_QUERY_KEY;

// One result returned to the MCP client
type DiaryHit = {
  score: number;
  title: string;
  client: string;
  content: string;
};

// One raw document as Azure returns it
type RawHit = {
  "@search.score": number;
  title?: string;
  client?: string;
  content?: string;
};

// OData text value: wrap in quotes, double any ' inside (e.g. O'Brien → 'O''Brien')
function odataString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

// Search ONE client's diary
async function searchDiary(client: string, query: string, top: number): Promise<DiaryHit[]> {
  const url = `${endpoint}/indexes/${indexName}/docs/search?api-version=2024-07-01`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": queryKey ?? "",
    },
    body: JSON.stringify({
      search: query,
      searchMode: "any",
      queryType: "simple",
      filter: `client eq ${odataString(client)}`, // ← only this client's documents
      select: "title,client,content",
      top: top,
      count: true,
    }),
  });

  if (!response.ok) {
    throw new Error(`Search failed ${response.status}: ${await response.text()}`);
  }

  const data = (await response.json()) as { value: RawHit[] };

  return data.value.map((d) => ({
    score: d["@search.score"],
    title: d.title ?? "(no title)",
    client: d.client ?? "",
    content: d.content ?? "",
  }));
}
// How many diary documents to return (server constant – not a tool input)
const TOP = 3;

// MCP tool handler: runs when a client calls search_client_diary
export async function searchClientDiaryHandler(
  _toolArguments: unknown,
  context: InvocationContext
): Promise<string> {
  // TEMP (B.1): see what the MCP extension passes us — looking for HTTP headers
  //context.log("B.1 triggerMetadata:", JSON.stringify(context.triggerMetadata, null, 2));
  // 1. Read the tool inputs sent by the MCP client
  //const args = context.triggerMetadata.mcptoolargs as { client?: string; query?: string };

  // B.3: client comes from the x-sm60-client header (Option B); argument kept as fallback until B.5
const meta = context.triggerMetadata as {
  transport?: { properties?: { headers?: Record<string, string> } };
 // mcptoolargs?: { client?: string; query?: string; top?: number };
    mcptoolargs?: { query?: string };                          // client is no longer a tool argument
};
const headers = meta.transport?.properties?.headers ?? {};
const headerClient = Object.entries(headers)
  .find(([name]) => name.toLowerCase() === "x-sm60-client")?.[1];

//const client = (headerClient ?? meta.mcptoolargs?.client ?? "").trim();
const client = (headerClient ?? "").trim();   // ← remove fallback to tool argument
const query = (meta.mcptoolargs?.query ?? "").trim();   // ← add this
//context.log(`client source: ${headerClient ? "header" : "argument"}`);

  //const client = args?.client?.trim();
  //const query = args?.query?.trim();

  // 2. Validate (never search without a client filter)
 // if (!client) return JSON.stringify({ error: "client is required" });
  //if (!query) return JSON.stringify({ error: "query is required" });

  // 2. Validate (never search without a client filter)
  if (!client) return JSON.stringify({ error: "x-sm60-client header is required" });
  if (!query) return JSON.stringify({ error: "query is required" });

  try {
    // 3. Call the search helper (M.7)
    const hits = await searchDiary(client, query, TOP);
    context.log(`search_client_diary client="${client}" query="${query}" hits=${hits.length}`);

    // 4. Return the result to the MCP client as text (JSON)
    return JSON.stringify({ client, query, count: hits.length, hits });
  } catch (err) {
    context.error(err);
    return JSON.stringify({ error: String(err) });
  }
}

// Register the handler as an MCP tool
app.mcpTool("searchClientDiary", {
  toolName: "search_client_diary",
  description:
    "Search one client's campaign diary (past campaigns, results, preferences). " +
    "Returns the matching diary text for that client only. The client is set by the caller, not by this tool's arguments.",
  toolProperties: {
   // client: arg.string().describe("Exact client name. Set by the application, not by the model."),
    query: arg.string().describe("Keywords to search for, e.g. objective, channels, KPIs, markets."),
  },
  handler: searchClientDiaryHandler,
});
