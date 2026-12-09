import "server-only";

import { getDb } from "@/db";

import * as store from "./store";

export async function getAgencyExamGuidelineStatus(agencySlug: string) {
  return store.getAgencyExamGuidelineStatus(getDb(), agencySlug);
}

export async function upsertAgencyExamGuideline(
  agencySlug: string,
  input: unknown,
) {
  return store.upsertAgencyExamGuideline(getDb(), agencySlug, input);
}

export async function listAgenciesGuidelineReadiness() {
  return store.listAgenciesGuidelineReadiness(getDb());
}

export { loadAgencyExamGenerationContext } from "./generation-context";
export {
  buildAgencySyllabusItems,
  type AgencySyllabusItem,
  type SyllabusItemCategory,
} from "./syllabus";