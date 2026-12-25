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
    href: "/applications",
    label: "สถานะการสมัครสอบ",
    hint: "ติดตามวันรับสมัคร วันสอบ และลิงก์เอกสาร",
  },
  {
    href: "/news",
    label: "กระดานข่าวสาร",
    hint: "ประกาศรับสมัคร กำหนดการสอบ และลิงก์เอกสาร",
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
 * Labels come from `navbar-i18n` (TH / EN) via `navKey`.
 */
export const APP_DESKTOP_TOP_NAV = [
  { href: "/", navKey: "home", kind: "link", group: "primary" },
  { href: "/exam", navKey: "exam", kind: "exam", group: "primary" },
  {
    href: "/applications",
    navKey: "applications",
    kind: "link",
    group: "primary",
  },
  { href: "/advisor", navKey: "advisor", kind: "link", group: "primary" },
  { href: "/news", navKey: "news", kind: "link", group: "primary" },
  { href: "/history", navKey: "history", kind: "link", group: "more" },
  { href: "/media", navKey: "media", kind: "link", group: "more" },
  { href: "/calculator", navKey: "calculator", kind: "link", group: "more" },
  { href: "/profile", navKey: "profile", kind: "profile", group: "profile" },
] as const;
