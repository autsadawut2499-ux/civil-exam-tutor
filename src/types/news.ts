export type NewsCategory = "pinned" | "exam_schedule" | "announcement";

export type NewsStatusTag =
  | "open"
  | "upcoming"
  | "exam_date"
  | "candidate_list"
  | "study_guide"
  | "closed"
  | "updated"
  | "none";

export type NewsPost = {
  id: string;
  title: string;
  summary: string | null;
  category: NewsCategory;
  isPinned: boolean;
  agencySlug: string | null;
  agencyName: string | null;
  position: string | null;
  openings: string | null;
  salary: string | null;
  publishedDate: string | null;
  openDate: string | null;
  closeDate: string | null;
  examDate: string | null;
  examTopics: string | null;
  statusTag: NewsStatusTag;
  linkLabel: string | null;
  driveUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NewsPostInput = {
  title?: string;
  summary?: string | null;
  category: NewsCategory;
  isPinned: boolean;
  agencySlug?: string | null;
  agencyName: string;
  position: string;
  openings?: string | null;
  salary?: string | null;
  publishedDate?: string | null;
  openDate?: string | null;
  closeDate?: string | null;
  examDate?: string | null;
  examTopics?: string | null;
  statusTag: NewsStatusTag;
  linkLabel?: string | null;
  driveUrl?: string | null;
};

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  pinned: "ปักหมุด",
  exam_schedule: "กำหนดการสอบ",
  announcement: "ข่าวสารประชาสัมพันธ์",
};

export const NEWS_STATUS_LABELS: Record<NewsStatusTag, string> = {
  open: "เปิดรับสมัคร",
  upcoming: "กำลังจะเปิดรับ",
  exam_date: "วันสอบข้อเขียน",
  candidate_list: "ประกาศรายชื่อ",
  study_guide: "แนวข้อสอบ & สรุปเนื้อหา",
  closed: "ปิดรับสมัครแล้ว",
  updated: "อัปเดตล่าสุด",
  none: "ประกาศทั่วไป",
};
