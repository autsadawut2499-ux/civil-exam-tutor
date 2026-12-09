import { getScriptDb } from "@/db/script-db";

import * as store from "./store";

export async function upsertAgencyExamGuidelineFromScript(
  agencySlug: string,
  body: unknown,
) {
  return store.upsertAgencyExamGuideline(getScriptDb(), agencySlug, body);
}