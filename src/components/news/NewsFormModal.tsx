"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { HOME_AGENCY_OPTIONS } from "@/components/home/agency-home-options";
import { isValidExternalUrlOrEmpty } from "@/lib/applications-utils";
import type { CustomAgency } from "@/types/custom-agency";
import type {
  NewsCategory,
  NewsPost,
  NewsPostInput,
  NewsStatusTag,
} from "@/types/news";

const CUSTOM_AGENCY_VALUE = "__other__";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

type NewsFormState = {
  statusTag: NewsStatusTag;
  isPinned: boolean;
  agencySlug: string;
  agencyName: string;
  position: string;
  openings: string;
  salary: string;
  publishedDate: string;
  openDate: string;
  closeDate: string;
  examDate: string;
  examTopics: string;
  linkLabel: string;
  driveUrl: string;
};

function buildInitial(item: NewsPost | null): NewsFormState {
  if (!item) {
    return {
      statusTag: "open",
      isPinned: false,
      agencySlug: "",
      agencyName: "",
      position: "นายช่างโยธาปฏิบัติงาน",
      openings: "",
      salary: "",
      publishedDate: "",
      openDate: "",
      closeDate: "",
      examDate: "",
      examTopics: "",
      linkLabel: "ดูประกาศ",
      driveUrl: "",
    };
  }
  return {
    statusTag: item.statusTag,
    isPinned: item.isPinned,
    agencySlug: item.agencySlug
      ? item.agencySlug
      : item.agencyName
        ? CUSTOM_AGENCY_VALUE
        : "",
    agencyName: item.agencyName ?? item.title,
    position: item.position ?? "",
    openings: item.openings ?? "",
    salary: item.salary ?? "",
    publishedDate: item.publishedDate ?? "",
    openDate: item.openDate ?? "",
    closeDate: item.closeDate ?? "",
    examDate: item.examDate ?? "",
    examTopics: item.examTopics ?? item.summary ?? "",
    linkLabel: item.linkLabel ?? "ดูประกาศ",
    driveUrl: item.driveUrl ?? "",
  };
}

export function NewsFormModal({
  open,
  initialItem,
  onClose,
  onSave,
}: {
  open: boolean;
  initialItem: NewsPost | null;
  onClose: () => void;
  onSave: (payload: NewsPostInput) => Promise<void>;
}) {
  const [form, setForm] = useState<NewsFormState>(() =>
    buildInitial(initialItem),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customAgencies, setCustomAgencies] = useState<CustomAgency[]>([]);
  const agencyNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    fetch("/api/custom-agencies", { cache: "no-store" })
      .then((res) => res.json() as Promise<{ items?: CustomAgency[] }>)
      .then((data) => {
        if (active && Array.isArray(data.items)) {
          setCustomAgencies(data.items);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [open]);

  const allAgencyChoices = useMemo(() => {
    const customList = customAgencies.map((c) => ({
      slug: c.slug,
      title: c.title,
    }));
    const builtInList = HOME_AGENCY_OPTIONS.map((a) => ({
      slug: a.slug,
      title: a.title,
    }));
    return [...customList, ...builtInList];
  }, [customAgencies]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!form.agencyName.trim()) {
      setError("กรุณาระบุชื่อหน่วยงาน");
      return;
    }
    if (!form.position.trim()) {
      setError("กรุณาระบุตำแหน่ง");
      return;
    }
    if (!isValidExternalUrlOrEmpty(form.driveUrl)) {
      setError("ลิงก์ประกาศ / Google Drive ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น");
      return;
    }

    const category: NewsCategory =
      form.statusTag === "exam_date" || form.statusTag === "candidate_list"
        ? "exam_schedule"
        : form.isPinned
          ? "pinned"
          : "announcement";

    setSubmitting(true);
    try {
      await onSave({
        category,
        isPinned: form.isPinned,
        statusTag: form.statusTag,
        agencySlug:
          form.agencySlug && form.agencySlug !== CUSTOM_AGENCY_VALUE
            ? form.agencySlug
            : null,
        agencyName: form.agencyName.trim(),
        position: form.position.trim(),
        openings: form.openings.trim() || null,
        salary: form.salary.trim() || null,
        publishedDate: form.publishedDate.trim() || null,
        openDate: form.openDate.trim() || null,
        closeDate: form.closeDate.trim() || null,
        examDate: form.examDate.trim() || null,
        examTopics: form.examTopics.trim() || null,
        linkLabel: form.linkLabel.trim() || "ดูประกาศ",
        driveUrl: form.driveUrl.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกประกาศข่าวได้",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="news-modal-title" className="text-base font-extrabold text-slate-900">
            {initialItem ? "แก้ไขประกาศข่าว" : "เพิ่มประกาศข่าวใหม่"}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="news-status" className="mb-1 block text-xs font-bold text-slate-700">
                สถานะประกาศ <span className="text-rose-600">*</span>
              </label>
              <select
                id="news-status"
                value={form.statusTag}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    statusTag: e.target.value as NewsStatusTag,
                  }))
                }
                className={INPUT_CLASS}
              >
                <option value="open">เปิดรับสมัคร</option>
                <option value="upcoming">กำลังจะเปิดรับ</option>
                <option value="exam_date">วันสอบข้อเขียน</option>
                <option value="candidate_list">ประกาศรายชื่อ</option>
                <option value="study_guide">แนวข้อสอบ &amp; สรุปเนื้อหา</option>
                <option value="closed">ปิดรับสมัครแล้ว</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isPinned: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>ปักหมุดไว้บนสุดของตารางข่าวสาร</span>
              </label>
            </div>

            <div>
              <label htmlFor="news-agency-pick" className="mb-1 block text-xs font-bold text-slate-700">
                เลือกหน่วยงานจากรายการ (ช่วยกรอกเร็ว)
              </label>
              <select
                id="news-agency-pick"
                value={form.agencySlug}
                onChange={(e) => {
                  const slug = e.target.value;
                  if (slug === CUSTOM_AGENCY_VALUE) {
                    const wasFromList = allAgencyChoices.some(
                      (a) => a.title === form.agencyName,
                    );
                    setForm((p) => ({
                      ...p,
                      agencySlug: CUSTOM_AGENCY_VALUE,
                      agencyName: wasFromList ? "" : p.agencyName,
                    }));
                    window.requestAnimationFrame(() => {
                      agencyNameInputRef.current?.focus();
                    });
                    return;
                  }
                  const found = allAgencyChoices.find((a) => a.slug === slug);
                  setForm((p) => ({
                    ...p,
                    agencySlug: slug,
                    agencyName: found ? found.title : p.agencyName,
                  }));
                }}
                className={INPUT_CLASS}
              >
                <option value="">— เลือกหน่วยงาน —</option>
                {allAgencyChoices.map((agency) => (
                  <option key={agency.slug} value={agency.slug}>
                    {agency.title}
                  </option>
                ))}
                <option value={CUSTOM_AGENCY_VALUE}>กรมอื่นๆ / เพิ่มเอง</option>
              </select>
            </div>

            <div>
              <label htmlFor="news-agency-name" className="mb-1 block text-xs font-bold text-slate-700">
                ชื่อหน่วยงาน <span className="text-rose-600">*</span>
              </label>
              <input
                ref={agencyNameInputRef}
                id="news-agency-name"
                type="text"
                required
                value={form.agencyName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, agencyName: e.target.value }))
                }
                placeholder="เช่น กรมโยธาธิการและผังเมือง หรือชื่อหน่วยงานอื่นๆ"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-position" className="mb-1 block text-xs font-bold text-slate-700">
                ตำแหน่ง <span className="text-rose-600">*</span>
              </label>
              <input
                id="news-position"
                type="text"
                required
                value={form.position}
                onChange={(e) =>
                  setForm((p) => ({ ...p, position: e.target.value }))
                }
                placeholder="เช่น นายช่างโยธาปฏิบัติงาน (วุฒิ ปวส.)"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-openings" className="mb-1 block text-xs font-bold text-slate-700">
                จำนวนที่รับ (อัตรา)
              </label>
              <input
                id="news-openings"
                type="text"
                value={form.openings}
                onChange={(e) =>
                  setForm((p) => ({ ...p, openings: e.target.value }))
                }
                placeholder="เช่น 12 อัตรา"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-salary" className="mb-1 block text-xs font-bold text-slate-700">
                เงินเดือน
              </label>
              <input
                id="news-salary"
                type="text"
                value={form.salary}
                onChange={(e) =>
                  setForm((p) => ({ ...p, salary: e.target.value }))
                }
                placeholder="เช่น 13,920 - 15,320 บาท"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="news-published-date" className="mb-1 block text-xs font-bold text-slate-700">
                วันประกาศ
              </label>
              <input
                id="news-published-date"
                type="date"
                value={form.publishedDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, publishedDate: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-open-date" className="mb-1 block text-xs font-bold text-slate-700">
                วันเปิดรับสมัคร
              </label>
              <input
                id="news-open-date"
                type="date"
                value={form.openDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, openDate: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-close-date" className="mb-1 block text-xs font-bold text-slate-700">
                วันปิดรับสมัคร (นับถอยหลังอัตโนมัติ)
              </label>
              <input
                id="news-close-date"
                type="date"
                value={form.closeDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, closeDate: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-exam-date" className="mb-1 block text-xs font-bold text-slate-700">
                วันสอบ / วันประกาศรายชื่อ
              </label>
              <input
                id="news-exam-date"
                type="date"
                value={form.examDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, examDate: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="news-topics" className="mb-1 block text-xs font-bold text-slate-700">
              แนวข้อสอบ / หัวข้อสอบ
            </label>
            <textarea
              id="news-topics"
              rows={3}
              value={form.examTopics}
              onChange={(e) =>
                setForm((p) => ({ ...p, examTopics: e.target.value }))
              }
              placeholder="เช่น พ.ร.บ.ควบคุมอาคาร, เขียนแบบ, งานสำรวจรังวัด, ประมาณราคา, พ.ร.บ.จัดซื้อจัดจ้างฯ"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="news-link-label" className="mb-1 block text-xs font-bold text-slate-700">
                ชื่อปุ่มลิงก์
              </label>
              <input
                id="news-link-label"
                type="text"
                value={form.linkLabel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, linkLabel: e.target.value }))
                }
                placeholder="ดูประกาศ / ดูรายชื่อ"
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="news-drive" className="mb-1 block text-xs font-bold text-slate-700">
                URL ลิงก์ประกาศ / Google Drive (http:// หรือ https://)
              </label>
              <input
                id="news-drive"
                type="url"
                value={form.driveUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, driveUrl: e.target.value }))
                }
                placeholder="https://drive.google.com/..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="ed-btn-secondary"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="ed-btn-primary disabled:opacity-60"
            >
              {submitting ? "กำลังบันทึก..." : "บันทึกประกาศข่าว"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
