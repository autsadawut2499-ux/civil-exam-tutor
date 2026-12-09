"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { SubjectSummary } from "@/types/exam";

export function SubjectsPanel() {
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/subjects?track=professional-civil");
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "โหลดรายวิชาไม่สำเร็จ");
        return;
      }
      setSubjects(data.subjects ?? []);
    })();
  }, []);

  if (error) {
    return <p className="text-red-700">{error}</p>;
  }

  if (subjects.length === 0) {
    return (
      <p className="text-slate-600">
        ยังไม่พบรายวิชา — รัน{" "}
        <code className="rounded bg-slate-200 px-1">npm run db:seed-professional</code>{" "}
        หรือสร้างข้อสอบจากหน้า Generate
      </p>
    );
  }

  const trackTitle = subjects[0]?.track.title ?? "วิชาชีพงานโยธา";

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        หมวด {trackTitle} — 10 รายวิชาแยกกัน (ไม่ปนกฎหมาย/ระเบียบ)
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {subjects.map((subject) => (
          <li key={subject.id}>
            <Link
              href={`/subjects/${subject.slug}`}
              className="ed-card block p-4 transition hover:border-[var(--brand-blue-line)]"
            >
              <p className="text-xs font-medium text-sky-800">
                วิชาที่ {subject.sortOrder}
              </p>
              <h2 className="font-semibold text-slate-900">{subject.title}</h2>
              {subject.description ? (
                <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                  {subject.description}
                </p>
              ) : null}
              <p className="mt-2 text-sm text-slate-600">
                คลัง {subject.questionCount} ข้อ · ชุดสอบ {subject.setCount}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}