import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

import { agencies, examGuideBanks } from "../src/db/schema";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";
import {
  EXAM_BANK_FILES,
  EXAM_BANK_GROUP_LABELS,
  type ContentBankGroup,
} from "../src/modules/exam-bank/catalog";
import { countBankItems, parseExamBankFile } from "../src/modules/exam-bank/parse-json";

config({ path: [".env.local", ".env"] });

const DEFAULT_SOURCE_DIR = path.join(
  process.env.USERPROFILE || "",
  "Documents",
  "exam_bank",
);

async function main() {
  const sourceDir = process.argv[2] || process.env.EXAM_BANK_DIR || DEFAULT_SOURCE_DIR;
  const archiveDir = path.join(process.cwd(), "content", "exam-bank", "imported");
  await mkdir(archiveDir, { recursive: true });

  const db = getScriptDb();
  const summary: Record<ContentBankGroup, string[]> = {
    professional_trade: [],
    law_regulations: [],
    agency_specific: [],
  };

  const agencyRows = await db.select().from(agencies);
  const agencyBySlug = new Map(agencyRows.map((a) => [a.slug, a.id]));

  for (const def of EXAM_BANK_FILES) {
    const sourcePath = path.join(sourceDir, def.fileName);
    const raw = await readFile(sourcePath, "utf8");
    const records = parseExamBankFile(raw);
    const itemCount = countBankItems(records);

    let agencyId: string | null = null;
    if (def.agencySlug) {
      agencyId = agencyBySlug.get(def.agencySlug) ?? null;
      if (!agencyId) {
        throw new Error(
          `Agency ${def.agencySlug} not found — run npm run db:seed-agencies first`,
        );
      }
    }

    const archivePath = path.join(archiveDir, def.fileName);
    await copyFile(sourcePath, archivePath);

    const existing = await db
      .select()
      .from(examGuideBanks)
      .where(eq(examGuideBanks.slug, def.slug))
      .limit(1);

    const values = {
      slug: def.slug,
      title: def.title,
      bankGroup: def.bankGroup,
      agencyId,
      sourceFileName: def.fileName,
      sourcePath,
      itemCount,
      payload: records,
      updatedAt: new Date(),
    };

    if (existing[0]) {
      await db
        .update(examGuideBanks)
        .set(values)
        .where(eq(examGuideBanks.id, existing[0].id));
    } else {
      await db.insert(examGuideBanks).values(values);
    }

    summary[def.bankGroup].push(`${def.title} (${def.fileName}) — ${itemCount} รายการ`);
  }

  console.log("\n=== สรุปการนำเข้า exam_guide_banks ===\n");
  for (const group of [
    "professional_trade",
    "law_regulations",
    "agency_specific",
  ] as const) {
    console.log(EXAM_BANK_GROUP_LABELS[group]);
    console.log(`  จำนวนไฟล์: ${summary[group].length}`);
    for (const line of summary[group]) {
      console.log(`  - ${line}`);
    }
    console.log("");
  }

  const oagCount = summary.agency_specific.length;
  console.log(
    `รวมทั้งหมด ${EXAM_BANK_FILES.length} ไฟล์ → วิชาชีพ ${summary.professional_trade.length} · กฎหมาย/ระเบียบ ${summary.law_regulations.length} · อัยการ (oag) ${oagCount}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());