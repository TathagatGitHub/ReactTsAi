import "dotenv/config";   // FIRST: the Groq key must load before relevance.ts
import { readFileSync } from "node:fs";
import type { Brief } from "../schemas/brief";
import { scoreRelevance } from "./relevance";

const brief = JSON.parse(
  readFileSync("src/evals/data/summitTrail.brief.json", "utf8")
) as Brief;

const answer = `
- Meta CPM was $99.00 in a past campaign.
- The client requires that news and political inventory is excluded.
- No conversion data was found for YouTube.
- The client's head office moved to a new building in 2022.
- The client's 2023 holiday party had 120 guests.
- The client's account manager enjoys sailing.
`;

console.log(await scoreRelevance(answer, brief));