export type NavbarLocale = "th" | "en";

export const NAVBAR_LOCALE_STORAGE_KEY = "civil-exam-navbar-locale";
export const NAVBAR_LOCALE_CHANGED_EVENT = "civil-exam-navbar-locale-changed";

export type NavbarNavKey =
  | "home"
  | "exam"
  | "applications"
  | "advisor"
  | "news"
  | "history"
  | "media"
  | "calculator"
  | "profile";

type NavbarCopy = {
  brand: string;
  brandGoHome: string;
  user: string;
  navAria: string;
  langToggleAria: string;
  nav: Record<NavbarNavKey, string>;
  subtitle: {
    home: string;
    profile: string;
    history: string;
    media: string;
    calculator: string;
    advisor: string;
    exam: string;
    applications: string;
    news: string;
    generate: string;
    review: string;
    admin: string;
    fallback: string;
  };
};

export const NAVBAR_COPY: Record<NavbarLocale, NavbarCopy> = {
  th: {
    brand: "ศูนย์รวมข้อสอบนายช่างโยธา",
    brandGoHome: "ไปหน้าแรก",
    user: "ผู้ใช้งาน",
    navAria: "เมนูเดสก์ท็อป",
    langToggleAria: "สลับภาษา",
    nav: {
      home: "หน้าแรก",
      exam: "ทำแบบทดสอบ",
      applications: "สถานะการสมัครสอบ",
      advisor: "AI ที่ปรึกษา",
      news: "กระดานข่าวสาร",
      history: "ประวัติการสอบ",
      media: "คลิปวิดีโอ",
      calculator: "เครื่องคิดเลข",
      profile: "โปรไฟล์",
    },
    subtitle: {
      home: "AI-Powered Civil Engineering Exam Prep",
      profile: "โปรไฟล์ของฉัน",
      history: "ประวัติการสอบ",
      media: "คลิปวิดีโอ",
      calculator: "เครื่องคิดเลข",
      advisor: "AI ที่ปรึกษา",
      exam: "หน้าทำแบบทดสอบ",
      applications: "สถานะการสมัครสอบ",
      news: "กระดานข่าวสาร",
      generate: "สร้างข้อสอบ",
      review: "ทวนข้อผิด",
      admin: "หน้าแอดมิน",
      fallback: "Exam Prep Hub",
    },
  },
  en: {
    brand: "Civil Exam Hub",
    brandGoHome: "Go to home",
    user: "User",
    navAria: "Desktop menu",
    langToggleAria: "Switch language",
    nav: {
      home: "Home",
      exam: "Practice",
      applications: "Applications",
      advisor: "AI Advisor",
      news: "News",
      history: "History",
      media: "Videos",
      calculator: "Calculator",
      profile: "Profile",
    },
    subtitle: {
      home: "AI-Powered Civil Engineering Exam Prep",
      profile: "My profile",
      history: "Exam history",
      media: "Video clips",
      calculator: "Calculator",
      advisor: "AI Advisor",
      exam: "Practice exam",
      applications: "Exam applications",
      news: "News & announcements",
      generate: "Generate exam",
      review: "Review wrong answers",
      admin: "Admin",
      fallback: "Exam Prep Hub",
    },
  },
};

const NAV_LABEL_FALLBACK: Record<NavbarNavKey, { th: string; en: string }> = {
  home: { th: "หน้าแรก", en: "Home" },
  exam: { th: "ทำแบบทดสอบ", en: "Practice" },
  applications: { th: "สถานะการสมัครสอบ", en: "Applications" },
  advisor: { th: "AI ที่ปรึกษา", en: "AI Advisor" },
  news: { th: "กระดานข่าวสาร", en: "News" },
  history: { th: "ประวัติการสอบ", en: "History" },
  media: { th: "คลิปวิดีโอ", en: "Videos" },
  calculator: { th: "เครื่องคิดเลข", en: "Calculator" },
  profile: { th: "โปรไฟล์", en: "Profile" },
};

/** คืนข้อความเมนูแบบมี fallback — ไม่ให้ว่างแม้คีย์หาย */
export function navbarNavLabel(
  locale: NavbarLocale,
  key: NavbarNavKey,
): string {
  const fromCopy = NAVBAR_COPY[locale]?.nav?.[key]?.trim();
  if (fromCopy) {
    return fromCopy;
  }
  const fallback = NAV_LABEL_FALLBACK[key];
  return (
    fallback?.[locale] ||
    fallback?.th ||
    fallback?.en ||
    key
  );
}

export function navbarBrand(locale: NavbarLocale): string {
  return (
    NAVBAR_COPY[locale]?.brand?.trim() ||
    NAVBAR_COPY.th.brand ||
    "ศูนย์รวมข้อสอบนายช่างโยธา"
  );
}

export function navbarUserLabel(locale: NavbarLocale): string {
  return (
    NAVBAR_COPY[locale]?.user?.trim() ||
    NAVBAR_COPY.th.user ||
    "ผู้ใช้งาน"
  );
}

export function isNavbarLocale(value: unknown): value is NavbarLocale {
  return value === "th" || value === "en";
}

export function readNavbarLocale(): NavbarLocale {
  if (typeof window === "undefined") {
    return "th";
  }
  try {
    const raw = localStorage.getItem(NAVBAR_LOCALE_STORAGE_KEY);
    if (isNavbarLocale(raw)) {
      return raw;
    }
  } catch {
    /* ignore */
  }
  return "th";
}

export function writeNavbarLocale(locale: NavbarLocale) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    localStorage.setItem(NAVBAR_LOCALE_STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(
    new CustomEvent(NAVBAR_LOCALE_CHANGED_EVENT, { detail: { locale } }),
  );
}

export function navbarSubtitleForPath(
  pathname: string,
  locale: NavbarLocale,
): string {
  const copy = NAVBAR_COPY[locale].subtitle;
  if (pathname === "/") {
    return copy.home;
  }
  if (pathname.startsWith("/profile")) {
    return copy.profile;
  }
  if (pathname.startsWith("/history")) {
    return copy.history;
  }
  if (pathname.startsWith("/media")) {
    return copy.media;
  }
  if (pathname.startsWith("/calculator")) {
    return copy.calculator;
  }
  if (pathname.startsWith("/advisor")) {
    return copy.advisor;
  }
  if (pathname === "/exam" || pathname.startsWith("/exam/")) {
    return copy.exam;
  }
  if (pathname.startsWith("/applications")) {
    return copy.applications;
  }
  if (pathname.startsWith("/news")) {
    return copy.news;
  }
  if (pathname.startsWith("/generate")) {
    return copy.generate;
  }
  if (pathname.startsWith("/review")) {
    return copy.review;
  }
  if (pathname.startsWith("/admin")) {
    return copy.admin;
  }
  return copy.fallback;
}
