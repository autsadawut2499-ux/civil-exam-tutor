"use client";

import { useEffect, useState, type FormEvent } from "react";

import { isValidExternalUrlOrEmpty } from "@/lib/applications-utils";
import type {
  ApplicationStatus,
  ExamApplication,
  ExamApplicationInput,
  ExamResultStatus,
} from "@/types/application";

type Props = {
  open: boolean;
  editing: ExamApplication | null;
  onClose: () => void;
  onSubmit: (payload: ExamApplicationInput) => Promise<void>;
};

type FormState = {
  agencyName: string;
  position: string;
  documentUrl: string;
  announcementUrl: string;
  salary: string;
  openings: string;
  openDate: string;
  closeDate: string;
  applicationStatus: ApplicationStatus;
  announcementListDate: string;
  eligibleListUrl: string;
  writtenExamDate: string;
  interviewDate: string;
  examLocation: string;
  examStatus: ExamResultStatus;
  examMapUrl: string;
  notes: string;
};

function emptyForm(): FormState {
  return {
    agencyName: "",
    position: "",
    documentUrl: "",
    announcementUrl: "",
    salary: "",
    openings: "",
    openDate: "",
    closeDate: "",
    applicationStatus: "not_applied",
    announcementListDate: "",
    eligibleListUrl: "",
    writtenExamDate: "",
    interviewDate: "",
    examLocation: "",
    examStatus: "pending",
    examMapUrl: "",
    notes: "",
  };
}

function fromApplication(item: ExamApplication): FormState {
  return {
    agencyName: item.agencyName,
    position: item.position,
    documentUrl: item.documentUrl ?? "",
    announcementUrl: item.announcementUrl ?? "",
    salary: item.salary ?? "",
    openings: item.openings ?? "",
    openDate: item.openDate ?? "",
    closeDate: item.closeDate ?? "",
    applicationStatus: item.applicationStatus,
    announcementListDate: item.announcementListDate ?? "",
    eligibleListUrl: item.eligibleListUrl ?? "",
    writtenExamDate: item.writtenExamDate ?? "",
    interviewDate: item.interviewDate ?? "",
    examLocation: item.examLocation ?? "",
    examStatus: item.examStatus,
    examMapUrl: item.examMapUrl ?? "",
    notes: item.notes ?? "",
  };
}

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

const LABEL_CLASS = "mb-1 block text-xs font-semibold text-slate-700";

function DateOrTextField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  const isoValue = /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
    ? value.trim()
    : "";

  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <div className="flex gap-1.5">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={INPUT_CLASS}
        />
        <input
          type="date"
          aria-label={`เลือกปฏิทินสำหรับ${label}`}
          value={isoValue}
          onChange={(e) => onChange(e.target.value)}
          className="w-10 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-1.5 py-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          title="เลือกวันที่จากปฏิทิน"
        />
      </div>
    </div>
  );
}

export function ApplicationFormModal({
  editing,
  onClose,
  onSubmit,
}: Omit<Props, "open">) {
  const [form, setForm] = useState<FormState>(() =>
    editing ? fromApplication(editing) : emptyForm(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [submitting, onClose]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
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

    const urlChecks: Array<[string, string]> = [
      ["ลิงก์เอกสาร", form.documentUrl],
      ["ลิงก์ประกาศ", form.announcementUrl],
      ["รายชื่อผู้มีสิทธิ์สอบ (Google Drive)", form.eligibleListUrl],
      ["พิกัดที่สอบข้อเขียน (Google Maps)", form.examMapUrl],
    ];
    for (const [label, val] of urlChecks) {
      if (!isValidExternalUrlOrEmpty(val)) {
        setError(`${label} ต้องเป็นลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://`);
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmit({
        agencyName: form.agencyName.trim(),
        position: form.position.trim(),
        documentUrl: form.documentUrl.trim() || null,
        announcementUrl: form.announcementUrl.trim() || null,
        salary: form.salary.trim() || null,
        openings: form.openings.trim() || null,
        openDate: form.openDate.trim() || null,
        closeDate: form.closeDate.trim() || null,
        applicationStatus: form.applicationStatus,
        announcementListDate: form.announcementListDate.trim() || null,
        eligibleListUrl: form.eligibleListUrl.trim() || null,
        writtenExamDate: form.writtenExamDate.trim() || null,
        interviewDate: form.interviewDate.trim() || null,
        examLocation: form.examLocation.trim() || null,
        examStatus: form.examStatus,
        examMapUrl: form.examMapUrl.trim() || null,
        notes: form.notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกข้อมูลได้",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="application-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="application-modal-title"
              className="text-base font-extrabold text-slate-900 sm:text-lg"
            >
              {editing ? "แก้ไขรายการสมัครสอบ" : "เพิ่มรายการสมัครสอบใหม่"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              บันทึกข้อมูลลงฐานข้อมูล Neon — ลิงก์ภายนอกรองรับ http:// และ https://
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="ปิดหน้าต่าง"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            ) : null}

            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                1. ข้อมูลหน่วยงานและตำแหน่ง
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="app-agencyName" className={LABEL_CLASS}>
                    ชื่อหน่วยงาน <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="app-agencyName"
                    type="text"
                    required
                    value={form.agencyName}
                    onChange={(e) => update("agencyName", e.target.value)}
                    placeholder="เช่น กรมโยธาธิการและผังเมือง"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-position" className={LABEL_CLASS}>
                    ตำแหน่ง <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="app-position"
                    type="text"
                    required
                    value={form.position}
                    onChange={(e) => update("position", e.target.value)}
                    placeholder="เช่น นายช่างโยธาปฏิบัติงาน"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-salary" className={LABEL_CLASS}>
                    เงินเดือน
                  </label>
                  <input
                    id="app-salary"
                    type="text"
                    value={form.salary}
                    onChange={(e) => update("salary", e.target.value)}
                    placeholder="เช่น 13,920 - 15,320 บาท"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-openings" className={LABEL_CLASS}>
                    จำนวนที่รับ
                  </label>
                  <input
                    id="app-openings"
                    type="text"
                    value={form.openings}
                    onChange={(e) => update("openings", e.target.value)}
                    placeholder="เช่น 15 อัตรา"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </section>

            <section className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                2. ช่วงเวลารับสมัครและสถานะ
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="app-openDate" className={LABEL_CLASS}>
                    วันเปิดรับสมัคร
                  </label>
                  <input
                    id="app-openDate"
                    type="date"
                    value={form.openDate}
                    onChange={(e) => update("openDate", e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-closeDate" className={LABEL_CLASS}>
                    วันปิดรับสมัคร
                  </label>
                  <input
                    id="app-closeDate"
                    type="date"
                    value={form.closeDate}
                    onChange={(e) => update("closeDate", e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-applicationStatus" className={LABEL_CLASS}>
                    สถานะปัจจุบัน
                  </label>
                  <select
                    id="app-applicationStatus"
                    value={form.applicationStatus}
                    onChange={(e) =>
                      update(
                        "applicationStatus",
                        e.target.value as ApplicationStatus,
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="not_applied">ยังไม่สมัคร</option>
                    <option value="applied">สมัครแล้ว</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="app-examStatus" className={LABEL_CLASS}>
                    สถานะการสอบ
                  </label>
                  <select
                    id="app-examStatus"
                    value={form.examStatus}
                    onChange={(e) =>
                      update("examStatus", e.target.value as ExamResultStatus)
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="pending">รอผล/ยังไม่สอบ</option>
                    <option value="passed">สอบผ่าน</option>
                    <option value="failed">สอบไม่ผ่าน</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                3. กำหนดการสอบและสถานที่สอบ
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DateOrTextField
                  id="app-announcementListDate"
                  label="วันประกาศรายชื่อ"
                  value={form.announcementListDate}
                  onChange={(v) => update("announcementListDate", v)}
                  placeholder="YYYY-MM-DD หรือข้อความ"
                />
                <DateOrTextField
                  id="app-writtenExamDate"
                  label="วันที่สอบข้อเขียน"
                  value={form.writtenExamDate}
                  onChange={(v) => update("writtenExamDate", v)}
                  placeholder="YYYY-MM-DD หรือข้อความ"
                />
                <DateOrTextField
                  id="app-interviewDate"
                  label="วันที่สอบสัมภาษณ์"
                  value={form.interviewDate}
                  onChange={(v) => update("interviewDate", v)}
                  placeholder="YYYY-MM-DD หรือข้อความ"
                />
                <div>
                  <label htmlFor="app-examLocation" className={LABEL_CLASS}>
                    สถานที่สอบ
                  </label>
                  <input
                    id="app-examLocation"
                    type="text"
                    value={form.examLocation}
                    onChange={(e) => update("examLocation", e.target.value)}
                    placeholder="เช่น ศูนย์สอบ ม.ธรรมศาสตร์ รังสิต"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </section>

            <section className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                4. ลิงก์เอกสาร รายชื่อผู้มีสิทธิ์สอบ และพิกัด
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="app-documentUrl" className={LABEL_CLASS}>
                    ลิงก์เอกสาร
                  </label>
                  <input
                    id="app-documentUrl"
                    type="url"
                    value={form.documentUrl}
                    onChange={(e) => update("documentUrl", e.target.value)}
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-announcementUrl" className={LABEL_CLASS}>
                    ลิงก์ประกาศ
                  </label>
                  <input
                    id="app-announcementUrl"
                    type="url"
                    value={form.announcementUrl}
                    onChange={(e) => update("announcementUrl", e.target.value)}
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-eligibleListUrl" className={LABEL_CLASS}>
                    รายชื่อผู้มีสิทธิ์สอบ (ลิงก์ Google Drive)
                  </label>
                  <input
                    id="app-eligibleListUrl"
                    type="url"
                    value={form.eligibleListUrl}
                    onChange={(e) => update("eligibleListUrl", e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="app-examMapUrl" className={LABEL_CLASS}>
                    พิกัดที่สอบข้อเขียน (Google Maps)
                  </label>
                  <input
                    id="app-examMapUrl"
                    type="url"
                    value={form.examMapUrl}
                    onChange={(e) => update("examMapUrl", e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="app-notes" className={LABEL_CLASS}>
                  หมายเหตุ
                </label>
                <textarea
                  id="app-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                  placeholder="บันทึกเพิ่มเติม เช่น ค่าธรรมเนียม เอกสารที่ต้องเตรียม หรือเลขประจำตัวสอบ"
                  className={INPUT_CLASS}
                />
              </div>
            </section>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="ed-btn-secondary"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="ed-btn-primary disabled:opacity-60"
            >
              {submitting
                ? "กำลังบันทึก..."
                : editing
                  ? "บันทึกการแก้ไข"
                  : "เพิ่มรายการ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
