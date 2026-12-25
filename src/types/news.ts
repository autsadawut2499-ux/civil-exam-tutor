export type NewsCategory = "pinned" | "exam_schedule" | "announcement";

export type NewsStatusTag = "none" | "open" | "closed" | "updated";

export type NewsPost = {
  id: string;
  title: string;
  summary: string | null;
  category: NewsCategory;
  isPinned: boolean;
  agencySlug: string | null;
  publishedDate: string | null;
  statusTag: NewsStatusTag;
  driveUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NewsPostInput = {
  title: string;
  summary?: string | null;
  category: NewsCategory;
  isPinned: boolean;
  agencySlug?: string | null;
  publishedDate?: string | null;
  statusTag: NewsStatusTag;
  driveUrl?: string | null;
};

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  pinned: "ปักหมุด",
  exam_schedule: "กำหนดการสอบ",
  announcement: "ข่าวสารประชาสัมพันธ์",
};

export const NEWS_STATUS_LABELS: Record<NewsStatusTag, string> = {
  none: "ไม่ระบุ",
  open: "เปิดรับสมัครแล้ว",
  closed: "ปิดรับสมัครแล้ว",
  updated: "อัปเดตล่าสุด",
};
