/** สำรองคำตอบร่างฝั่งเครื่อง — ชั้นเสริมเมื่อออกจากหน้า/รีเรช */

export type ExamDraftSnapshot = {
  attemptId: string;
  setId?: string;
  answers: Record<string, string | null>;
  times: Record<string, number>;
  activeQuestionId: string | null;
  updatedAt: number;
};

const PREFIX = "civil-exam-draft:";

function key(attemptId: string) {
  return `${PREFIX}${attemptId}`;
}

export function readExamDraft(attemptId: string): ExamDraftSnapshot | null {
  if (typeof window === "undefined" || !attemptId) {
    return null;
  }
  try {
    const raw = localStorage.getItem(key(attemptId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as ExamDraftSnapshot;
    if (!parsed || parsed.attemptId !== attemptId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeExamDraft(snapshot: ExamDraftSnapshot) {
  if (typeof window === "undefined" || !snapshot.attemptId) {
    return;
  }
  try {
    localStorage.setItem(
      key(snapshot.attemptId),
      JSON.stringify({ ...snapshot, updatedAt: Date.now() }),
    );
  } catch {
    // quota / private mode — ไม่บล็อกการทำข้อสอบ
  }
}

export function clearExamDraft(attemptId: string) {
  if (typeof window === "undefined" || !attemptId) {
    return;
  }
  try {
    localStorage.removeItem(key(attemptId));
  } catch {
    // ignore
  }
}

/**
 * รวมคำตอบตอน resume: เริ่มจาก DB แล้วทับด้วย local draft เมื่อมีค่า
 * (local ถูกเขียนทุกครั้งที่เลือกคำตอบ — เป็น intent ล่าสุดถ้า API ยังไม่ทัน)
 */
export function mergeAnswersWithDraft(
  server: Record<string, string | null | undefined>,
  draft: ExamDraftSnapshot | null,
): Record<string, string | null> {
  const next: Record<string, string | null> = {};
  for (const [id, value] of Object.entries(server)) {
    next[id] = value ?? null;
  }
  if (!draft?.answers) {
    return next;
  }
  for (const [id, value] of Object.entries(draft.answers)) {
    if (value != null && value !== "") {
      next[id] = value;
    }
  }
  return next;
}

export function mergeTimesWithDraft(
  server: Record<string, number | null | undefined> | undefined,
  draft: ExamDraftSnapshot | null,
): Record<string, number> {
  const next: Record<string, number> = {};
  if (server) {
    for (const [id, value] of Object.entries(server)) {
      if (typeof value === "number" && value > 0) {
        next[id] = value;
      }
    }
  }
  if (draft?.times) {
    for (const [id, value] of Object.entries(draft.times)) {
      if (typeof value === "number" && value > 0) {
        next[id] = Math.max(next[id] ?? 0, value);
      }
    }
  }
  return next;
}
