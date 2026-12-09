/** Bottom navbar — only the 5 tabs shown on screen */
export const APP_TAB_NAV = [
  {
    href: "/calculator",
    label: "เครื่องคิดเลข",
    icon: "calculator",
  },
  {
    href: "/media",
    label: "คลิปวิดีโอ",
    icon: "media",
  },
  {
    href: "/history",
    label: "ประวัติการสอบ",
    icon: "history",
  },
  {
    href: "/advisor",
    label: "AI ที่ปรึกษา",
    icon: "advisor",
  },
  {
    href: "/profile",
    label: "โปรไฟล์",
    icon: "profile",
  },
] as const;

/** Hamburger panel — extras not in the bottom tabs */
export const APP_HAMBURGER_NAV = [
  {
    href: "/",
    label: "หน้าแรก",
    hint: "เลือกหน่วยงานแล้วเริ่มสอบ",
  },
  {
    href: "/admin/login",
    label: "ปุ่มแอดมิน",
    hint: "เข้าสู่ระบบจัดการเนื้อหา",
  },
] as const;

/**
 * Desktop top bar — full horizontal menu (computer desktop view only).
 * `exam` opens the create-exam card at /exam (not a lingering attempt).
 */
export const APP_DESKTOP_TOP_NAV = [
  { href: "/", label: "หน้าแรก", kind: "link" },
  { href: "/exam", label: "ทำแบบทดสอบ", kind: "exam" },
  { href: "/advisor", label: "AI ที่ปรึกษา", kind: "link" },
  { href: "/history", label: "ประวัติการสอบ", kind: "link" },
  { href: "/media", label: "คลิปวิดีโอ", kind: "link" },
  { href: "/calculator", label: "เครื่องคิดเลข", kind: "link" },
  { href: "/profile", label: "โปรไฟล์", kind: "profile" },
] as const;
