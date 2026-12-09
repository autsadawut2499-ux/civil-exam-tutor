"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { SYLLABUS_CATEGORY_LABELS } from "@/modules/analytics/labels";
import { useAdvisorActions } from "@/components/app-shell/AdvisorContext";
import { ExamZoneTopNav } from "@/components/exam/ExamZoneTopNav";
import { MediaBlock } from "@/components/MediaBlock";
import { sessionHeaders } from "@/lib/client-session";
import { readLocalPreferences } from "@/lib/learner-preferences";
import { patchLearnerPreferences } from "@/lib/sync-preferences";
import type { ExamResultPayload } from "@/types/exam";
import type { SyllabusCategoryValue } from "@/modules/exam/question-meta";

type Props = {
  attemptId: string;
};

type AnswerItem = ExamResultPayload["answers"][number];

function categoryLabel(category: string | null | undefined) {
  if (!category) {
    return null;
  }
  return (
    SYLLABUS_CATEGORY_LABELS[category as SyllabusCategoryValue] ?? category
  );
}

function AnswerArticle({ item }: { item: AnswerItem }) {
  return (
    <article
      id={`result-q-${item.questionId}`}
      className={`result-review-item ${
        item.isCorrect ? "is-correct" : "is-wrong"
      }`}
    >
      <p className="result-review-meta">
        ข้อ {item.ordinal} {item.isCorrect ? "· ถูก" : "· ผิด"}
        {item.timeSpentSec != null
          ? ` · ใช้เวลา ${item.timeSpentSec} วินาที`
          : ""}
      </p>
      {item.topicTitle ? (
        <p className="result-review-topic">หัวข้อ: {item.topicTitle}</p>
      ) : null}
      {item.category ? (
        <p className="result-review-category">
          หมวด: {categoryLabel(item.category)}
        </p>
      ) : null}
      <p className="result-review-stem">{item.stem}</p>
      <MediaBlock media={item.media} />
      <ul className="result-review-choices">
        {item.choices.map((c) => {
          const isCorrect = c.key === item.correctKey;
          const isSelected = c.key === item.selectedKey;
          const isWrongPick = isSelected && !isCorrect;
          return (
            <li
              key={c.key}
              className={[
                "result-review-choice",
                isCorrect ? "is-answer" : "",
                isWrongPick ? "is-picked" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="result-review-choice-key">
                {c.key.toUpperCase()}.
              </span>{" "}
              {c.label}
              {isCorrect ? (
                <span className="result-review-choice-note is-ok">
                  คำตอบที่ถูกต้อง — สอดคล้องกับหลักวิชาชีพ/กฎหมายที่อ้างอิง
                </span>
              ) : null}
              {isWrongPick ? (
                <span className="result-review-choice-note is-bad">
                  ที่คุณเลือก — ไม่ตรงกับหลักฐานหรือข้อยกเว้นในข้อนี้
                </span>
              ) : null}
              {!isCorrect && !isWrongPick ? (
                <span className="result-review-choice-note">
                  ตัวเลือกอื่น — ไม่ใช่ข้อที่ถูกที่สุดในบริบทข้อนี้
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="result-review-explain">
        <p>
          <span className="result-review-explain-label">คำอธิบาย: </span>
          {item.explanation}
        </p>
        {item.legalOrStandardRef ? (
          <p className="result-review-ref">
            <span className="result-review-explain-label">
              อ้างอิงกฎหมาย/มาตรฐาน:{" "}
            </span>
            {item.legalOrStandardRef}
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function ResultReview({ attemptId }: Props) {
  const router = useRouter();
  const { setAdvisorOverlay } = useAdvisorActions();
  const [result, setResult] = useState<ExamResultPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);

  useEffect(() => {
    document.body.classList.add("result-review-active");
    return () => document.body.classList.remove("result-review-active");
  }, []);

  useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/exams/${attemptId}/result`, {
        headers: sessionHeaders(),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "โหลดผลไม่สำเร็จ");
        return;
      }
      setResult(data);
      setFocusIndex(0);
      const wrong = (data.answers as ExamResultPayload["answers"]).filter(
        (a) => !a.isCorrect,
      );
      setAdvisorOverlay({
        attemptId,
        examPhase: "reviewing_result",
        lastScorePercent: data.scorePercent,
        questionSummary:
          wrong.length > 0
            ? `ข้อที่ยังผิด ${wrong.length} ข้อ (เช่น ข้อ ${wrong[0]?.ordinal}: ${wrong[0]?.stem.slice(0, 120)}…)`
            : "ทำถูกครบทุกข้อในชุดนี้",
      });
      if (data.scorePercent != null) {
        void patchLearnerPreferences({
          lastSubmittedAttemptId: attemptId,
          lastScorePercent: data.scorePercent as number,
          inProgressAttemptId: undefined,
          inProgressSetTitle: undefined,
        });
      }
    })();
  }, [attemptId, setAdvisorOverlay]);

  const answers = result?.answers ?? [];
  const total = answers.length;
  const safeIndex = Math.min(Math.max(0, focusIndex), Math.max(0, total - 1));
  const wrongCount = useMemo(
    () => answers.filter((a) => !a.isCorrect).length,
    [answers],
  );

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/exam");
  }

  function goToIndex(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= answers.length) {
      return;
    }
    const item = answers[nextIndex];
    if (!item) {
      return;
    }
    setFocusIndex(nextIndex);
    const el = document.getElementById(`result-q-${item.questionId}`);
    el?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  if (error) {
    return (
      <div className="result-review-shell">
        <div className="result-review-topbar">
          <ExamZoneTopNav
            onBack={goBack}
            onPrev={() => undefined}
            onNext={() => undefined}
            prevDisabled
            nextDisabled
            title="เกิดข้อผิดพลาด"
          />
        </div>
        <p className="result-review-status result-review-status-error">{error}</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="result-review-shell">
        <div className="result-review-topbar">
          <ExamZoneTopNav
            onBack={goBack}
            onPrev={() => undefined}
            onNext={() => undefined}
            prevDisabled
            nextDisabled
            title="กำลังโหลด…"
          />
        </div>
        <p className="result-review-status">กำลังโหลดผลการสอบ…</p>
      </div>
    );
  }

  return (
    <div className="result-review-shell">
      <div className="result-review-topbar">
        <ExamZoneTopNav
          onBack={goBack}
          onPrev={() => goToIndex(safeIndex - 1)}
          onNext={() => goToIndex(safeIndex + 1)}
          prevDisabled={safeIndex <= 0}
          nextDisabled={safeIndex >= total - 1}
          countLabel={total > 0 ? `${safeIndex + 1}/${total}` : "—"}
          prevAriaLabel="ข้อก่อนหน้า"
          nextAriaLabel="ข้อถัดไป"
          title="สรุปผลและเฉลย"
        />
      </div>

      <div className="result-review-scroll">
        <section className="result-review-summary">
          <p className="result-review-subject">{result.subject.title}</p>
          <h1 className="result-review-heading">สรุปผลการสอบ</h1>
          <p className="result-review-score">
            คะแนน{" "}
            <span className="result-review-score-strong">
              {result.correctCount}/{result.totalQuestions}
            </span>{" "}
            ({result.scorePercent}%)
          </p>
          <div className="result-review-actions">
            <Link
              href={(() => {
                const dept = readLocalPreferences().departmentCode?.trim();
                return dept
                  ? `/dashboard?agency=${encodeURIComponent(dept)}`
                  : "/dashboard";
              })()}
              className="result-review-link-primary"
            >
              ดูวิเคราะห์ผลสอบ
            </Link>
            <Link href="/review" className="result-review-link-secondary">
              ไปทวนข้อผิด
            </Link>
            <Link
              href={`/subjects/${result.subject.slug}`}
              className="result-review-link-ghost"
            >
              ชุดสอบวิชานี้
            </Link>
          </div>
        </section>

        <section className="result-review-detail">
          <div className="result-review-detail-head">
            <h2 className="result-review-detail-title">รายการเฉลย</h2>
            <p className="result-review-detail-progress tabular-nums">
              {answers.length > 0
                ? `${answers.length} ข้อ · ผิด ${wrongCount}`
                : ""}
            </p>
          </div>

          {answers.length > 0 ? (
            <div className="result-review-list">
              {answers.map((item) => (
                <AnswerArticle key={item.questionId} item={item} />
              ))}
            </div>
          ) : (
            <p className="result-review-status">ไม่พบเฉลย</p>
          )}
        </section>
      </div>
    </div>
  );
}
