import { jsonError } from "@/lib/http";

/** ข้อสอบ demo ถูกถอดออกแล้ว — ใช้ /exam?agency=... สร้างข้อสอบจาก syllabus แทน */
export async function POST() {
  return jsonError(
    "ข้อสอบ demo ถูกถอดออกแล้ว กรุณาสร้างข้อสอบจากแนวทางกรมแทน",
    410,
  );
}
