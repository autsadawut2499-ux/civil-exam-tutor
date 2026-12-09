import { listAgenciesGuidelineReadiness } from "@/modules/exam-guidelines/service";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    const agencies = await listAgenciesGuidelineReadiness();
    const withGuideline = agencies.filter((a) => a.hasGuideline).length;
    return jsonOk({
      message:
        "โครงสร้างพร้อมรับแนวทางการออกข้อสอบทีละกรม (ยังไม่สร้างข้อสอบอัตโนมัติ)",
      totalAgencies: agencies.length,
      agenciesWithGuideline: withGuideline,
      agencies,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}