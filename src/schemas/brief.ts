import { z } from "zod";

export const BriefSchema = z.object({
  client: z.string().describe("Client / advertiser name"),
  campaignName: z.string().describe("Campaign name"),
  objective: z.string().describe("Main campaign objective, e.g. Awareness, Consideration, Conversions"),
  budget: z.number().nullable().describe("Total budget as a number without currency symbols; null if not stated"),
  flightStart: z.string().describe("Campaign start date as YYYY-MM-DD, or empty if not stated"),
  flightEnd: z.string().describe("Campaign end date as YYYY-MM-DD, or empty if not stated"),
  channels: z.array(z.string()).describe("Media channels/platforms, e.g. Meta, DV360, YouTube, Amazon"),
  targetAudience: z.string().describe("Target audience description"),
  geo: z.array(z.string()).describe("Target markets/locations"),
  kpis: z.array(z.string()).describe("KPIs, e.g. CPM, CTR, ROAS, CPA"),
});

// TypeScript type generated from the schema, so there's no duplicate definition
export type Brief = z.infer<typeof BriefSchema>;