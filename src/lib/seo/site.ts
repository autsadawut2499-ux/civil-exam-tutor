/** ค่าคงที่ SEO / E-E-A-T ของเว็บแอป */

export const SITE_NAME = "ศูนย์รวมข้อสอบนายช่างโยธา";
export const SITE_SHORT_NAME = "โยธาติว";
export const SITE_TAGLINE =
  "เตรียมสอบนายช่างโยธาด้วย AI — แนวข้อสอบตามหน่วยงาน กฎหมาย คำนวณ และคลิปติว";

export const SITE_DESCRIPTION =
  "ศูนย์รวมข้อสอบนายช่างโยธาโดย Dechasawat Group — สร้างชุดสอบตามแนวทางหน่วยงานราชการ ซ้อมกฎหมายและคำนวณ ดูคลิปติว และถาม AI ที่ปรึกษาได้ครบในที่เดียว";

export const ORGANIZATION = {
  name: "Dechasawat Group",
  legalName: "Dechasawat Group",
  description:
    "ผู้พัฒนาศูนย์รวมข้อสอบนายช่างโยธา — แพลตฟอร์มเตรียมสอบด้วย AI สำหรับผู้สมัครงานราชการสายช่างโยธา",
} as const;

export const DEFAULT_OG_IMAGE = "/brand/logo-ai.jpg";
export const DEFAULT_LOGO = "/brand/logo-ai.jpg";

/** URL ต้นทางสำหรับ canonical / sitemap / schema */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/$/, "");
  }
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) {
    const host = vercel.replace(/^https?:\/\//, "");
    return `https://${host}`;
  }
  return "http://localhost:3000";
}

export function absoluteUrl(path = "/"): string {
  const base = getSiteUrl();
  if (!path || path === "/") {
    return `${base}/`;
  }
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
