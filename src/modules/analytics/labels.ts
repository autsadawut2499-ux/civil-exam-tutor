import type { SyllabusCategoryValue } from "@/modules/exam/question-meta";

export const SYLLABUS_CATEGORIES: SyllabusCategoryValue[] = [
  "agency_info",
  "civil_core",
  "central_law",
  "dept_law",
  "dept_reg",
];

export const SYLLABUS_CATEGORY_LABELS: Record<SyllabusCategoryValue, string> = {
  agency_info: "ข้อมูลหน่วยงาน",
  civil_core: "วิชาโยธาหลัก",
  central_law: "กฎหมายกลาง",
  dept_law: "กฎหมายเฉพาะกรม",
  dept_reg: "ระเบียบเฉพาะกรม",
};

export type ReadinessBand =
  | "low"
  | "fair"
  | "good"
  | "exam_ready";

export const READINESS_BAND_LABELS: Record<ReadinessBand, string> = {
  low: "พร้อมน้อย",
  fair: "พอใช้",
  good: "พร้อมลุย",
  exam_ready: "พร้อมสอบ",
};

export function readinessBandFromScore(score: number): ReadinessBand {
  if (score >= 80) {
    return "exam_ready";
  }
  if (score >= 60) {
    return "good";
  }
  if (score >= 40) {
    return "fair";
  }
  return "low";
}