import "server-only";

import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";

import { getDb } from "@/db";
import { questions } from "@/db/schema";

/** Normalize stem for duplicate comparison (exact + near-exact). */
export function stemFingerprint(stem: string): string {
  return stem
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/["""'']/g, "")
    .slice(0, 220);
}

export function isDuplicateStem(
  stem: string,
  existingFingerprints: Set<string>,
): boolean {
  const key = stemFingerprint(stem);
  if (!key) {
    return true;
  }
  if (existingFingerprints.has(key)) {
    return true;
  }
  // Near-duplicate: same first 100 chars already seen
  const prefix = key.slice(0, 100);
  for (const existing of existingFingerprints) {
    if (existing.slice(0, 100) === prefix) {
      return true;
    }
  }
  return false;
}

/** Load stems already in the central question bank for an agency (or subject). */
export async function loadBankStemFingerprints(options: {
  agencyId?: string | null;
  subjectId?: string | null;
  limit?: number;
}): Promise<Set<string>> {
  const db = getDb();
  const limit = options.limit ?? 800;
  const filters = [];
  if (options.agencyId) {
    filters.push(eq(questions.agencyId, options.agencyId));
  } else if (options.subjectId) {
    filters.push(eq(questions.subjectId, options.subjectId));
  } else {
    return new Set();
  }

  const rows = await db
    .select({ stem: questions.stem })
    .from(questions)
    .where(and(...filters, isNotNull(questions.stem)))
    .orderBy(desc(questions.createdAt))
    .limit(limit);

  return new Set(rows.map((r) => stemFingerprint(r.stem)));
}

const CENTRAL_BANK_TAG = "central_bank";

export function withCentralBankTag(tags: string[] | null | undefined): string[] {
  const next = [...(tags ?? [])];
  if (!next.includes(CENTRAL_BANK_TAG)) {
    next.push(CENTRAL_BANK_TAG);
  }
  return next;
}

/** Ensure questions used in a finished attempt stay tagged in the central bank. */
export async function ensureQuestionsTaggedInCentralBank(
  questionIds: string[],
): Promise<void> {
  if (questionIds.length === 0) {
    return;
  }
  const db = getDb();
  const unique = [...new Set(questionIds)];
  const rows = await db
    .select({ id: questions.id, tags: questions.tags })
    .from(questions)
    .where(inArray(questions.id, unique));

  const toUpdate = rows
    .map((row) => {
      const tags = withCentralBankTag(row.tags);
      if (JSON.stringify(tags) === JSON.stringify(row.tags ?? [])) {
        return null;
      }
      return { id: row.id, tags };
    })
    .filter((item): item is { id: string; tags: string[] } => item !== null);

  if (toUpdate.length === 0) {
    return;
  }

  await Promise.all(
    toUpdate.map((item) =>
      db
        .update(questions)
        .set({ tags: item.tags })
        .where(eq(questions.id, item.id)),
    ),
  );
}

/**
 * กระจายจำนวนข้อตามหัวข้อจริงใน syllabus (ลำดับเดิม, ไม่บังคับ 10 หัวข้อ)
 * ถ้าไม่ระบุ targetTopicCount จะใช้หัวข้อที่ไม่ซ้ำทั้งหมด
 */
export function planBalancedTopicRounds<
  T extends { syllabus_item_id: number },
>(
  syllabusItems: T[],
  totalCount: number,
  options?: {
    /** จำกัดจำนวนหัวข้อ (ไม่ระบุ = ใช้ครบทุกหัวข้อที่ไม่ซ้ำ) */
    targetTopicCount?: number;
    preferredIds?: number[];
  },
): Array<{ syllabus_item_id: number; count: number }> {
  if (syllabusItems.length === 0 || totalCount <= 0) {
    return [];
  }

  const preferred = new Set(options?.preferredIds ?? []);
  const uniqueInOrder: T[] = [];
  for (const item of syllabusItems) {
    if (
      !uniqueInOrder.some((p) => p.syllabus_item_id === item.syllabus_item_id)
    ) {
      uniqueInOrder.push(item);
    }
  }

  const preferredItems = uniqueInOrder.filter((s) =>
    preferred.has(s.syllabus_item_id),
  );
  const others = uniqueInOrder.filter(
    (s) => !preferred.has(s.syllabus_item_id),
  );
  const ordered = [...preferredItems, ...others];

  const limit =
    options?.targetTopicCount != null
      ? Math.min(Math.max(1, options.targetTopicCount), ordered.length)
      : ordered.length;
  const picked = ordered.slice(0, limit);

  const n = picked.length;
  if (n === 0) {
    return [];
  }

  // ถ้าข้อน้อยกว่าหัวข้อ: ให้หัวข้อแรกๆ คนละ 1 ข้อ (ผลรวม = totalCount พอดี)
  if (totalCount < n) {
    return picked.slice(0, totalCount).map((item) => ({
      syllabus_item_id: item.syllabus_item_id,
      count: 1,
    }));
  }

  // เฉลี่ยลงตัว + เศษทีละ +1 จากหัวข้อต้นลำดับ → ผลรวมเท่า totalCount เสมอ
  const base = Math.floor(totalCount / n);
  let rem = totalCount - base * n;
  return picked.map((item) => {
    const extra = rem > 0 ? 1 : 0;
    if (rem > 0) {
      rem -= 1;
    }
    return {
      syllabus_item_id: item.syllabus_item_id,
      count: base + extra,
    };
  });
}

export type TopicRoundFocus = {
  syllabus_item_id: number;
  count: number;
};

/**
 * รวมหลายหัวข้อเข้าหนึ่งรอบ AI จนใกล้ batchSize
 * ลดจำนวนรอบเรียกโมเดลเมื่อแผนกระจายหัวข้อละ 1–2 ข้อ
 */
export function chunkTopicPlanIntoBatches(
  plan: TopicRoundFocus[],
  batchSize: number,
): TopicRoundFocus[][] {
  const size = Math.max(1, batchSize);
  const chunks: TopicRoundFocus[][] = [];
  let current: TopicRoundFocus[] = [];
  let currentSum = 0;

  for (const item of plan) {
    let left = item.count;
    while (left > 0) {
      if (currentSum >= size) {
        chunks.push(current);
        current = [];
        currentSum = 0;
      }
      const take = Math.min(left, size - currentSum);
      current.push({
        syllabus_item_id: item.syllabus_item_id,
        count: take,
      });
      currentSum += take;
      left -= take;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}
