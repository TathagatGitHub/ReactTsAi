import "dotenv/config";                       // loads LANGSMITH_* (key, endpoint) from .env
import { readFileSync } from "node:fs";
import { Client } from "langsmith";
import type { Brief } from "../schemas/brief";

const DATASET_NAME = "sm60-groundedness";
const ls = new Client();                      // "ls" so it doesn't clash with the business word "client"

async function main() {
  // 1. Load the approved brief saved in G.1.1
  const brief = JSON.parse(
    readFileSync(new URL("./data/summitTrail.brief.json", import.meta.url), "utf8")
  ) as Brief;

  // 2. Create the dataset once (safe to rerun)
  if (await ls.hasDataset({ datasetName: DATASET_NAME })) {
    console.log(`Dataset "${DATASET_NAME}" already exists – nothing to do`);
    return;
  }
  const dataset = await ls.createDataset(DATASET_NAME, {
    description: "Approved SM60 briefs used to check Agent 2's answer is grounded in the client diary",
  });

  // 3. One example = one input for Agent 2. No expected output needed:
  //    groundedness compares the answer with the diary, not with a "right answer"
  await ls.createExamples([
    { dataset_id: dataset.id, inputs: { brief }, metadata: { client: brief.client } },
  ]);

  console.log(`Created "${DATASET_NAME}" with 1 example (${brief.client})`);
}

main().catch((err) => { console.error(err); process.exit(1); });