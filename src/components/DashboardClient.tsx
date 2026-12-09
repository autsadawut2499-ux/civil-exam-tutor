"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAdvisorActions } from "@/components/app-shell/AdvisorContext";
import { ExamZoneTopNav } from "@/components/exam/ExamZoneTopNav";
import { HOME_AGENCY_OPTIONS } from "@/components/home/agency-home-options";
import { READINESS_BAND_LABELS } from "@/modules/analytics/labels";
import { sessionHeaders } from "@/lib/client-session";
import { readLocalPreferences } from "@/lib/learner-preferences";
import type { AnalyticsDashboardPayload } from "@/types/analytics";

const BAND_COLORS: Record<string, string> = {
  low: "bg-rose-100 text-rose-900 border-rose-200",
  fair: "bg-amber-100 text-amber-900 border-amber-200",
  good: "bg-sky-100 text-sky-900 border-sky-200",
  exam_ready: "bg-emerald-100 text-emerald-900 border-emerald-200",
};

const TOPIC_STATUS: Record<
  string,
  { label: string; bar: string; badge: string }
> = {
  mastered: {
    label: "แม่นแล้ว",
    bar: "bg-emerald-500",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  review: {
    label: "ต้องทบทวน",
    bar: "bg-amber-500",
    badge: "border-amber-200 bg-amber-50 text-amber-900",
  },
  urgent: {
    label: "จุดอ่อนเร่งด่วน",
    bar: "bg-rose-500",
    badge: "border-rose-200 bg-rose-50 text-rose-900",
  },
};

const DASHBOARD_VIEWS = [
  { id: "summary", label: "สรุปผล" },
  { id: "categories", label: "ความแม่นยำรายหมวด" },
  { id: "trend", label: "แนวโน้มคะแนน" },
  { id: "topics", label: "ความเชี่ยวชาญรายหัวข้อ" },
] as const;

type DashboardViewId = (typeof DASHBOARD_VIEWS)[number]["id"];

function resolveSelectedAgencySlug(querySlug: string): string {
  const fromQuery = querySlug.trim();
  if (fromQuery) {
    return fromQuery;
  }
  return readLocalPreferences().departmentCode?.trim() || "";
}

function titleForSlug(slug: string, apiTitle?: string | null): string {
  if (apiTitle?.trim()) {
    return apiTitle.trim();
  }
  if (!slug) {
    return "";
  }
  return HOME_AGENCY_OPTIONS.find((a) => a.slug === slug)?.title ?? slug;
}

function ChevronLeftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M15 6l-6 6 6 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryAgency =
    searchParams.get("agency")?.trim() ||
    searchParams.get("agencySlug")?.trim() ||
    "";
  const { setAdvisorOverlay } = useAdvisorActions();
  const [data, setData] = useState<AnalyticsDashboardPayload | null>(null);
  const [agencySlug, setAgencySlug] = useState(() =>
    resolveSelectedAgencySlug(queryAgency),
  );
  const [loading, setLoading] = useState(true);
  const [drillLoading, setDrillLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewIndex, setViewIndex] = useState(0);
  const [eventIndex, setEventIndex] = useState(0);

  const load = useCallback(
    async (slug: string) => {
      setLoading(true);
      setError(null);
      const qs = slug ? `?agencySlug=${encodeURIComponent(slug)}` : "";
      const res = await fetch(`/api/analytics/dashboard${qs}`, {
        headers: sessionHeaders(),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "โหลดแดชบอร์ดไม่สำเร็จ");
        setLoading(false);
        return;
      }
      setData(json);
      const resolvedSlug = json.agency?.slug ?? slug;
      if (resolvedSlug) {
        setAgencySlug(resolvedSlug);
      }
      setAdvisorOverlay({
        examPhase: "dashboard",
        departmentCode: resolvedSlug || undefined,
        departmentTitle: json.agency?.title,
        questionSummary: json.topicMastery?.[0]
          ? `จุดอ่อนเร่งด่วน: ${json.topicMastery[0].title}`
          : undefined,
        lastScorePercent: json.readinessScore,
      });
      setEventIndex(Math.max(0, (json.trend?.length ?? 1) - 1));
      setLoading(false);
    },
    [setAdvisorOverlay],
  );

  useEffect(() => {
    document.body.classList.add("dashboard-screen-active");
    return () => document.body.classList.remove("dashboard-screen-active");
  }, []);

  useEffect(() => {
    const slug = resolveSelectedAgencySlug(queryAgency);
    setAgencySlug(slug);
    void load(slug);
  }, [queryAgency, load]);

  const currentView = DASHBOARD_VIEWS[viewIndex] ?? DASHBOARD_VIEWS[0];
  const trend = data?.trend ?? [];
  const focusedEvent = trend[eventIndex] ?? null;

  const examHref = useMemo(() => {
    const slug = agencySlug || data?.agency?.slug || "";
    return slug ? `/exam?agency=${encodeURIComponent(slug)}` : "/exam";
  }, [agencySlug, data?.agency?.slug]);

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(examHref);
  }

  function goPrevView() {
    setViewIndex((prev) => Math.max(0, prev - 1));
  }

  function goNextView() {
    setViewIndex((prev) => Math.min(DASHBOARD_VIEWS.length - 1, prev + 1));
  }

  function goPrevEvent() {
    setEventIndex((prev) => Math.max(0, prev - 1));
  }

  function goNextEvent() {
    setEventIndex((prev) => Math.min(Math.max(0, trend.length - 1), prev + 1));
  }

  async function onSmartDrill() {
    setDrillLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analytics/smart-drill", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({
          agencySlug: agencySlug || data?.agency?.slug,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "เริ่มซ้อมจุดอ่อนไม่สำเร็จ");
        return;
      }
      if (json.mode === "existing_set" && json.attemptId) {
        window.location.href = `/exam/${json.attemptId}`;
        return;
      }
      if (json.mode === "generate") {
        const genRes = await fetch("/api/generate", {
          method: "POST",
          headers: sessionHeaders(),
          body: JSON.stringify({
            agencySlug: json.agencySlug,
            questionCount: json.questionCount ?? 100,
            retryTopics: json.retryTopics,
            syllabusCategories: json.syllabusCategories,
            setTitle: `ซ้อมจุดอ่อน · ${json.agencySlug}`,
          }),
        });
        const gen = await genRes.json();
        if (!genRes.ok) {
          setError(gen.error ?? "สร้างชุดซ้อมไม่สำเร็จ");
          return;
        }
        const startRes = await fetch("/api/exams/start", {
          method: "POST",
          headers: sessionHeaders(),
          body: JSON.stringify({ setId: gen.setId }),
        });
        const started = await startRes.json();
        if (!startRes.ok) {
          setError(started.error ?? "เริ่มทำข้อสอบไม่สำเร็จ");
          return;
        }
        window.location.href = `/exam/${started.attemptId}`;
      }
    } finally {
      setDrillLoading(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="dashboard-screen">
        <div className="dashboard-nav-top">
          <ExamZoneTopNav
            onBack={goBack}
            onPrev={() => undefined}
            onNext={() => undefined}
            prevDisabled
            nextDisabled
            title="กำลังโหลด…"
          />
        </div>
        <p className="dashboard-status">กำลังโหลดสถิติ…</p>
      </div>
    );
  }

  const trendMax = Math.max(
    100,
    ...(data?.trend.map((t) => t.scorePercent) ?? [0]),
  );
  const bandClass = data
    ? (BAND_COLORS[data.readinessBand] ?? BAND_COLORS.fair)
    : "";
  const agencyTitle = titleForSlug(
    agencySlug || data?.agency?.slug || "",
    data?.agency?.title,
  );
  const viewId: DashboardViewId = currentView.id;
  const totalAttempted =
    data?.categoryAccuracy.reduce((sum, row) => sum + (row.attempted ?? 0), 0) ??
    0;
  const totalCorrect =
    data?.categoryAccuracy.reduce((sum, row) => sum + (row.correct ?? 0), 0) ??
    0;
  const correctAttemptedLabel =
    totalAttempted > 0 ? `${totalCorrect}/${totalAttempted}` : "0/0";

  return (
    <div className="dashboard-screen">
      <div className="dashboard-nav-top">
        <ExamZoneTopNav
          onBack={goBack}
          onPrev={goPrevView}
          onNext={goNextView}
          prevDisabled={viewIndex <= 0}
          nextDisabled={viewIndex >= DASHBOARD_VIEWS.length - 1}
          countLabel={`${viewIndex + 1}/${DASHBOARD_VIEWS.length}`}
          prevAriaLabel="มุมมองก่อนหน้า"
          nextAriaLabel="มุมมองถัดไป"
          title={currentView.label}
          trailing={
            <Link href={examHref} className="dashboard-exam-link tap-target">
              ไปหน้าสอบ
            </Link>
          }
        />
      </div>

      <header className="dashboard-header">
        <div className="dashboard-header-text">
          <h1 className="dashboard-title">วิเคราะห์ผลสอบ</h1>
          {agencyTitle ? (
            <p className="dashboard-agency-label">{agencyTitle}</p>
          ) : (
            <p className="dashboard-agency-label is-muted">
              ยังไม่ได้เลือกหน่วยงาน — เลือกจากหน้าแรกแล้วกลับมาดูสถิติ
            </p>
          )}
        </div>
      </header>

      {error ? (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      ) : null}

      {data ? (
        <div className="dashboard-body">
          {viewId === "summary" ? (
            <section className="dashboard-summary" aria-label="สรุปความพร้อม">
              <SummaryCard
                title="ความพร้อม"
                value={`${data.readinessScore ?? 0}%`}
                sub={data.readinessLabel || "—"}
                className={bandClass}
              />
              <SummaryCard
                title="ทำถูกต้อง"
                value={correctAttemptedLabel}
                sub={
                  totalAttempted > 0
                    ? data.accuracyPercent != null
                      ? `ความแม่นยำ ${data.accuracyPercent}%`
                      : "จากข้อที่ตอบแล้ว"
                    : "ยังไม่มีข้อมูลการตอบ"
                }
              />
              <SummaryCard
                title="ข้อค้างแก้"
                value={String(data.pendingRetryCount ?? 0)}
                sub="ต้องทำซ้ำจนถูกต่อเนื่อง"
              />
              <SummaryCard
                title="เวลาเฉลี่ย/ข้อ"
                value={
                  data.avgTimePerQuestionSec != null
                    ? `${data.avgTimePerQuestionSec} วินาที`
                    : "—"
                }
                sub="จากข้อที่บันทึกเวลา"
              />
            </section>
          ) : null}

          {viewId === "categories" ? (
            <section className="dashboard-panel">
              <h2 className="dashboard-panel-title">ความแม่นยำรายหมวด</h2>
              <ul className="dashboard-panel-scroll">
                {data.categoryAccuracy.map((row) => {
                  const pct = row.accuracyPercent ?? 0;
                  const width = row.attempted > 0 ? Math.max(4, pct) : 0;
                  return (
                    <li key={row.category} className="dashboard-metric">
                      <div className="dashboard-metric-row">
                        <span className="dashboard-metric-label">{row.label}</span>
                        <span className="dashboard-metric-value">
                          {row.attempted > 0 ? `${pct}%` : "—"}
                        </span>
                      </div>
                      <div className="dashboard-bar-track">
                        <div
                          className="dashboard-bar-fill dashboard-bar-fill-sky"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                      <p className="dashboard-metric-meta">
                        ทำแล้ว {row.attempted} ข้อ · ถูก {row.correct}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {viewId === "trend" ? (
            <section className="dashboard-panel">
              <h2 className="dashboard-panel-title">แนวโน้มคะแนนย้อนหลัง</h2>
              {trend.length === 0 ? (
                <p className="dashboard-empty">
                  ยังไม่มีประวัติส่งชุด — ลองทำข้อสอบให้ครบชุดก่อน
                </p>
              ) : (
                <>
                  <div className="dashboard-event-card">
                    <p className="dashboard-event-kicker">
                      เหตุการณ์ {eventIndex + 1}/{trend.length}
                    </p>
                    <p className="dashboard-event-score tabular-nums">
                      {focusedEvent?.scorePercent ?? "—"}%
                    </p>
                    <p className="dashboard-event-meta">
                      {focusedEvent?.departmentTitle ||
                        focusedEvent?.departmentCode ||
                        agencyTitle ||
                        "หน่วยงาน"}
                      {focusedEvent?.submittedAt
                        ? ` · ${new Date(focusedEvent.submittedAt).toLocaleDateString("th-TH")}`
                        : ""}
                    </p>
                    {focusedEvent?.attemptId ? (
                      <Link
                        href={`/exam/${focusedEvent.attemptId}/result`}
                        className="dashboard-event-link"
                      >
                        ดูเฉลยรอบนี้
                      </Link>
                    ) : null}
                  </div>
                  <div className="dashboard-chart">
                    <svg
                      viewBox={`0 0 ${Math.max(280, trend.length * 36)} 120`}
                      className="dashboard-chart-svg"
                      role="img"
                      aria-label="กราฟแนวโน้มคะแนน"
                    >
                      <polyline
                        fill="none"
                        stroke="#0369a1"
                        strokeWidth="2.5"
                        points={trend
                          .map((p, i) => {
                            const x = 16 + i * 36;
                            const y = 100 - (p.scorePercent / trendMax) * 80;
                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                      {trend.map((p, i) => {
                        const x = 16 + i * 36;
                        const y = 100 - (p.scorePercent / trendMax) * 80;
                        const active = i === eventIndex;
                        return (
                          <g key={p.attemptId}>
                            <circle
                              cx={x}
                              cy={y}
                              r={active ? 6 : 4}
                              fill={active ? "#7c3aed" : "#0c4a6e"}
                            />
                            <text
                              x={x}
                              y={y - 8}
                              textAnchor="middle"
                              className="fill-slate-600 text-[10px]"
                            >
                              {p.scorePercent}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                  <div className="dashboard-event-pager">
                    <button
                      type="button"
                      className="dashboard-pager-btn tap-target"
                      onClick={goPrevEvent}
                      disabled={eventIndex <= 0}
                      aria-label="เหตุการณ์ก่อนหน้า"
                    >
                      <ChevronLeftIcon />
                      <span>รอบก่อน</span>
                    </button>
                    <button
                      type="button"
                      className="dashboard-pager-btn tap-target"
                      onClick={goNextEvent}
                      disabled={eventIndex >= trend.length - 1}
                      aria-label="เหตุการณ์ถัดไป"
                    >
                      <span>รอบถัดไป</span>
                      <ChevronRightIcon />
                    </button>
                  </div>
                </>
              )}
              {data.slowWrongSpots.length > 0 ? (
                <div className="dashboard-slow">
                  <h3 className="dashboard-slow-title">ตอบผิด + ใช้เวลานาน</h3>
                  <ul className="dashboard-panel-scroll dashboard-slow-list">
                    {data.slowWrongSpots.map((s) => (
                      <li key={s.questionId}>
                        {s.topicTitle ?? "ข้อสอบ"} — {s.timeSpentSec} วินาที
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}

          {viewId === "topics" ? (
            <section className="dashboard-panel dashboard-panel-topics">
              <div className="dashboard-panel-head">
                <h2 className="dashboard-panel-title">ความเชี่ยวชาญรายหัวข้อ</h2>
                <button
                  type="button"
                  disabled={drillLoading || !(agencySlug || data.agency?.slug)}
                  onClick={() => void onSmartDrill()}
                  className="dashboard-drill-btn tap-target"
                >
                  {drillLoading ? "กำลังเตรียม…" : "ซ้อมจุดอ่อนอัตโนมัติ"}
                </button>
              </div>
              {data.topicMastery.length === 0 ? (
                <p className="dashboard-empty">
                  ยังไม่มีหัวข้อที่ผูก syllabus — ทำชุดจากกรมที่มีแนวทางเผยแพร่
                </p>
              ) : (
                <ul className="dashboard-panel-scroll">
                  {data.topicMastery.map((topic) => {
                    const st = TOPIC_STATUS[topic.status] ?? TOPIC_STATUS.review;
                    const pct = topic.accuracyPercent ?? 0;
                    const href = `/generate?agency=${encodeURIComponent(
                      agencySlug || data.agency?.slug || "",
                    )}&retry=${topic.syllabusItemId}`;
                    return (
                      <li key={topic.syllabusItemId}>
                        <Link href={href} className="dashboard-topic-card">
                          <div className="dashboard-metric-row">
                            <p className="dashboard-topic-title">{topic.title}</p>
                            <span className={`dashboard-topic-badge ${st.badge}`}>
                              {st.label}
                            </span>
                          </div>
                          <div className="dashboard-bar-track dashboard-bar-track-sm">
                            <div
                              className={`dashboard-bar-fill ${st.bar}`}
                              style={{
                                width: `${Math.max(6, Math.min(100, pct))}%`,
                              }}
                            />
                          </div>
                          <p className="dashboard-metric-meta">
                            ถูก {topic.correct}/{topic.attempted}
                            {topic.pendingRetry > 0
                              ? ` · ค้างแก้ ${topic.pendingRetry} ข้อ`
                              : ""}
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          <p className="dashboard-footnote">
            ระดับความพร้อม: {Object.values(READINESS_BAND_LABELS).join(" · ")}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  sub,
  className = "",
}: {
  title: string;
  value: string;
  sub: string;
  className?: string;
}) {
  return (
    <div className={`dashboard-summary-card ${className}`}>
      <p className="dashboard-summary-label">{title}</p>
      <p className="dashboard-summary-value">{value}</p>
      <p className="dashboard-summary-sub">{sub}</p>
    </div>
  );
}
