import {
  diffCalendarDays,
  formatThaiBuddhistDate,
  parseIsoDateLocal,
} from "@/lib/applications-utils";
import type { NewsPost, NewsStatusTag } from "@/types/news";

export type NewsFilterTab =
  | "all"
  | "pinned"
  | "open"
  | "schedule"
  | "study_guide"
  | "closed";

export type ResolvedNewsStatus = {
  effectiveStatus: NewsStatusTag;
  isAutoClosed: boolean;
  daysUntilClose: number | null;
  primaryDateText: string;
  countdownText: string | null;
};

/**
 * คำนวณสถานะจริงและนับถอยหลังอัตโนมัติตามวันปิดรับสมัคร (closeDate)
 * หากเลยวันปิดรับไปแล้ว จะเปลี่ยนสถานะเป็น "closed" (ปิดรับสมัครแล้ว) อัตโนมัติ
 */
export function resolveNewsStatus(
  item: NewsPost,
  now: Date | null,
): ResolvedNewsStatus {
  const openDateObj = parseIsoDateLocal(item.openDate);
  const closeDateObj = parseIsoDateLocal(item.closeDate);
  const daysUntilOpen =
    now && openDateObj ? diffCalendarDays(openDateObj, now) : null;
  const daysUntilClose =
    now && closeDateObj ? diffCalendarDays(closeDateObj, now) : null;

  const isRegistrationType =
    item.statusTag === "open" ||
    item.statusTag === "upcoming" ||
    item.statusTag === "none" ||
    item.statusTag === "updated";

  const isAutoClosed =
    daysUntilClose !== null && daysUntilClose < 0 && isRegistrationType;

  const isAutoUpcoming =
    !isAutoClosed &&
    daysUntilOpen !== null &&
    daysUntilOpen > 0 &&
    isRegistrationType;

  const effectiveStatus: NewsStatusTag = isAutoClosed
    ? "closed"
    : isAutoUpcoming
      ? "upcoming"
      : item.statusTag;

  if (effectiveStatus === "upcoming" && item.openDate) {
    const countdownText =
      daysUntilOpen !== null && daysUntilOpen > 0
        ? `(เปิดรับในอีก ${daysUntilOpen} วัน)`
        : null;
    return {
      effectiveStatus: "upcoming",
      isAutoClosed: false,
      daysUntilClose,
      primaryDateText: `เปิดรับ: ${formatThaiBuddhistDate(item.openDate)}`,
      countdownText,
    };
  }

  if (effectiveStatus === "closed" && item.closeDate) {
    return {
      effectiveStatus: "closed",
      isAutoClosed,
      daysUntilClose,
      primaryDateText: `ปิดรับแล้ว: ${formatThaiBuddhistDate(item.closeDate)}`,
      countdownText: null,
    };
  }

  if (effectiveStatus === "open" && item.closeDate) {
    const countdownText =
      daysUntilClose === null
        ? null
        : daysUntilClose === 0
          ? "(ปิดรับวันนี้)"
          : `(เหลือ ${daysUntilClose} วัน)`;
    return {
      effectiveStatus: "open",
      isAutoClosed: false,
      daysUntilClose,
      primaryDateText: `ปิดรับ: ${formatThaiBuddhistDate(item.closeDate)}`,
      countdownText,
    };
  }

  if (effectiveStatus === "exam_date" && item.examDate) {
    const examObj = parseIsoDateLocal(item.examDate);
    const daysToExam = now && examObj ? diffCalendarDays(examObj, now) : null;
    const countdownText =
      daysToExam !== null && daysToExam > 0
        ? `(อีก ${daysToExam} วัน)`
        : daysToExam === 0
          ? "(สอบวันนี้)"
          : null;
    return {
      effectiveStatus: "exam_date",
      isAutoClosed: false,
      daysUntilClose,
      primaryDateText: `สอบข้อเขียน: ${formatThaiBuddhistDate(item.examDate)}`,
      countdownText,
    };
  }

  if (effectiveStatus === "candidate_list" && (item.examDate || item.publishedDate)) {
    const d = item.examDate || item.publishedDate;
    return {
      effectiveStatus: "candidate_list",
      isAutoClosed: false,
      daysUntilClose,
      primaryDateText: `ประกาศรายชื่อ: ${formatThaiBuddhistDate(d)}`,
      countdownText: null,
    };
  }

  if (item.closeDate) {
    return {
      effectiveStatus,
      isAutoClosed,
      daysUntilClose,
      primaryDateText: `ปิดรับ: ${formatThaiBuddhistDate(item.closeDate)}`,
      countdownText:
        daysUntilClose !== null && daysUntilClose >= 0
          ? daysUntilClose === 0
            ? "(ปิดรับวันนี้)"
            : `(เหลือ ${daysUntilClose} วัน)`
          : null,
    };
  }

  if (item.examDate) {
    return {
      effectiveStatus,
      isAutoClosed,
      daysUntilClose,
      primaryDateText: `วันสอบ: ${formatThaiBuddhistDate(item.examDate)}`,
      countdownText: null,
    };
  }

  if (item.publishedDate) {
    return {
      effectiveStatus,
      isAutoClosed,
      daysUntilClose,
      primaryDateText: `ประกาศ: ${formatThaiBuddhistDate(item.publishedDate)}`,
      countdownText: null,
    };
  }

  return {
    effectiveStatus,
    isAutoClosed,
    daysUntilClose,
    primaryDateText: "—",
    countdownText: null,
  };
}

export function matchesNewsFilterTab(
  item: NewsPost,
  tab: NewsFilterTab,
  now: Date | null,
): boolean {
  if (tab === "all") {
    return true;
  }
  const { effectiveStatus } = resolveNewsStatus(item, now);
  if (tab === "pinned") {
    return item.isPinned || item.category === "pinned";
  }
  if (tab === "open") {
    return effectiveStatus === "open";
  }
  if (tab === "schedule") {
    return (
      effectiveStatus === "exam_date" ||
      effectiveStatus === "candidate_list" ||
      item.category === "exam_schedule"
    );
  }
  if (tab === "study_guide") {
    return effectiveStatus === "study_guide";
  }
  if (tab === "closed") {
    return effectiveStatus === "closed";
  }
  return true;
}
