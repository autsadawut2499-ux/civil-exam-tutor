/** หน่วยงานระดับกรม — โครงสร้างชื่อเท่านั้น (ไม่มีเนื้อหาข้อสอบ/กฎหมาย) */
export const FOREMAN_CIVIL_POSITION_SLUG = "foreman-civil" as const;
export const FOREMAN_CIVIL_POSITION_TITLE = "นายช่างโยธา" as const;

export type AgencySlug =
  | "doh"
  | "drr"
  | "rid"
  | "dpd"
  | "fine-arts"
  | "marine"
  | "caat"
  | "treasury-lands"
  | "doa"
  | "doasc"
  | "doae"
  | "lands"
  | "dol"
  | "dnr"
  | "dgr"
  | "dmr"
  | "dede"
  | "pcd"
  | "deqp"
  | "dof"
  | "dld"
  | "royal-forest"
  | "dnpp"
  | "rtarf-engineers"
  | "rtarf-engineers-army"
  | "rtarf-engineers-navy"
  | "rtarf-engineers-airforce"
  | "corrections"
  | "dmh"
  | "medical-services"
  | "health-support"
  | "oag"
  | "dola"
  | "bma"
  | "djop"
  | "mod-ps"
  | "moph-ps";

export type AgencyCatalogEntry = {
  slug: AgencySlug;
  title: string;
  sortOrder: number;
  /** จัดกลุ่มแสดงผล (เช่น ทหาร, สาธารณสุข) */
  groupLabel?: string;
};

export const AGENCY_CATALOG: AgencyCatalogEntry[] = [
  { slug: "doh", title: "กรมทางหลวง", sortOrder: 1 },
  { slug: "drr", title: "กรมทางหลวงชนบท", sortOrder: 2 },
  { slug: "rid", title: "กรมชลประทาน", sortOrder: 3 },
  { slug: "dpd", title: "กรมโยธาธิการและผังเมือง", sortOrder: 4 },
  { slug: "fine-arts", title: "กรมศิลปากร", sortOrder: 5 },
  { slug: "marine", title: "กรมเจ้าท่า", sortOrder: 6 },
  { slug: "caat", title: "กรมท่าอากาศยาน", sortOrder: 7 },
  { slug: "treasury-lands", title: "กรมธนารักษ์", sortOrder: 8 },
  { slug: "doa", title: "กรมการเกษตร", sortOrder: 9 },
  {
    slug: "doasc",
    title: "กรมวิชาการเกษตร",
    sortOrder: 10,
  },
  { slug: "doae", title: "กรมส่งเสริมการเกษตร", sortOrder: 11 },
  { slug: "lands", title: "กรมที่ดิน", sortOrder: 12 },
  { slug: "dol", title: "กรมพัฒนาที่ดิน", sortOrder: 13 },
  { slug: "dnr", title: "กรมทรัพยากรน้ำ", sortOrder: 14 },
  { slug: "dgr", title: "กรมทรัพยากรน้ำบาดาล", sortOrder: 15 },
  { slug: "dmr", title: "กรมทรัพยากรธรณี", sortOrder: 16 },
  {
    slug: "dede",
    title: "กรมพัฒนาพลังงานทดแทนและอนุรักษ์พลังงาน",
    sortOrder: 17,
  },
  { slug: "pcd", title: "กรมควบคุมมลพิษ", sortOrder: 18 },
  { slug: "deqp", title: "กรมส่งเสริมคุณภาพสิ่งแวดล้อม", sortOrder: 19 },
  { slug: "dof", title: "กรมประมง", sortOrder: 20 },
  { slug: "dld", title: "กรมปศุสัตว์", sortOrder: 21 },
  { slug: "royal-forest", title: "กรมป่าไม้", sortOrder: 22 },
  {
    slug: "dnpp",
    title: "กรมอุทยานแห่งชาติ สัตว์ป่า และพันธุ์พืช",
    sortOrder: 23,
  },
  { slug: "rtarf-engineers", title: "กรมการทหารช่าง", sortOrder: 24 },
  {
    slug: "rtarf-engineers-army",
    title: "กรมพลาธิการทหารบก",
    sortOrder: 25,
    groupLabel: "กรมพลาธิการทหาร",
  },
  {
    slug: "rtarf-engineers-navy",
    title: "กรมพลาธิการทหารเรือ",
    sortOrder: 26,
    groupLabel: "กรมพลาธิการทหาร",
  },
  {
    slug: "rtarf-engineers-airforce",
    title: "กรมพลาธิการทหารอากาศ",
    sortOrder: 27,
    groupLabel: "กรมพลาธิการทหาร",
  },
  { slug: "corrections", title: "กรมราชทัณฑ์", sortOrder: 28 },
  {
    slug: "dmh",
    title: "กรมสุขภาพจิต",
    sortOrder: 29,
    groupLabel: "หน่วยงานด้านสุขภาพ",
  },
  {
    slug: "medical-services",
    title: "กรมการแพทย์",
    sortOrder: 30,
    groupLabel: "หน่วยงานด้านสุขภาพ",
  },
  {
    slug: "health-support",
    title: "กรมสนับสนุนบริการสุขภาพ",
    sortOrder: 31,
    groupLabel: "หน่วยงานด้านสุขภาพ",
  },
  {
    slug: "oag",
    title: "สำนักงานอัยการสูงสุด",
    sortOrder: 32,
  },
  {
    slug: "dola",
    title: "กรมส่งเสริมการปกครองท้องถิ่น",
    sortOrder: 33,
  },
  {
    slug: "bma",
    title: "กรุงเทพมหานคร",
    sortOrder: 34,
  },
  {
    slug: "djop",
    title: "กรมพินิจและคุ้มครองเด็กและเยาวชน",
    sortOrder: 35,
  },
  {
    slug: "mod-ps",
    title: "สำนักงานปลัดกระทรวงกลาโหม",
    sortOrder: 36,
    groupLabel: "กระทรวงกลาโหม",
  },
  {
    slug: "moph-ps",
    title: "สำนักงานปลัดกระทรวงสาธารณสุข",
    sortOrder: 37,
    groupLabel: "กระทรวงสาธารณสุข",
  },
];

/** ช่องว่างสำหรับกฎหมาย/ระเบียบต่อกรม — สร้างโครงแต่ยังไม่ใส่เนื้อหา */
export const AGENCY_REGULATION_SLOT_DEFINITIONS = [
  {
    slotKey: "agency_laws",
    title: "กฎหมายที่เกี่ยวข้องกับกรม",
    description: "รอป้อนเอกสาร/อ้างอิงกฎหมายเฉพาะกรม",
  },
  {
    slotKey: "agency_regulations",
    title: "ระเบียบ/ข้อบังคับของกรม",
    description: "รอป้อนระเบียบ คำสั่ง หรือแนวปฏิบัติของกรม",
  },
  {
    slotKey: "exam_criteria",
    title: "เกณฑ์/ประกาศสอบตำแหน่ง",
    description: "รอป้อนประกาศรับสมัครหรือคุณสมบัติเฉพาะกรม",
  },
] as const;

export type AgencyRegulationSlotKey =
  (typeof AGENCY_REGULATION_SLOT_DEFINITIONS)[number]["slotKey"];