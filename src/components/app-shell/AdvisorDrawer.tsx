"use client";

import { useEffect, useRef, useState } from "react";

import { sessionHeaders } from "@/lib/client-session";

import { useAdvisorUi } from "./AdvisorContext";

type Turn = { role: "user" | "model"; text: string };

export function AdvisorDrawer() {
  const { advisorOpen, setAdvisorOpen, context } = useAdvisorUi();
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (advisorOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [advisorOpen, turns]);

  if (!advisorOpen) {
    return null;
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) {
      return;
    }
    setInput("");
    setError(null);
    const nextTurns: Turn[] = [...turns, { role: "user", text }];
    setTurns(nextTurns);
    setLoading(true);
    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({
          message: text,
          history: nextTurns.slice(0, -1),
          context: {
            pathname: context.pathname,
            departmentCode: context.departmentCode,
            departmentTitle: context.departmentTitle,
            pageLabel: context.pageLabel,
            attemptId: context.attemptId,
            examPhase: context.examPhase,
            questionSummary: context.questionSummary,
            topicTitle: context.topicTitle,
            lastScorePercent: context.lastScorePercent,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "ส่งคำถามไม่สำเร็จ");
        return;
      }
      setTurns((prev) => [
        ...prev,
        { role: "model", text: data.reply as string },
      ]);
    } catch {
      setError("เชื่อมต่อ AI ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  const deptLabel =
    context.departmentTitle ?? context.departmentCode ?? "ยังไม่ระบุกรม";

  return (
  <>
    <button
      type="button"
      aria-label="ปิด"
      className="fixed inset-0 z-40 bg-slate-900/40"
      onClick={() => setAdvisorOpen(false)}
    />
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="advisor-title"
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[min(85vh,640px)] flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl safe-bottom md:inset-x-auto md:left-1/2 md:top-[10vh] md:bottom-auto md:w-full md:max-w-lg md:-translate-x-1/2 md:rounded-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <h2 id="advisor-title" className="text-base font-bold text-slate-900">
            AI ที่ปรึกษา
          </h2>
          <p className="truncate text-xs text-slate-600">
            {context.pageLabel} · กรม: {deptLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdvisorOpen(false)}
          className="tap-target rounded-lg px-3 py-1 text-sm text-slate-600 hover:bg-slate-100"
        >
          ปิด
        </button>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto px-4 py-3"
      >
        {turns.length === 0 ? (
          <p className="text-sm text-slate-600">
            ถามเทคนิคการคิดข้อ กฎหมาย หรือขออธิบายหัวข้อที่ยังไม่เข้าใจ —
            ระบบส่งบริบทกรมและหน้าปัจจุบันให้ AI โดยอัตโนมัติ
          </p>
        ) : null}
        {turns.map((t, i) => (
          <div
            key={i}
            className={`rounded-xl px-3 py-2 text-sm leading-relaxed ${
              t.role === "user"
                ? "ml-6 bg-sky-100 text-sky-950"
                : "mr-6 bg-slate-100 text-slate-900"
            }`}
          >
            {t.text}
          </div>
        ))}
        {loading ? (
          <p className="text-sm text-slate-500">กำลังคิดคำตอบ…</p>
        ) : null}
        {error ? (
          <p className="text-sm text-rose-700">{error}</p>
        ) : null}
      </div>

      <div className="border-t border-slate-200 p-3">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={2}
            placeholder="พิมพ์คำถาม…"
            className="min-h-[2.75rem] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-base"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <button
            type="button"
            disabled={loading || !input.trim()}
            onClick={() => void send()}
            className="tap-target shrink-0 rounded-xl bg-sky-700 px-4 font-semibold text-white disabled:opacity-50"
          >
            ส่ง
          </button>
        </div>
      </div>
    </div>
  </>
  );
}