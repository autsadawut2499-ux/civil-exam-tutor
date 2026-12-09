"use client";

import { useEffect, useState } from "react";

import { sessionHeaders } from "@/lib/client-session";
import { patchLearnerPreferences } from "@/lib/sync-preferences";

type SetRow = {
  id: string;
  title: string;
  targetCount: number;
  createdAt: string;
  subjectTitle: string;
};

type Props = {
  subjectSlug: string;
};

export function SubjectSetsPanel({ subjectSlug }: Props) {
  const [sets, setSets] = useState<SetRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/subjects/${subjectSlug}/sets`);
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "โหลดชุดสอบไม่สำเร็จ");
        return;
      }
      setSets(data.sets ?? []);
    })();
  }, [subjectSlug]);

  async function startExam(setId: string) {
    setStarting(setId);
    const response = await fetch("/api/exams/start", {
      method: "POST",
      headers: sessionHeaders(),
      body: JSON.stringify({ setId }),
    });
    const data = await response.json();
    setStarting(null);
    if (!response.ok) {
      setError(data.error ?? "เริ่มทำข้อสอบไม่สำเร็จ");
      return;
    }
    const setTitle = sets.find((s) => s.id === setId)?.title;
    void patchLearnerPreferences({
      inProgressAttemptId: data.attemptId,
      inProgressSetTitle: setTitle,
      subjectSlug,
    });
    window.location.href = `/exam/${data.attemptId}`;
  }

  if (error) {
    return <p className="text-red-700">{error}</p>;
  }

  if (sets.length === 0) {
    return (
      <p className="text-slate-600">
        ยังไม่มีชุดสอบสำหรับวิชานี้ — สร้างจากหน้า Generate
      </p>
    );
  }

  const subjectTitle = sets[0]?.subjectTitle ?? subjectSlug;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">{subjectTitle}</h1>
      <p className="text-sm text-slate-600">
        ชุดสอบแยกตามวิชา — ไม่ปนข้อจากวิชาอื่น
      </p>
      <ul className="space-y-3">
        {sets.map((set) => (
          <li
            key={set.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <p className="font-medium text-slate-900">{set.title}</p>
              <p className="text-sm text-slate-600">{set.targetCount} ข้อ</p>
            </div>
            <button
              type="button"
              onClick={() => void startExam(set.id)}
              disabled={starting === set.id}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {starting === set.id ? "กำลังเริ่ม…" : "เริ่มทำชุดนี้"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}