"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import { MediaBlock } from "@/components/MediaBlock";
import { useAdvisorActions } from "@/components/app-shell/AdvisorContext";
import { ExamZoneTopNav } from "@/components/exam/ExamZoneTopNav";
import { sessionHeaders } from "@/lib/client-session";
import {
  clearExamDraft,
  mergeAnswersWithDraft,
  mergeTimesWithDraft,
  readExamDraft,
  writeExamDraft,
} from "@/lib/exam-draft-storage";
import { writeLocalPreferences } from "@/lib/learner-preferences";
import type { ExamSessionPayload } from "@/types/exam";

type Props = {
  attemptId: string;
};

type Question = ExamSessionPayload["questions"][number];

const ExamQuestionCard = memo(function ExamQuestionCard({
  question,
  selected,
  onSelect,
  onFocusQuestion,
}: {
  question: Question;
  selected: string | null | undefined;
  onSelect: (questionId: string, key: string) => void;
  onFocusQuestion: (questionId: string) => void;
}) {
  return (
    <article
      id={`exam-q-${question.id}`}
      className="exam-feed-card"
      role="article"
      onFocusCapture={() => onFocusQuestion(question.id)}
    >
      <p className="exam-feed-stem">
        <span className="exam-feed-ordinal">{question.ordinal}.</span>{" "}
        {question.stem}
      </p>
      <MediaBlock media={question.media} />
      <ul className="exam-feed-choices">
        {question.choices.map((choice) => {
          const isSelected = selected === choice.key;
          return (
            <li key={choice.key}>
              <button
                type="button"
                onClick={() => onSelect(question.id, choice.key)}
                className={`exam-feed-choice tap-target ${isSelected ? "exam-feed-choice-selected" : ""}`}
              >
                <span className="exam-feed-choice-text">
                  <strong>{choice.key}.</strong> {choice.label}
                </span>
                {isSelected ? (
                  <span className="exam-feed-choice-check" aria-hidden>
                    ✓
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
});

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

type TimerMode = "stopwatch" | "countdown";

export function ExamPlayer({ attemptId }: Props) {
  const router = useRouter();
  const { setAdvisorOverlay } = useAdvisorActions();
  const [session, setSession] = useState<ExamSessionPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingLater, setSavingLater] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [timeByQuestion, setTimeByQuestion] = useState<Record<string, number>>(
    {},
  );
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<TimerMode>("stopwatch");
  const [timerSetupOpen, setTimerSetupOpen] = useState(false);
  const [setupHours, setSetupHours] = useState("0");
  const [setupMinutes, setSetupMinutes] = useState("60");
  const questionStartedAt = useRef<number>(0);
  const timerBaseSec = useRef(0);
  const timerAnchorAt = useRef<number | null>(null);
  const timerModeRef = useRef<TimerMode>("stopwatch");
  const activeQuestionId = useRef<string | null>(null);
  const answersRef = useRef(answers);
  const timesRef = useRef(timeByQuestion);
  const sessionRef = useRef(session);
  const persistInFlight = useRef<Promise<void> | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    timesRef.current = timeByQuestion;
  }, [timeByQuestion]);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const saveLocalDraft = useCallback(
    (
      nextAnswers: Record<string, string | null>,
      nextTimes: Record<string, number>,
    ) => {
      const setId = sessionRef.current?.setId;
      writeExamDraft({
        attemptId,
        setId,
        answers: nextAnswers,
        times: nextTimes,
        activeQuestionId: activeQuestionId.current,
        updatedAt: Date.now(),
      });
    },
    [attemptId],
  );

  const persistAnswers = useCallback(
    async (
      next: Record<string, string | null>,
      timesOverride?: Record<string, number>,
    ) => {
      const currentSession = sessionRef.current;
      if (!currentSession) {
        return;
      }
      const times = timesOverride ?? timesRef.current;
      saveLocalDraft(next, times);
      const run = async () => {
        await fetch(`/api/exams/${attemptId}/answers`, {
          method: "PUT",
          headers: sessionHeaders(),
          body: JSON.stringify({
            answers: currentSession.questions.map((q) => ({
              questionId: q.id,
              selectedKey: next[q.id] ?? null,
              timeSpentSec: times[q.id] ?? null,
            })),
          }),
        });
      };
      const pending = run().catch(() => {
        // local draft ยังอยู่ — จะซิงก์ใหม่เมื่อกลับมา
      });
      persistInFlight.current = pending;
      await pending;
    },
    [attemptId, saveLocalDraft],
  );

  /** ซิงก์เครือข่ายแบบ debounce — UI/local draft ยังอัปเดตทันที */
  const schedulePersistAnswers = useCallback(
    (
      next: Record<string, string | null>,
      timesOverride?: Record<string, number>,
    ) => {
      saveLocalDraft(next, timesOverride ?? timesRef.current);
      if (persistTimer.current) {
        clearTimeout(persistTimer.current);
      }
      persistTimer.current = setTimeout(() => {
        persistTimer.current = null;
        void persistAnswers(answersRef.current, timesRef.current);
      }, 280);
    },
    [persistAnswers, saveLocalDraft],
  );

  const flushDraftNow = useCallback(() => {
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
    if (activeQuestionId.current) {
      const elapsed = Math.max(
        1,
        Math.round((Date.now() - questionStartedAt.current) / 1000),
      );
      const qid = activeQuestionId.current;
      const nextTimes = {
        ...timesRef.current,
        [qid]: (timesRef.current[qid] ?? 0) + elapsed,
      };
      timesRef.current = nextTimes;
      setTimeByQuestion(nextTimes);
      questionStartedAt.current = Date.now();
      void persistAnswers(answersRef.current, nextTimes);
      return;
    }
    void persistAnswers(answersRef.current, timesRef.current);
  }, [persistAnswers]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    questionStartedAt.current = Date.now();
    const response = await fetch(`/api/exams/${attemptId}`, {
      headers: sessionHeaders(),
    });
    const data = await response.json();
    if (!response.ok) {
      const message = String(data.error ?? "");
      if (/already submitted/i.test(message)) {
        clearExamDraft(attemptId);
        writeLocalPreferences({
          inProgressAttemptId: undefined,
          inProgressSetTitle: undefined,
          lastSubmittedAttemptId: attemptId,
        });
        window.location.replace(`/exam/${attemptId}/result`);
        return;
      }
      setError(data.error ?? "โหลดข้อสอบไม่สำเร็จ");
      setLoading(false);
      return;
    }

    const draft = readExamDraft(attemptId);
    const mergedAnswers = mergeAnswersWithDraft(
      data.savedAnswers ?? {},
      draft,
    );
    const mergedTimes = mergeTimesWithDraft(data.savedTimes, draft);

    setSession(data);
    setAnswers(mergedAnswers);
    setTimeByQuestion(mergedTimes);
    writeLocalPreferences({
      inProgressAttemptId: attemptId,
      inProgressSetTitle: data.title,
    });
    writeExamDraft({
      attemptId,
      setId: data.setId,
      answers: mergedAnswers,
      times: mergedTimes,
      activeQuestionId: draft?.activeQuestionId ?? null,
      updatedAt: Date.now(),
    });

    // ซิงก์ขึ้น DB ถ้า local draft ต่างจากเซิร์ฟเวอร์
    const needsSync = Object.entries(mergedAnswers).some(([id, value]) => {
      const server = data.savedAnswers?.[id] ?? null;
      const merged = value ?? null;
      return merged !== server;
    });
    if (needsSync) {
      void fetch(`/api/exams/${attemptId}/answers`, {
        method: "PUT",
        headers: sessionHeaders(),
        body: JSON.stringify({
          answers: (data.questions as ExamSessionPayload["questions"]).map(
            (q) => ({
              questionId: q.id,
              selectedKey: mergedAnswers[q.id] ?? null,
              timeSpentSec: mergedTimes[q.id] ?? null,
            }),
          ),
        }),
        keepalive: true,
      });
    }

    setLoading(false);

    // เลื่อนไปข้อที่ค้าง / ข้อที่ draft จำไว้
    requestAnimationFrame(() => {
      const preferId =
        draft?.activeQuestionId &&
        (data.questions as ExamSessionPayload["questions"]).some(
          (q) => q.id === draft.activeQuestionId,
        )
          ? draft.activeQuestionId
          : ((data.questions as ExamSessionPayload["questions"]).find(
              (q) => !mergedAnswers[q.id],
            )?.id ??
            (data.questions as ExamSessionPayload["questions"])[0]?.id);
      if (!preferId) {
        return;
      }
      activeQuestionId.current = preferId;
      questionStartedAt.current = Date.now();
      const preferIndex = (
        data.questions as ExamSessionPayload["questions"]
      ).findIndex((q) => q.id === preferId);
      if (preferIndex >= 0) {
        setFocusIndex(preferIndex);
      }
      const el = document.getElementById(`exam-q-${preferId}`);
      el?.scrollIntoView({ block: "start", behavior: "auto" });
    });
  }, [attemptId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    document.body.classList.add("exam-feed-active");
    return () => {
      document.body.classList.remove("exam-feed-active");
    };
  }, []);

  useEffect(() => {
    timerModeRef.current = timerMode;
  }, [timerMode]);

  // นาฬิกาที่ผู้ใช้ควบคุมเอง — ไม่ผูกกับ submit/draft
  useEffect(() => {
    if (!timerRunning) {
      return;
    }
    const tick = () => {
      const anchor = timerAnchorAt.current;
      if (anchor == null) {
        return;
      }
      const delta = Math.floor((Date.now() - anchor) / 1000);
      if (timerModeRef.current === "countdown") {
        const next = Math.max(0, timerBaseSec.current - delta);
        setTimerSec(next);
        if (next <= 0) {
          timerBaseSec.current = 0;
          timerAnchorAt.current = null;
          setTimerRunning(false);
        }
        return;
      }
      setTimerSec(timerBaseSec.current + delta);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  function applyTimerSetup() {
    const hours = Math.max(0, Math.min(99, Number.parseInt(setupHours, 10) || 0));
    const minutes = Math.max(
      0,
      Math.min(59, Number.parseInt(setupMinutes, 10) || 0),
    );
    const total = hours * 3600 + minutes * 60;
    timerAnchorAt.current = null;
    setTimerRunning(false);
    if (total > 0) {
      timerBaseSec.current = total;
      timerModeRef.current = "countdown";
      setTimerMode("countdown");
      setTimerSec(total);
    } else {
      timerBaseSec.current = 0;
      timerModeRef.current = "stopwatch";
      setTimerMode("stopwatch");
      setTimerSec(0);
    }
    setTimerSetupOpen(false);
  }

  function toggleTimerRunning() {
    if (timerRunning) {
      // หยุด — ล็อกค่าปัจจุบัน
      const anchor = timerAnchorAt.current;
      if (anchor != null) {
        const delta = Math.floor((Date.now() - anchor) / 1000);
        if (timerMode === "countdown") {
          timerBaseSec.current = Math.max(0, timerBaseSec.current - delta);
        } else {
          timerBaseSec.current = timerBaseSec.current + delta;
        }
      }
      timerAnchorAt.current = null;
      setTimerSec(timerBaseSec.current);
      setTimerRunning(false);
      return;
    }
    if (timerMode === "countdown" && timerBaseSec.current <= 0) {
      setTimerSetupOpen(true);
      return;
    }
    timerAnchorAt.current = Date.now();
    setTimerRunning(true);
  }

  // บันทึกเมื่อสลับแท็บ / ซ่อนหน้า / ออกจากหน้า
  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === "hidden") {
        flushDraftNow();
      } else if (document.visibilityState === "visible") {
        questionStartedAt.current = Date.now();
      }
    }
    function onPageHide() {
      flushDraftNow();
    }
    function onBeforeUnload() {
      flushDraftNow();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (persistTimer.current) {
        clearTimeout(persistTimer.current);
        persistTimer.current = null;
      }
      flushDraftNow();
    };
  }, [flushDraftNow]);

  const answeredCount = useMemo(
    () =>
      Object.values(answers).filter((v) => v != null && v !== "").length,
    [answers],
  );

  const progressRatio = session
    ? Math.min(1, answeredCount / Math.max(1, session.totalQuestions))
    : 0;

  // อัปเดต advisor เฉพาะเมื่อข้อที่โฟกัสสำหรับ AI เปลี่ยน — ไม่ยิงทุกครั้งที่เปลี่ยนตัวเลือก
  const advisorQuestionId = useMemo(() => {
    if (!session?.questions[0]) {
      return null;
    }
    return (
      session.questions.find((item) => !answers[item.id])?.id ??
      session.questions[0].id
    );
  }, [session, answers]);

  useEffect(() => {
    if (!session || !advisorQuestionId) {
      return;
    }
    const q = session.questions.find((item) => item.id === advisorQuestionId);
    if (!q) {
      return;
    }
    const stem =
      q.stem.length > 280 ? `${q.stem.slice(0, 280)}…` : q.stem;
    setAdvisorOverlay({
      attemptId,
      examPhase: "taking",
      questionSummary: `ข้อ ${q.ordinal}/${session.totalQuestions}: ${stem}`,
      topicTitle: q.topic ?? undefined,
    });
  }, [attemptId, advisorQuestionId, session, setAdvisorOverlay]);

  const bumpTime = useCallback((questionId: string) => {
    const elapsed = Math.max(
      1,
      Math.round((Date.now() - questionStartedAt.current) / 1000),
    );
    setTimeByQuestion((prev) => {
      const next = {
        ...prev,
        [questionId]: (prev[questionId] ?? 0) + elapsed,
      };
      timesRef.current = next;
      return next;
    });
    questionStartedAt.current = Date.now();
  }, []);

  const focusQuestion = useCallback(
    (questionId: string) => {
      if (activeQuestionId.current && activeQuestionId.current !== questionId) {
        bumpTime(activeQuestionId.current);
      }
      activeQuestionId.current = questionId;
      questionStartedAt.current = Date.now();
      const idx = sessionRef.current?.questions.findIndex(
        (q) => q.id === questionId,
      );
      if (idx != null && idx >= 0) {
        setFocusIndex(idx);
      }
      saveLocalDraft(answersRef.current, timesRef.current);
    },
    [bumpTime, saveLocalDraft],
  );

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/exam");
  }

  function goToQuestionIndex(nextIndex: number) {
    const questions = sessionRef.current?.questions ?? [];
    if (nextIndex < 0 || nextIndex >= questions.length) {
      return;
    }
    const q = questions[nextIndex];
    if (!q) {
      return;
    }
    focusQuestion(q.id);
    setFocusIndex(nextIndex);
    const el = document.getElementById(`exam-q-${q.id}`);
    el?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  const selectChoice = useCallback(
    (questionId: string, key: string) => {
      focusQuestion(questionId);
      const next = { ...answersRef.current, [questionId]: key };
      setAnswers(next);
      answersRef.current = next;
      schedulePersistAnswers(next);
    },
    [focusQuestion, schedulePersistAnswers],
  );

  async function saveForLater() {
    if (!session || submitting || savingLater) {
      return;
    }
    setSavingLater(true);
    setError(null);
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
    if (activeQuestionId.current) {
      bumpTime(activeQuestionId.current);
    }
    await persistAnswers(answersRef.current, { ...timesRef.current });
    if (persistInFlight.current) {
      await persistInFlight.current;
    }
    writeLocalPreferences({
      inProgressAttemptId: attemptId,
      inProgressSetTitle: session.title,
    });
    router.push("/history");
  }

  async function submitExam() {
    if (!session || savingLater) {
      return;
    }
    const unanswered = session.totalQuestions - answeredCount;
    if (
      unanswered > 0 &&
      !confirm(`ยังไม่ได้ตอบ ${unanswered} ข้อ ต้องการส่งชุดข้อสอบหรือไม่?`)
    ) {
      return;
    }
    setSubmitting(true);
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
    if (activeQuestionId.current) {
      bumpTime(activeQuestionId.current);
    }
    const finalTimes = { ...timesRef.current };
    const finalAnswersPayload = session.questions.map((q) => ({
      questionId: q.id,
      selectedKey: answersRef.current[q.id] ?? null,
      timeSpentSec: finalTimes[q.id] ?? null,
    }));
    if (persistInFlight.current) {
      await persistInFlight.current;
    }
    const response = await fetch(`/api/exams/${attemptId}/submit`, {
      method: "POST",
      headers: sessionHeaders(),
      body: JSON.stringify({ answers: finalAnswersPayload }),
    });
    const data = await response.json();
    setSubmitting(false);
    if (!response.ok) {
      setError(data.error ?? "ส่งข้อสอบไม่สำเร็จ");
      return;
    }
    clearExamDraft(attemptId);
    writeLocalPreferences({
      inProgressAttemptId: undefined,
      inProgressSetTitle: undefined,
      lastSubmittedAttemptId: attemptId,
      lastScorePercent: data.scorePercent,
    });
    window.location.href = `/exam/${attemptId}/result`;
  }

  if (loading) {
    return (
      <div className="exam-feed-shell">
        <header className="exam-feed-header">
          <ExamZoneTopNav
            onBack={goBack}
            onPrev={() => undefined}
            onNext={() => undefined}
            prevDisabled
            nextDisabled
            title="กำลังโหลด…"
          />
        </header>
        <p className="exam-feed-status">กำลังโหลดชุดข้อสอบ…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="exam-feed-shell">
        <header className="exam-feed-header">
          <ExamZoneTopNav
            onBack={goBack}
            onPrev={() => undefined}
            onNext={() => undefined}
            prevDisabled
            nextDisabled
            title="เกิดข้อผิดพลาด"
          />
        </header>
        <p className="exam-feed-status exam-feed-status-error">{error}</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="exam-feed-shell">
        <header className="exam-feed-header">
          <ExamZoneTopNav
            onBack={goBack}
            onPrev={() => undefined}
            onNext={() => undefined}
            prevDisabled
            nextDisabled
            title="ไม่พบชุดข้อสอบ"
          />
        </header>
        <p className="exam-feed-status">ไม่พบชุดข้อสอบ</p>
      </div>
    );
  }

  const totalQuestions = session.questions.length;
  const safeFocus = Math.min(
    Math.max(0, focusIndex),
    Math.max(0, totalQuestions - 1),
  );

  return (
    <div className="exam-feed-shell">
      <header className="exam-feed-header">
        <ExamZoneTopNav
          onBack={goBack}
          onPrev={() => goToQuestionIndex(safeFocus - 1)}
          onNext={() => goToQuestionIndex(safeFocus + 1)}
          prevDisabled={safeFocus <= 0}
          nextDisabled={safeFocus >= totalQuestions - 1}
          countLabel={
            totalQuestions > 0 ? `${safeFocus + 1}/${totalQuestions}` : "—"
          }
          prevAriaLabel="ข้อก่อนหน้า"
          nextAriaLabel="ข้อถัดไป"
        />
        <div className="exam-feed-header-row">
          <p className="exam-feed-progress-label">
            ความคืบหน้าการตอบ ({answeredCount}/{session.totalQuestions})
          </p>
          <div className="exam-feed-timer-wrap">
            <div
              className={`exam-feed-timer ${timerMode === "countdown" && timerSec === 0 ? "is-finished" : ""}`}
              role="timer"
              aria-live="polite"
              aria-atomic="true"
              aria-label={
                timerMode === "countdown"
                  ? `เวลาที่เหลือ ${formatClock(timerSec)}`
                  : `เวลาที่ใช้ไป ${formatClock(timerSec)}`
              }
            >
              <span className="exam-feed-timer-icon" aria-hidden>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="13" r="8" />
                  <path d="M12 9v4l2.5 1.5" />
                  <path d="M9 2h6" />
                </svg>
              </span>
              <span className="exam-feed-timer-value tabular-nums">
                {formatClock(timerSec)}
              </span>
            </div>
            <button
              type="button"
              className="exam-feed-timer-btn tap-target"
              onClick={toggleTimerRunning}
              aria-label={timerRunning ? "หยุดจับเวลา" : "เริ่มจับเวลา"}
              title={timerRunning ? "หยุด" : "เริ่ม"}
            >
              {timerRunning ? "หยุด" : "เริ่ม"}
            </button>
            <button
              type="button"
              className="exam-feed-timer-btn exam-feed-timer-btn-setup tap-target"
              onClick={() => setTimerSetupOpen((open) => !open)}
              aria-expanded={timerSetupOpen}
              aria-controls="exam-timer-setup"
              title="ตั้งเวลา"
            >
              ตั้งเวลา
            </button>
          </div>
        </div>
        {timerSetupOpen ? (
          <form
            id="exam-timer-setup"
            className="exam-feed-timer-setup"
            onSubmit={(event) => {
              event.preventDefault();
              applyTimerSetup();
            }}
          >
            <label className="exam-feed-timer-field">
              <span>ชม.</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={99}
                value={setupHours}
                onChange={(e) => setSetupHours(e.target.value)}
                className="exam-feed-timer-input tabular-nums"
                aria-label="ชั่วโมง"
              />
            </label>
            <label className="exam-feed-timer-field">
              <span>นาที</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                value={setupMinutes}
                onChange={(e) => setSetupMinutes(e.target.value)}
                className="exam-feed-timer-input tabular-nums"
                aria-label="นาที"
              />
            </label>
            <button type="submit" className="exam-feed-timer-apply tap-target">
              ใช้เวลา
            </button>
            <p className="exam-feed-timer-hint">
              ตั้ง &gt; 0 = นับถอยหลัง · ตั้ง 0:00 = จับเวลาเดินหน้า
            </p>
          </form>
        ) : null}
        <div
          className="exam-feed-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressRatio * 100)}
          aria-label="ความคืบหน้าการตอบข้อสอบ"
        >
          <div
            className="exam-feed-progress-fill"
            style={{ width: `${progressRatio * 100}%` }}
          />
        </div>
      </header>

      <div className="exam-feed-scroll" role="feed" aria-label="ฟีดข้อสอบ">
        {session.questions.map((q) => (
          <ExamQuestionCard
            key={q.id}
            question={q}
            selected={answers[q.id]}
            onSelect={selectChoice}
            onFocusQuestion={focusQuestion}
          />
        ))}

        <div className="exam-feed-submit-wrap">
          <div className="exam-feed-submit-row">
            <button
              type="button"
              onClick={() => void saveForLater()}
              disabled={submitting || savingLater}
              className="exam-feed-save-later tap-target"
            >
              {savingLater ? "กำลังบันทึก…" : "ทำข้อสอบภายหลัง"}
            </button>
            <button
              type="button"
              onClick={() => void submitExam()}
              disabled={submitting || savingLater}
              className="exam-feed-submit tap-target"
            >
              {submitting ? "กำลังส่ง…" : "ส่งชุดข้อสอบ"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
