import type {
  ApplicationAlert,
  ApplicationFilterTab,
  ApplicationStatus,
  ExamApplication,
  ExamResultStatus,
  RegistrationStatusInfo,
} from "@/types/application";

export const APPLICATIONS_CHANGED_EVENT = "civil-exam-applications-changed";

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: "สมัครแล้ว",
  not_applied: "ยังไม่สมัคร",
};

export const EXAM_STATUS_LABELS: Record<ExamResultStatus, string> = {
  pending: "รอผล/ยังไม่สอบ",
  passed: "สอบผ่าน",
  failed: "สอบไม่ผ่าน",
};

/**
 * ตรวจและ normalize URL ภายนอกให้รับเฉพาะ http:// และ https:// เท่านั้น
 * คืนค่า null เมื่อว่างหรือเป็น URL ที่ไม่ปลอดภัย/รูปแบบไม่ถูกต้อง
 */
export function sanitizeExternalUrl(raw?: string | null): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidExternalUrlOrEmpty(raw?: string | null): boolean {
  if (!raw || !raw.trim()) {
    return true;
  }
  return sanitizeExternalUrl(raw) !== null;
}

/** แปลง YYYY-MM-DD เป็น Date ที่เที่ยงคืนเวลาเครื่อง (ป้องกันปัญหา timezone เลื่อนวัน) */
export function parseIsoDateLocal(raw?: string | null): Date | null {
  if (!raw) {
    return null;
  }
  const match = ISO_DATE_RE.exec(raw.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** คำนวณจำนวนวันจากวันนี้ไปยัง targetDate (0 = วันนี้, บวก = อนาคต, ลบ = ผ่านไปแล้ว) */
export function diffCalendarDays(target: Date, now: Date = new Date()): number {
  const msPerDay = 86_400_000;
  const a = startOfLocalDay(now).getTime();
  const b = startOfLocalDay(target).getTime();
  return Math.round((b - a) / msPerDay);
}

/** แปลง YYYY-MM-DD เป็นวันที่ไทย พ.ศ. (เช่น 29 ธ.ค. 2569) หากเป็นข้อความอิสระให้คืนข้อความเดิม */
export function formatThaiBuddhistDate(raw?: string | null): string {
  if (!raw || !raw.trim()) {
    return "-";
  }
  const parsed = parseIsoDateLocal(raw);
  if (!parsed) {
    return raw.trim();
  }
  const day = parsed.getDate();
  const month = THAI_MONTHS_SHORT[parsed.getMonth()];
  const buddhistYear = parsed.getFullYear() + 543;
  return `${day} ${month} ${buddhistYear}`;
}

export function getRegistrationStatus(
  openDate?: string | null,
  closeDate?: string | null,
  now: Date = new Date(),
): RegistrationStatusInfo {
  const open = parseIsoDateLocal(openDate);
  const close = parseIsoDateLocal(closeDate);

  if (close) {
    const daysRemaining = diffCalendarDays(close, now);
    if (daysRemaining < 0) {
      return {
        phase: "closed",
        label: "ปิดรับสมัครแล้ว",
        daysRemaining,
        daysUntilOpen: null,
      };
    }
    if (open) {
      const daysUntilOpen = diffCalendarDays(open, now);
      if (daysUntilOpen > 0) {
        return {
          phase: "upcoming",
          label: `ยังไม่เปิดรับสมัคร (อีก ${daysUntilOpen} วัน)`,
          daysRemaining,
          daysUntilOpen,
        };
      }
    }
    return {
      phase: "open",
      label:
        daysRemaining === 0
          ? "เปิดรับสมัคร (ปิดวันนี้)"
          : `เปิดรับสมัคร เหลือ ${daysRemaining} วัน`,
      daysRemaining,
      daysUntilOpen: null,
    };
  }

  if (open) {
    const daysUntilOpen = diffCalendarDays(open, now);
    if (daysUntilOpen > 0) {
      return {
        phase: "upcoming",
        label: `ยังไม่เปิดรับสมัคร (อีก ${daysUntilOpen} วัน)`,
        daysRemaining: null,
        daysUntilOpen,
      };
    }
    return {
      phase: "open",
      label: "เปิดรับสมัคร",
      daysRemaining: null,
      daysUntilOpen: null,
    };
  }

  return {
    phase: "unknown",
    label: "ยังไม่ระบุวันรับสมัคร",
    daysRemaining: null,
    daysUntilOpen: null,
  };
}

export function matchesApplicationFilter(
  item: ExamApplication,
  tab: ApplicationFilterTab,
  now: Date = new Date(),
): boolean {
  if (tab === "all") {
    return true;
  }
  if (tab === "applied") {
    return item.applicationStatus === "applied";
  }
  const reg = getRegistrationStatus(item.openDate, item.closeDate, now);
  if (tab === "open") {
    return reg.phase === "open";
  }
  if (tab === "closed") {
    return reg.phase === "closed";
  }
  return true;
}

/**
 * แจ้งเตือนเมื่อ:
 * - ใกล้ปิดรับสมัคร (ภายใน 3 วัน: 0..3 วัน)
 * - ใกล้ถึงวันสอบข้อเขียน (ภายใน 7 วัน: 0..7 วัน)
 * - ใกล้ถึงวันประกาศรายชื่อ (ภายใน 7 วัน: 0..7 วัน)
 */
export function getApplicationAlerts(
  items: ExamApplication[],
  now: Date = new Date(),
): ApplicationAlert[] {
  const alerts: ApplicationAlert[] = [];

  for (const item of items) {
    const close = parseIsoDateLocal(item.closeDate);
    if (close) {
      const days = diffCalendarDays(close, now);
      if (days >= 0 && days <= 3) {
        const suffix =
          item.applicationStatus === "not_applied" ? " (ยังไม่สมัคร)" : "";
        alerts.push({
          id: `${item.id}-close`,
          applicationId: item.id,
          agencyName: item.agencyName,
          position: item.position,
          kind: "closing_soon",
          daysUntil: days,
          date: item.closeDate!,
          message:
            days === 0
              ? `ปิดรับสมัครวันนี้${suffix}`
              : `ใกล้ปิดรับสมัคร เหลือ ${days} วัน${suffix}`,
        });
      }
    }

    const written = parseIsoDateLocal(item.writtenExamDate);
    if (written) {
      const days = diffCalendarDays(written, now);
      if (days >= 0 && days <= 7) {
        alerts.push({
          id: `${item.id}-written`,
          applicationId: item.id,
          agencyName: item.agencyName,
          position: item.position,
          kind: "written_exam_soon",
          daysUntil: days,
          date: item.writtenExamDate!,
          message:
            days === 0
              ? "สอบข้อเขียนวันนี้"
              : `ใกล้ถึงวันสอบข้อเขียน อีก ${days} วัน (${formatThaiBuddhistDate(item.writtenExamDate)})`,
        });
      }
    }

    const announcement = parseIsoDateLocal(item.announcementListDate);
    if (announcement) {
      const days = diffCalendarDays(announcement, now);
      if (days >= 0 && days <= 7) {
        alerts.push({
          id: `${item.id}-announce`,
          applicationId: item.id,
          agencyName: item.agencyName,
          position: item.position,
          kind: "announcement_soon",
          daysUntil: days,
          date: item.announcementListDate!,
          message:
            days === 0
              ? "ประกาศรายชื่อวันนี้"
              : `ใกล้ถึงวันประกาศรายชื่อ อีก ${days} วัน (${formatThaiBuddhistDate(item.announcementListDate)})`,
        });
      }
    }
  }

  return alerts.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function notifyApplicationsChanged() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(APPLICATIONS_CHANGED_EVENT));
}
