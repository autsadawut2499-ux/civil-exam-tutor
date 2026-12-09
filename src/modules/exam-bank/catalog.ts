export type ContentBankGroup =
  | "professional_trade"
  | "law_regulations"
  | "agency_specific";

export type ExamBankFileDef = {
  fileName: string;
  slug: string;
  title: string;
  bankGroup: ContentBankGroup;
  /** กรมอัยการ — เฉพาะไฟล์ prosecutor */
  agencySlug?: "oag";
};

/** 14 ไฟล์จาก exam_bank — แยกวิชา/กลุ่มชัดเจน */
export const EXAM_BANK_FILES: ExamBankFileDef[] = [
  {
    fileName: "architecture_exam_guide.json",
    slug: "architecture",
    title: "สถาปัตยกรรม",
    bankGroup: "professional_trade",
  },
  {
    fileName: "building_construction_supervision_exam_guide.json",
    slug: "building-construction-supervision",
    title: "ควบคุมงานก่อสร้างอาคาร",
    bankGroup: "professional_trade",
  },
  {
    fileName: "civil_material_testing_exam_guide.json",
    slug: "civil-material-testing",
    title: "วัสดุและการทดสอบ",
    bankGroup: "professional_trade",
  },
  {
    fileName: "construction_design_exam_guide.json",
    slug: "construction-design",
    title: "การออกแบบก่อสร้าง",
    bankGroup: "professional_trade",
  },
  {
    fileName: "construction_drawing_exam_guide.json",
    slug: "construction-drawing",
    title: "การเขียนแบบก่อสร้าง",
    bankGroup: "professional_trade",
  },
  {
    fileName: "cost_estimation_boq_exam_guide.json",
    slug: "cost-estimation-boq",
    title: "ประมาณราคา / BOQ",
    bankGroup: "professional_trade",
  },
  {
    fileName: "public_utilities_exam_guide.json",
    slug: "public-utilities",
    title: "สาธารณูปโภค",
    bankGroup: "professional_trade",
  },
  {
    fileName: "road_construction_supervision_exam_guide.json",
    slug: "road-construction-supervision",
    title: "ควบคุมงานก่อสร้างทาง",
    bankGroup: "professional_trade",
  },
  {
    fileName: "surveying_exam_guide.json",
    slug: "surveying",
    title: "การสำรวจ",
    bankGroup: "professional_trade",
  },
  {
    fileName: "prosecutor_act_exam_guide.json",
    slug: "prosecutor-organization-act",
    title: "พ.ร.บ. องค์กรอัยการและพนักงานอัยการ",
    bankGroup: "agency_specific",
    agencySlug: "oag",
  },
  {
    fileName: "prosecutor_officials_act_2553_amended.json",
    slug: "prosecutor-officials-act-2553",
    title: "พ.ร.บ. ข้าราชการฝ่ายอัยการ (แก้ไข)",
    bankGroup: "agency_specific",
    agencySlug: "oag",
  },
  {
    fileName: "construction_laws_regulations_exam_guide.json",
    slug: "construction-laws-regulations",
    title: "กฎหมายและระเบียบงานก่อสร้าง",
    bankGroup: "law_regulations",
  },
  {
    fileName: "procurement_reg_2560_exam_guide.json",
    slug: "procurement-reg-2560",
    title: "ระเบียบจัดซื้อจัดจ้าง พ.ศ. 2560",
    bankGroup: "law_regulations",
  },
  {
    fileName: "correspondence_regulations.json",
    slug: "correspondence-regulations",
    title: "ระเบียบงานสารบรรณ",
    bankGroup: "law_regulations",
  },
];

export const EXAM_BANK_GROUP_LABELS: Record<ContentBankGroup, string> = {
  professional_trade: "กลุ่มวิชาก่อสร้าง / ช่าง / งบประมาณ",
  law_regulations: "กลุ่มกฎหมาย / ระเบียบ / พัสดุ (ใช้ร่วมหลายกรมในอนาคต)",
  agency_specific: "เนื้อหาเฉพาะหน่วยงาน",
};