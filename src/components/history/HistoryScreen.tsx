"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ExamZoneTopNav } from "@/components/exam/ExamZoneTopNav";
import { sessionHeaders } from "@/lib/client-session";
import type { LearnerHistoryRow } from "@/types/learner";

function formatThaiDate(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  }).format(d);
}

function scorePercent(correct: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.round((correct / total) * 100);
}

/** แสดงเฉพาะชื่อหน่วยงานสั้นๆ — ตัดคำนำหน้าชุดจำลองออก */
function shortAgencyLabel(row: LearnerHistoryRow): string {
  const agency = row.agencyTitle?.trim();
  if (agency) {
    return agency;
  }

  const setTitle = row.setTitle?.trim() ?? "";
  const stripped = setTitle
    .replace(/^จำลองข้อสอบนายช่างโยธา\s*[·•\-–—|:]\s*/u, "")
    .replace(/^ชุดข้อสอบนายช่างโยธา(?:\s*ชุดที่\s*\d+)?\s*[·•\-–—|:]\s*/u, "")
    .trim();
  if (stripped && stripped !== setTitle) {
    return stripped;
  }

  const afterDot = setTitle.split(/\s*[·•]\s*/u).pop()?.trim();
  if (afterDot && afterDot !== setTitle) {
    return afterDot;
  }

  return row.subjectTitle?.trim() || setTitle || "—";
}

export function HistoryScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<LearnerHistoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [focusIndex, setFocusIndex] = useState(0);

  useEffect(() => {
    document.body.classList.add("history-screen-active");
    return () => document.body.classList.remove("history-screen-active");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/me/history?limit=50", {
          headers: sessionHeaders(),
          signal: controller.signal,
        });
        const data = await res.json();
        if (cancelled) {
          return;
        }
        if (!res.ok) {
          setError(data.error ?? "โหลดประวัติไม่สำเร็จ");
          setRows([]);
          return;
        }
        setRows((data.history ?? []) as LearnerHistoryRow[]);
        setFocusIndex(0);
      } catch (err) {
        if (
          cancelled ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setError("โหลดประวัติไม่สำเร็จ");
        setRows([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const total = rows.length;
  const safeIndex = Math.min(Math.max(0, focusIndex), Math.max(0, total - 1));

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/exam");
  }

  function goToIndex(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= rows.length) {
      return;
    }
    const row = rows[nextIndex];
    if (!row) {
      return;
    }
    setFocusIndex(nextIndex);
    const el = document.getElementById(`history-row-${row.attemptId}`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="history-screen">
      <div className="history-topnav-wrap">
        <ExamZoneTopNav
          onBack={goBack}
          onPrev={() => goToIndex(safeIndex - 1)}
          onNext={() => goToIndex(safeIndex + 1)}
          prevDisabled={total === 0 || safeIndex <= 0}
          nextDisabled={total === 0 || safeIndex >= total - 1}
          countLabel={total > 0 ? `${safeIndex + 1}/${total}` : "—"}
          prevAriaLabel="รายการก่อนหน้า"
          nextAriaLabel="รายการถัดไป"
          title="สรุปประวัติการสอบ"
        />
      </div>

      {error ? (
        <p className="history-banner" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="history-loading">กำลังโหลดประวัติ…</p>
      ) : (
        <div className="history-table-wrap">
          <table className="history-table">
            <colgroup>
              <col className="history-col-num" />
              <col className="history-col-date" />
              <col className="history-col-agency" />
              <col className="history-col-score" />
              <col className="history-col-action" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">วันที่</th>
                <th scope="col">หน่วยงาน</th>
                <th scope="col">สถานะ</th>
                <th scope="col">เปิด</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="history-table-empty">
                    ยังไม่มีประวัติการสอบ
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => {
                  const submitted =
                    row.status === "submitted" && row.correctCount != null;
                  const correct = row.correctCount ?? 0;
                  const totalQ = row.totalQuestions || 0;
                  const answered = row.answeredCount ?? 0;
                  const percent = submitted
                    ? scorePercent(correct, totalQ)
                    : null;
                  const agencyLabel = shortAgencyLabel(row);
                  const isFocused = index === safeIndex;
                  const continueLabel =
                    answered > 0 ? "ทำต่อ" : "ทำข้อสอบ";

                  return (
                    <tr
                      key={row.attemptId}
                      id={`history-row-${row.attemptId}`}
                      className={isFocused ? "is-focused" : undefined}
                      onClick={() => setFocusIndex(index)}
                    >
                      <td className="history-td-num">{index + 1}</td>
                      <td className="history-td-date">
                        <time
                          dateTime={row.submittedAt ?? row.createdAt}
                          suppressHydrationWarning
                        >
                          {formatThaiDate(row.submittedAt ?? row.createdAt)}
                        </time>
                      </td>
                      <td>
                        <span
                          className="history-agency-only"
                          title={agencyLabel}
                        >
                          {agencyLabel}
                        </span>
                      </td>
                      <td className="history-td-score">
                        {percent != null ? (
                          <div className="history-score-stack">
                            <span className="history-status history-status-done">
                              ทำเสร็จแล้ว
                            </span>
                            <span className="history-percent-pill">
                              {percent}%
                            </span>
                            <span className="history-score-frac">
                              {correct}/{totalQ}
                            </span>
                          </div>
                        ) : (
                          <div className="history-score-stack">
                            <span className="history-status history-status-open">
                              ทำภายหลัง
                            </span>
                            <span className="history-score-frac">
                              ตอบแล้ว {answered}/{totalQ || "—"}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="history-td-action">
                        {submitted ? (
                          <Link
                            href={`/exam/${row.attemptId}/result`}
                            className="history-detail-btn history-detail-btn-link"
                            prefetch
                          >
                            ข้อมูลการสอบ
                          </Link>
                        ) : (
                          <Link
                            href={`/exam/${row.attemptId}`}
                            className="history-detail-btn history-detail-btn-link history-detail-btn-continue"
                            prefetch
                          >
                            {continueLabel}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
