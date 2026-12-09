"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PROFESSIONAL_CIVIL_SUBJECTS } from "@/modules/subjects/catalog";
import { sessionHeaders } from "@/lib/client-session";
import { readLocalPreferences } from "@/lib/learner-preferences";
import { patchLearnerPreferences } from "@/lib/sync-preferences";
import type { ProfessionalSubjectSlug, SourceDocumentInput } from "@/types/exam";
import type { LearnerBootstrapResponse } from "@/types/learner";

type GuidelineReadyRow = {
  slug: string;
  title: string;
  hasPublished: boolean;
};

type SyllabusPreview = {
  rawCount: number;
  items: { syllabus_item_id: number; title: string; category: string }[];
};

const initialPrefs = () => readLocalPreferences();

export function GenerateForm() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"agency" | "subject">(
    () => initialPrefs().generateMode ?? "agency",
  );
  const [agencies, setAgencies] = useState<GuidelineReadyRow[]>([]);
  const [agencySlug, setAgencySlug] = useState(
    () => initialPrefs().departmentCode ?? "",
  );
  const [syllabusPreview, setSyllabusPreview] = useState<SyllabusPreview | null>(
    null,
  );
  const [subjectSlug, setSubjectSlug] = useState<ProfessionalSubjectSlug>(
    () =>
      (initialPrefs().subjectSlug as ProfessionalSubjectSlug) ??
      "materials-concrete-technology",
  );
  const [questionCount, setQuestionCount] = useState(100);
  const [difficulty, setDifficulty] = useState(
    () => initialPrefs().difficulty ?? "mixed",
  );
  const [customJson, setCustomJson] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sampleSlugs, setSampleSlugs] = useState<string[]>([]);

  useEffect(() => {
    const fromQuery = searchParams.get("agency");
    if (fromQuery) {
      setAgencySlug(fromQuery);
      setMode("agency");
    }
  }, [searchParams]);

  useEffect(() => {
    void (async () => {
      const [catalogRes, readyRes] = await Promise.all([
        fetch("/api/subjects/catalog"),
        fetch("/api/exam-guidelines/readiness"),
      ]);
      if (catalogRes.ok) {
        const data = await catalogRes.json();
        const slugs = (data.subjects ?? []).map((s: { slug: string }) => s.slug);
        setSampleSlugs(slugs);
      }
      if (readyRes.ok) {
        const data = await readyRes.json();
        const published = (data.agencies ?? []).filter(
          (a: GuidelineReadyRow) => a.hasPublished,
        ) as GuidelineReadyRow[];
        setAgencies(published);
        if (!agencySlug && published[0]?.slug) {
          setAgencySlug(published[0].slug);
        }
      }
    })();
  }, [agencySlug]);

  useEffect(() => {
    function onReady(e: Event) {
      const detail = (e as CustomEvent<LearnerBootstrapResponse>).detail;
      const p = detail.preferences;
      if (p.generateMode) {
        setMode(p.generateMode);
      }
      if (p.departmentCode) {
        setAgencySlug(p.departmentCode);
      }
      if (p.difficulty) {
        setDifficulty(p.difficulty);
      }
    }
    window.addEventListener("civil-exam-learner-ready", onReady);
    return () => window.removeEventListener("civil-exam-learner-ready", onReady);
  }, []);

  useEffect(() => {
    void patchLearnerPreferences({
      generateMode: mode,
      departmentCode: agencySlug || undefined,
      difficulty,
      subjectSlug: mode === "subject" ? subjectSlug : undefined,
    });
  }, [mode, agencySlug, difficulty, subjectSlug]);

  useEffect(() => {
    if (mode !== "agency" || !agencySlug) {
      setSyllabusPreview(null);
      return;
    }
    void (async () => {
      const response = await fetch(`/api/agencies/${agencySlug}/syllabus`);
      if (!response.ok) {
        setSyllabusPreview(null);
        return;
      }
      const data = await response.json();
      setSyllabusPreview({
        rawCount: data.rawCount ?? 0,
        items: (data.items ?? []).slice(0, 8),
      });
    })();
  }, [mode, agencySlug]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const body: Record<string, unknown> = { questionCount };

    if (mode === "agency") {
      if (!agencySlug) {
        setError("เลือกหน่วยงานที่มีแนวทาง published");
        setLoading(false);
        return;
      }
      body.agencySlug = agencySlug;
      body.difficulty = difficulty;
    } else if (customJson.trim()) {
      try {
        body.source = JSON.parse(customJson) as SourceDocumentInput;
      } catch {
        setError("JSON เนื้อหาไม่ถูกต้อง");
        setLoading(false);
        return;
      }
    } else if (sampleSlugs.includes(subjectSlug)) {
      body.sampleSlug = subjectSlug;
    } else {
      body.sampleSlug = subjectSlug;
    }

    const response = await fetch("/api/generate", {
      method: "POST",
      headers: sessionHeaders(),
      body: JSON.stringify(body),
    });
    const data = await response.json();
    setLoading(false);

    if (!response.ok) {
      setError(data.error ?? "สร้างข้อสอบไม่สำเร็จ");
      return;
    }

    if (data.agency) {
      setMessage(
        `บันทึกข้อสอบ ${data.questionCount} ข้อ — ${data.agency.title} (แนวทาง rev ${data.guidelineRevisionNo}) · ชุด ${data.setId}`,
      );
    } else {
      setMessage(
        `บันทึกวิชา "${data.subject.title}" ลง Neon แล้ว ${data.questionCount} ข้อ · ชุด ${data.setId}`,
      );
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("agency")}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            mode === "agency"
              ? "bg-sky-700 text-white"
              : "border border-slate-300 bg-white text-slate-800"
          }`}
        >
          ตามหน่วยงาน/กรม
        </button>
        <button
          type="button"
          onClick={() => setMode("subject")}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            mode === "subject"
              ? "bg-sky-700 text-white"
              : "border border-slate-300 bg-white text-slate-800"
          }`}
        >
          ตามวิชาชีพ (เดิม)
        </button>
      </div>

      {mode === "agency" ? (
        <>
          <p className="text-sm text-slate-600">
            ดึง <strong>Syllabus</strong> จากตาราง{" "}
            <code className="text-xs">exam_syllabus_items</code> ของกรมที่เลือก
            (แยกกฎหมาย/ระเบียบต่อกรม) แล้วส่งให้ Gemini ตาม prompt แนวทางกรม
          </p>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-slate-800">หน่วยงาน</span>
            <select
              value={agencySlug}
              onChange={(e) => setAgencySlug(e.target.value)}
              className="tap-target w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            >
              {agencies.length === 0 ? (
                <option value="">ยังไม่มีกรมที่ publish แนวทาง</option>
              ) : (
                agencies.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.title}
                  </option>
                ))
              )}
            </select>
          </label>
          {syllabusPreview ? (
            <p className="text-xs text-slate-500">
              โหลดได้ {syllabusPreview.rawCount} รายการหัวข้อ/กฎหมาย — ตัวอย่าง:{" "}
              {syllabusPreview.items
                .map((i) => `${i.syllabus_item_id}. ${i.title.slice(0, 40)}…`)
                .join(" · ")}
            </p>
          ) : null}
          <label className="block space-y-1">
            <span className="text-sm font-medium text-slate-800">ระดับความยาก</span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="tap-target w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="mixed">ผสม (mixed)</option>
              <option value="easy">ง่าย</option>
              <option value="medium">ปานกลาง</option>
              <option value="hard">ยาก</option>
            </select>
          </label>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            หมวด <strong>วิชาชีพงานโยธา</strong> เท่านั้น — แยกรายวิชา
          </p>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-slate-800">รายวิชาชีพ</span>
            <select
              value={subjectSlug}
              onChange={(e) =>
                setSubjectSlug(e.target.value as ProfessionalSubjectSlug)
              }
              className="tap-target w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              disabled={Boolean(customJson.trim())}
            >
              {PROFESSIONAL_CIVIL_SUBJECTS.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.sortOrder}. {s.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-slate-800">
              หรือวาง JSON เนื้อหา
            </span>
            <textarea
              value={customJson}
              onChange={(e) => setCustomJson(e.target.value)}
              rows={6}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </label>
        </>
      )}

      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-800">
          จำนวนข้อ (สูงสุด 200)
        </span>
        <input
          type="number"
          min={1}
          max={200}
          value={questionCount}
          onChange={(e) => setQuestionCount(Number(e.target.value))}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </label>

      <button
        type="submit"
        disabled={loading || (mode === "agency" && !agencySlug)}
        className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
      >
        {loading ? "กำลังสร้างและบันทึก…" : "สร้างข้อสอบด้วย Gemini"}
      </button>

      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </form>
  );
}