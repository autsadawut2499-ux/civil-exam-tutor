export type HomeAgencyOption = {
  id: string;
  slug: string;
  title: string;
  accent: string;
};

const ACCENTS = [
  "#1d4ed8",
  "#b45309",
  "#15803d",
  "#0f766e",
  "#047857",
  "#b91c1c",
  "#ca8a04",
  "#166534",
  "#0369a1",
  "#a16207",
  "#0284c7",
  "#1d4ed8",
  "#7c2d12",
  "#c2410c",
  "#1e40af",
  "#4338ca",
  "#a16207",
  "#be123c",
  "#334155",
  "#0f766e",
  "#1e3a8a",
  "#0e7490",
  "#166534",
  "#14532d",
] as const;

/** 24 หน่วยงานตามลำดับหน้าแรก (ไม่มีทุกหน่วยงาน) */
export const HOME_AGENCY_OPTIONS: HomeAgencyOption[] = [
  { id: "oag", slug: "oag", title: "สำนักงานอัยการสูงสุด", accent: ACCENTS[0] },
  { id: "fine-arts", slug: "fine-arts", title: "กรมศิลปากร", accent: ACCENTS[1] },
  { id: "doa", slug: "doa", title: "กรมการเกษตร", accent: ACCENTS[2] },
  { id: "doasc", slug: "doasc", title: "กรมวิชาการเกษตร", accent: ACCENTS[3] },
  {
    id: "doae",
    slug: "doae",
    title: "กรมส่งเสริมการเกษตร",
    accent: ACCENTS[4],
  },
  {
    id: "dpd",
    slug: "dpd",
    title: "กรมโยธาธิการและผังเมือง",
    accent: ACCENTS[5],
  },
  { id: "doh", slug: "doh", title: "กรมทางหลวง", accent: ACCENTS[6] },
  { id: "drr", slug: "drr", title: "กรมทางหลวงชนบท", accent: ACCENTS[7] },
  { id: "rid", slug: "rid", title: "กรมชลประทาน", accent: ACCENTS[8] },
  { id: "lands", slug: "lands", title: "กรมที่ดิน", accent: ACCENTS[9] },
  { id: "dnr", slug: "dnr", title: "กรมทรัพยากรน้ำ", accent: ACCENTS[10] },
  {
    id: "dgr",
    slug: "dgr",
    title: "กรมทรัพยากรน้ำบาดาล",
    accent: ACCENTS[11],
  },
  { id: "dmr", slug: "dmr", title: "กรมทรัพยากรธรณี", accent: ACCENTS[12] },
  {
    id: "dede",
    slug: "dede",
    title: "กรมพัฒนาพลังงานทดแทนและอนุรักษ์พลังงาน",
    accent: ACCENTS[13],
  },
  { id: "marine", slug: "marine", title: "กรมเจ้าท่า", accent: ACCENTS[14] },
  { id: "caat", slug: "caat", title: "กรมท่าอากาศยาน", accent: ACCENTS[15] },
  {
    id: "dola",
    slug: "dola",
    title: "กรมส่งเสริมการปกครองท้องถิ่น",
    accent: ACCENTS[16],
  },
  { id: "bma", slug: "bma", title: "กรุงเทพมหานคร", accent: ACCENTS[17] },
  {
    id: "corrections",
    slug: "corrections",
    title: "กรมราชทัณฑ์",
    accent: ACCENTS[18],
  },
  {
    id: "djop",
    slug: "djop",
    title: "กรมพินิจและคุ้มครองเด็กและเยาวชน",
    accent: ACCENTS[19],
  },
  {
    id: "mod-ps",
    slug: "mod-ps",
    title: "สำนักงานปลัดกระทรวงกลาโหม",
    accent: ACCENTS[20],
  },
  {
    id: "moph-ps",
    slug: "moph-ps",
    title: "สำนักงานปลัดกระทรวงสาธารณสุข",
    accent: ACCENTS[21],
  },
  {
    id: "dnpp",
    slug: "dnpp",
    title: "กรมอุทยานแห่งชาติ สัตว์ป่า และพันธุ์พืช",
    accent: ACCENTS[22],
  },
  {
    id: "royal-forest",
    slug: "royal-forest",
    title: "กรมป่าไม้",
    accent: ACCENTS[23],
  },
];
