"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ExamZoneTopNav } from "@/components/exam/ExamZoneTopNav";
import { MediaBlock } from "@/components/MediaBlock";
import { readLocalPreferences } from "@/lib/learner-preferences";
import { sessionHeaders } from "@/lib/client-session";
import { patchLearnerPreferences } from "@/lib/sync-preferences";
import type { ExamQuestionPublic } from "@/types/exam";

type ReviewGroup = {
  subject: { slug: string; title: string };
  questions: ExamQuestionPublic[];
};

type AgencyOption = { slug: string; title: string };

type FlatQuestion = ExamQuestionPublic & {
  subjectTitle: string;
};

export function ReviewPanel() {
  const router = useRouter();
  const [groups, setGroups] = useState<ReviewGroup[]>([]);
  const [agencies, setAgencies] = useState<AgencyOption[]>([]);
  const [agencySlug, setAgencySlug] = useState(
    () => readLocalPreferences().needsRetryAgency ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);

  const load = useCallback(async () => {
    const qs = agencySlug ? `?agency=${encodeURIComponent(agencySlug)}` : "";
    const response = await fetch(`/api/review/wrong${qs}`, {
      headers: sessionHeaders(),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "โหลดข้อผิดไม่สำเร็จ");
      return;
    }
    setError(null);
    setGroups(data.groups ?? []);
    setFocusIndex(0);
  }, [agencySlug]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/exam-guidelines/readiness");
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      const list = (data.agencies ?? [])
        .filter((a: { hasPublished: boolean }) => a.hasPublished)
        .map((a: { slug: string; title: string }) => ({
          slug: a.slug,
          title: a.title,
        }));
      setAgencies(list);
    })();
  }, []);

  const flatQuestions = useMemo(() => {
    const list: FlatQuestion[] = [];
    for (const group of groups) {
      for (const q of group.questions) {
        list.push({ ...q, subjectTitle: group.subject.title });
      }
    }
    return list;
  }, [groups]);

  const total = flatQuestions.length;
  const safeIndex = Math.min(Math.max(0, focusIndex), Math.max(0, total - 1));

  function onAgencyChange(value: string) {
    setAgencySlug(value);
    void patchLearnerPreferences({ needsRetryAgency: value || undefined });
  }

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/exam");
  }

  function goToIndex(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= flatQuestions.length) {
      return;
    }
    const q = flatQuestions[nextIndex];
    if (!q) {
      return;
    }
    setFocusIndex(nextIndex);
    const el = document.getElementById(`review-q-${q.id}`);
    el?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  return (
    <div className="review-panel-shell space-y-6">
      <ExamZoneTopNav
        onBack={goBack}
        onPrev={() => goToIndex(safeIndex - 1)}
        onNext={() => goToIndex(safeIndex + 1)}
        prevDisabled={total === 0 || safeIndex <= 0}
        nextDisabled={total === 0 || safeIndex >= total - 1}
        countLabel={total > 0 ? `${safeIndex + 1}/${total}` : "—"}
        prevAriaLabel="ข้อก่อนหน้า"
        nextAriaLabel="ข้อถัดไป"
        title="ทวนข้อผิด"
      />

      {error ? <p className="text-red-700">{error}</p> : null}

      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-800">
          กรองตามกรม (ถ้ามีข้อสอบกรม)
        </span>
        <select
          value={agencySlug}
          onChange={(e) => onAgencyChange(e.target.value)}
          className="tap-target w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
        >
          <option value="">ทุกวิชา/ทุกกรม</option>
          {agencies.map((a) => (
            <option key={a.slug} value={a.slug}>
              {a.title}
            </option>
          ))}
        </select>
      </label>

      {groups.length === 0 ? (
        <p className="text-slate-600">
          ยังไม่มีข้อผิดในรอบนี้ — ทำข้อสอบและส่งชุดก่อน
        </p>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.subject.slug} className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 md:text-xl">
                {group.subject.title}
              </h2>
              {group.questions.map((q) => (
                <article
                  key={q.id}
                  id={`review-q-${q.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <p className="text-sm text-slate-500">ข้อ {q.ordinal}</p>
                  <p className="mt-1 font-medium">{q.stem}</p>
                  <MediaBlock media={q.media} />
                  <ul className="mt-2 text-sm text-slate-700">
                    {q.choices.map((c) => (
                      <li key={c.key}>
                        {c.key}. {c.label}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </section>
          ))}
        </div>
      )}

      <p className="text-xs text-slate-500">
        โหมดทวนนี้ยังไม่เฉลยคำตอบ — ดูเฉลยครบได้ที่หน้าผลสอบหลังส่งชุด
      </p>
    </div>
  );
}
