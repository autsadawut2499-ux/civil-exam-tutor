"use client";

import { useState, type FormEvent } from "react";

import { HOME_AGENCY_OPTIONS } from "@/components/home/agency-home-options";
import { isValidExternalUrlOrEmpty } from "@/lib/applications-utils";
import type {
  NewsCategory,
  NewsPost,
  NewsPostInput,
  NewsStatusTag,
} from "@/types/news";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

type NewsFormState = {
  title: string;
  summary: string;
  category: NewsCategory;
  isPinned: boolean;
  agencySlug: string;
  publishedDate: string;
  statusTag: NewsStatusTag;
  driveUrl: string;
};

function buildInitial(item: NewsPost | null): NewsFormState {
  if (!item) {
    return {
      title: "",
      summary: "",
      category: "announcement",
      isPinned: false,
      agencySlug: "",
      publishedDate: "",
      statusTag: "none",
      driveUrl: "",
    };
  }
  return {
    title: item.title,
    summary: item.summary ?? "",
    category: item.category,
    isPinned: item.isPinned,
    agencySlug: item.agencySlug ?? "",
    publishedDate: item.publishedDate ?? "",
    statusTag: item.statusTag,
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

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError("กรุณากรอกหัวข้อข่าวหรือประกาศ");
      return;
    }
    if (!isValidExternalUrlOrEmpty(form.driveUrl)) {
      setError("ลิงก์ Google Drive ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น");
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        title: form.title.trim(),
        summary: form.summary.trim() || null,
        category: form.category,
        isPinned: form.isPinned || form.category === "pinned",
        agencySlug: form.agencySlug || null,
        publishedDate: form.publishedDate.trim() || null,
        statusTag: form.statusTag,
        driveUrl: form.driveUrl.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกข่าวสารได้",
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
      <div className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="news-modal-title" className="text-base font-extrabold text-slate-900">
            {initialItem ? "แก้ไขข่าวสาร / ประกาศ" : "เพิ่มข่าวสาร / ประกาศใหม่"}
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

          <div>
            <label htmlFor="news-title" className="mb-1 block text-xs font-bold text-slate-700">
              หัวข้อข่าว / ประกาศ <span className="text-rose-600">*</span>
            </label>
            <input
              id="news-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="เช่น ประกาศรับสมัครสอบนายช่างโยธา กรมโยธาธิการและผังเมือง"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="news-category" className="mb-1 block text-xs font-bold text-slate-700">
                ประเภทประกาศ
              </label>
              <select
                id="news-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    category: e.target.value as NewsCategory,
                  }))
                }
                className={INPUT_CLASS}
              >
                <option value="announcement">ข่าวสารประชาสัมพันธ์</option>
                <option value="exam_schedule">กำหนดการสอบ</option>
                <option value="pinned">ปักหมุด</option>
              </select>
            </div>

            <div>
              <label htmlFor="news-status" className="mb-1 block text-xs font-bold text-slate-700">
                สถานะ / แท็ก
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
                <option value="none">ไม่ระบุ</option>
                <option value="open">เปิดรับสมัครแล้ว</option>
                <option value="updated">อัปเดตล่าสุด</option>
                <option value="closed">ปิดรับสมัครแล้ว</option>
              </select>
            </div>

            <div>
              <label htmlFor="news-date" className="mb-1 block text-xs font-bold text-slate-700">
                วันที่ประกาศ
              </label>
              <input
                id="news-date"
                type="date"
                value={form.publishedDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, publishedDate: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="news-agency" className="mb-1 block text-xs font-bold text-slate-700">
                หน่วยงานที่เกี่ยวข้อง (ไม่บังคับ)
              </label>
              <select
                id="news-agency"
                value={form.agencySlug}
                onChange={(e) =>
                  setForm((p) => ({ ...p, agencySlug: e.target.value }))
                }
                className={INPUT_CLASS}
              >
                <option value="">— ไม่ระบุ —</option>
                {HOME_AGENCY_OPTIONS.map((agency) => (
                  <option key={agency.slug} value={agency.slug}>
                    {agency.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="news-drive" className="mb-1 block text-xs font-bold text-slate-700">
              ลิงก์ Google Drive / เอกสารแนบ (http:// หรือ https://)
            </label>
            <input
              id="news-drive"
              type="url"
              value={form.driveUrl}
              onChange={(e) => setForm((p) => ({ ...p, driveUrl: e.target.value }))}
              placeholder="https://drive.google.com/..."
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="news-summary" className="mb-1 block text-xs font-bold text-slate-700">
              รายละเอียดสั้นๆ (ไม่บังคับ)
            </label>
            <textarea
              id="news-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="สรุปกำหนดการ จำนวนอัตรา หรือรายละเอียดสำคัญ..."
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.isPinned || form.category === "pinned"}
              onChange={(e) =>
                setForm((p) => ({ ...p, isPinned: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>ปักหมุดไว้ด้านบนสุดของกระดานข่าวสาร</span>
          </label>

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
              {submitting ? "กำลังบันทึก..." : "บันทึกข่าวสาร"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
