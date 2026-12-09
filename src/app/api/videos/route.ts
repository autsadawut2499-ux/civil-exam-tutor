import { jsonError } from "@/lib/http";

/** @deprecated ใช้ GET /api/agencies/[slug]/videos แทน */
export async function GET() {
  return jsonError(
    "เลือกกรมก่อน — เรียก /api/agencies/{slug}/videos",
    410,
  );
}