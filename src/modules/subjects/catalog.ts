/** ฝั่งวิชาชีพงานโยธา — ยังไม่รวมกฎหมาย/ระเบียบราชการ */
export const PROFESSIONAL_CIVIL_TRACK_SLUG = "professional-civil" as const;

export type ProfessionalSubjectSlug =
  | "mechanics-materials"
  | "construction-surveying"
  | "construction-drawing"
  | "materials-concrete-technology"
  | "structural-design"
  | "soil-mechanics-foundations"
  | "construction-methods"
  | "construction-quality-control"
  | "quantity-estimating"
  | "construction-safety";

export type CatalogSubject = {
  slug: ProfessionalSubjectSlug;
  title: string;
  description: string;
  sortOrder: number;
};

export const PROFESSIONAL_CIVIL_TRACK = {
  slug: PROFESSIONAL_CIVIL_TRACK_SLUG,
  title: "วิชาชีพงานโยธา",
  description:
    "หมวดติวเฉพาะวิชาชีพงานโยธา (ยังไม่รวมกฎหมายหรือระเบียบราชการ)",
} as const;

/** รายวิชาชีพโยธา 10 วิชา — วิชาใครวิชามัน */
export const PROFESSIONAL_CIVIL_SUBJECTS: CatalogSubject[] = [
  {
    slug: "mechanics-materials",
    title: "กลศาสตร์วิศวกรรม / กลศาสตร์วัสดุ",
    description: "แรง ช่วงแรง สมรถนะวัสดุ และการคำนวณเบื้องต้น",
    sortOrder: 1,
  },
  {
    slug: "construction-surveying",
    title: "การสำรวจก่อสร้าง",
    description: "ระดับ มุม ระยะ และงานสำรวจหน้างาน",
    sortOrder: 2,
  },
  {
    slug: "construction-drawing",
    title: "การเขียนแบบและอ่านแบบก่อสร้าง",
    description: "สัญลักษณ์ มาตรฐานแบบ และการอ่านแบบก่อสร้าง",
    sortOrder: 3,
  },
  {
    slug: "materials-concrete-technology",
    title: "วัสดุก่อสร้างและคอนกรีตเทคโนโลยี",
    description: "คอนกรีต ปูน วัสดุผสม และการบ่ม",
    sortOrder: 4,
  },
  {
    slug: "structural-design",
    title: "การออกแบบโครงสร้าง (ค.ส.ล. / เหล็ก / ไม้)",
    description: "หลักการออกแบบโครงสร้างคอนกรีต เหล็ก และไม้",
    sortOrder: 5,
  },
  {
    slug: "soil-mechanics-foundations",
    title: "ปฐพีกลศาสตร์และงานฐานราก",
    description: "ดิน การสำรวจดิน และฐานราก",
    sortOrder: 6,
  },
  {
    slug: "construction-methods",
    title: "เทคนิคและวิธีการก่อสร้าง",
    description: "ขั้นตอนก่อสร้าง เครื่องมือ และวิธีปฏิบัติ",
    sortOrder: 7,
  },
  {
    slug: "construction-quality-control",
    title: "การควบคุมงานก่อสร้าง",
    description: "ควบคุมคุณภาพ ตรวจรับ และเอกสารงาน",
    sortOrder: 8,
  },
  {
    slug: "quantity-estimating",
    title: "การถอดแบบและประมาณราคา",
    description: "ประมาณปริมาณ BOQ และราคากลาง",
    sortOrder: 9,
  },
  {
    slug: "construction-safety",
    title: "ความปลอดภัยในการทำงานก่อสร้าง",
    description: "OHS หน้างาน PPE และการป้องกันอุบัติเหตุ",
    sortOrder: 10,
  },
];

const slugSet = new Set(
  PROFESSIONAL_CIVIL_SUBJECTS.map((s) => s.slug),
);

export function isProfessionalSubjectSlug(
  slug: string,
): slug is ProfessionalSubjectSlug {
  return slugSet.has(slug as ProfessionalSubjectSlug);
}

export function getCatalogSubject(slug: string): CatalogSubject | undefined {
  return PROFESSIONAL_CIVIL_SUBJECTS.find((s) => s.slug === slug);
}