import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { examGuideBanks } from "@/db/schema";

/** แมปหัวข้อสำนักงานอัยการสูงสุด (1-12) กับไฟล์ JSON / exam_guide_banks ที่มีอยู่ในโปรเจกต์ */
const OAG_TOPIC_TO_GUIDE_FILES: Record<number, string[]> = {
  2: ["prosecutor_officials_act_2553_amended.json"],
  3: ["correspondence_regulations.json"],
  4: ["procurement_reg_2560_exam_guide.json"],
  6: ["architecture_exam_guide.json"],
  7: ["surveying_exam_guide.json"],
  8: [
    "construction_design_exam_guide.json",
    "construction_drawing_exam_guide.json",
  ],
  9: ["cost_estimation_boq_exam_guide.json"],
  10: ["construction_laws_regulations_exam_guide.json"],
  11: [
    "building_construction_supervision_exam_guide.json",
    "road_construction_supervision_exam_guide.json",
    "public_utilities_exam_guide.json",
  ],
  12: ["civil_material_testing_exam_guide.json"],
};

const MAX_SNIPPET_PER_FILE = 1400;
const MAX_TOTAL_REFERENCE_CHARS = 3600;

function compactJsonDigest(raw: unknown, maxChars: number): string {
  try {
    const text =
      typeof raw === "string" ? raw : JSON.stringify(raw);
    if (text.length <= maxChars) {
      return text;
    }
    return `${text.slice(0, maxChars)}…`;
  } catch {
    return "";
  }
}

async function loadGuidePayload(fileName: string): Promise<string> {
  const slug = fileName.replace(/\.json$/i, "");
  // 1. ลองอ่านจากตาราง exam_guide_banks ในฐานข้อมูลก่อน
  try {
    const db = getDb();
    const [row] = await db
      .select({
        title: examGuideBanks.title,
        payload: examGuideBanks.payload,
      })
      .from(examGuideBanks)
      .where(inArray(examGuideBanks.slug, [slug, fileName]))
      .limit(1);
    if (row?.payload) {
      return `[${row.title}] ${compactJsonDigest(row.payload, MAX_SNIPPET_PER_FILE)}`;
    }
  } catch {
    /* fallback to local file */
  }

  // 2. Fallback: อ่านจากไฟล์ JSON ใน content/exam-bank/imported/
  try {
    const filePath = path.join(
      process.cwd(),
      "content",
      "exam-bank",
      "imported",
      fileName,
    );
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return `[${fileName}] ${compactJsonDigest(parsed, MAX_SNIPPET_PER_FILE)}`;
  } catch {
    return "";
  }
}

/**
 * ดึงเนื้อหาอ้างอิงจาก exam_guide_banks / content/exam-bank/imported/*.json
 * เฉพาะหัวข้อ (syllabus_item_id) ที่กำลังสร้างใน batch นั้นๆ เพื่อส่งให้ Gemini อ้างอิงจริง
 */
export async function buildOagReferenceBlockForTopics(
  syllabusItemIds: number[],
): Promise<string> {
  const fileNames = new Set<string>();
  for (const id of syllabusItemIds) {
    const mapped = OAG_TOPIC_TO_GUIDE_FILES[id];
    if (mapped) {
      for (const f of mapped) {
        fileNames.add(f);
      }
    }
  }

  if (fileNames.size === 0) {
    return "";
  }

  const snippets = await Promise.all(
    [...fileNames].map((f) => loadGuidePayload(f)),
  );
  const nonEmpty = snippets.filter((s) => s.length > 0);
  if (nonEmpty.length === 0) {
    return "";
  }

  let combined = nonEmpty.join("\n\n");
  if (combined.length > MAX_TOTAL_REFERENCE_CHARS) {
    combined = `${combined.slice(0, MAX_TOTAL_REFERENCE_CHARS)}…`;
  }

  return `<REFERENCE_KNOWLEDGE_BASE>\nใช้ข้อมูลอ้างอิงจริงจากคลังเอกสาร/JSON ของระบบด้านล่างนี้ประกอบการออกข้อสอบให้แม่นยำ (มาตรา ตัวเลข เกณฑ์มาตรฐาน):\n${combined}\n</REFERENCE_KNOWLEDGE_BASE>`;
}
