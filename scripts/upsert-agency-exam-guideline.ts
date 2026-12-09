import { readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "dotenv";
import { z } from "zod";

import { closeScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const fileInputSchema = z.object({
  agencySlug: z.string().min(1),
  title: z.string().min(1),
  guidelinesMarkdown: z.string().optional(),
  guidelinesPayload: z.record(z.string(), z.unknown()).optional(),
  aiSystemPrompt: z.string().optional(),
  sourceNotes: z.string().optional(),
  sections: z
    .array(
      z.object({
        sectionKey: z.string(),
        sortOrder: z.number().optional(),
        title: z.string(),
        bodyMarkdown: z.string(),
        bodyPayload: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .optional(),
  publish: z.boolean().optional(),
});

async function main() {
  const filePath = path.resolve(process.argv[2] || "");
  if (!filePath) {
    throw new Error(
      "Usage: npx tsx scripts/upsert-agency-exam-guideline.ts <path-to-json>",
    );
  }
  const raw = JSON.parse(await readFile(filePath, "utf8"));
  const input = fileInputSchema.parse(raw);
  const { agencySlug, ...body } = input;

  const { upsertAgencyExamGuidelineFromScript } = await import(
    "../src/modules/exam-guidelines/script-upsert"
  );
  const result = await upsertAgencyExamGuidelineFromScript(agencySlug, body);
  console.log(
    `บันทึกแนวทางกรม ${result.agency.title} (${result.agency.slug}) — revision ${result.draft?.revisionNo ?? result.published?.revisionNo}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());