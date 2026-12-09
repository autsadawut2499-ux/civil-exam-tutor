import "server-only";

/**
 * ข้อสอบ demo ถูกถอดออกแล้ว — ไม่ seed และไม่สร้างชุดจำลองใหม่
 * เส้นทางสร้างข้อสอบจริง: /exam?agency=... + แนวทางกรม (syllabus)
 */

function demoDisabled(agencySlug?: string): never {
  throw new Error(
    agencySlug
      ? `ข้อสอบ demo ถูกถอดออกแล้ว (agency=${agencySlug}) — ใช้แนวทางกรม + สร้างข้อสอบจาก syllabus แทน`
      : "ข้อสอบ demo ถูกถอดออกแล้ว — ใช้แนวทางกรม + สร้างข้อสอบจาก syllabus แทน",
  );
}

export async function ensureAgencyDemoExamSet(agencySlug: string) {
  return demoDisabled(agencySlug);
}

export async function ensureAllAgencyDemoExamSets() {
  return demoDisabled();
}

export async function startAgencyDemoExam(input: {
  agencySlug: string;
  sessionId: string;
}) {
  return demoDisabled(input.agencySlug);
}
