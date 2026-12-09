"use client";

import { useEffect, useRef, useState } from "react";

import { useAdvisorUi } from "@/components/app-shell/AdvisorContext";
import { sessionHeaders } from "@/lib/client-session";

type Turn = { role: "user" | "model"; text: string };

const WELCOME =
  "สวัสดีครับ วันนี้ให้ช่วยเหลือติว มีคำถามอะไรเกี่ยวกับงานโยธา ถามมาได้เลยครับ";

export function AdvisorScreen() {
  const { context } = useAdvisorUi();
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.classList.add("advisor-screen-active");
    return () => document.body.classList.remove("advisor-screen-active");
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, loading]);

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) {
      return;
    }
    setError(null);
    const nextTurns: Turn[] = [...turns, { role: "user", text: trimmed }];
    setTurns(nextTurns);
    setLoading(true);
    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({
          message: trimmed,
          history: nextTurns.slice(0, -1),
          context: {
            pathname: context.pathname || "/advisor",
            departmentCode: context.departmentCode,
            departmentTitle: context.departmentTitle,
            pageLabel: "AI ที่ปรึกษา",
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

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input;
    setInput("");
    void sendText(text);
  }

  return (
    <div className="advisor-screen">
      <div ref={scrollRef} className="advisor-chat">
        <div className="advisor-bubble advisor-bubble-ai">
          <p>{WELCOME}</p>
        </div>

        {turns.map((t, i) => (
          <div
            key={`${t.role}-${i}`}
            className={`advisor-bubble ${
              t.role === "user" ? "advisor-bubble-user" : "advisor-bubble-ai"
            }`}
          >
            <p>{t.text}</p>
          </div>
        ))}

        {loading ? (
          <div className="advisor-bubble advisor-bubble-ai">
            <p className="advisor-typing">กำลังคิดคำตอบ…</p>
          </div>
        ) : null}

        {error ? (
          <p className="advisor-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <form className="advisor-composer" onSubmit={onSubmit}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="พิมพ์ข้อความของคุณที่นี่..."
          className="advisor-input"
          enterKeyHint="send"
          autoComplete="off"
        />
        <button
          type="submit"
          className="advisor-send"
          disabled={loading || !input.trim()}
          aria-label="ส่งข้อความ"
        >
          <SendIcon />
        </button>
      </form>
    </div>
  );
}

function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 11.5L20 4l-4.5 16-3.2-6.2L4 11.5z"
        fill="currentColor"
      />
    </svg>
  );
}