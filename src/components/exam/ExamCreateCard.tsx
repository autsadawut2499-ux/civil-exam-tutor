"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { ExamZoneTopNav } from "@/components/exam/ExamZoneTopNav";
import { HOME_AGENCY_OPTIONS } from "@/components/home/agency-home-options";
import { sessionHeaders } from "@/lib/client-session";
import type { CustomAgency } from "@/types/custom-agency";
import {
  readLocalPreferences,
  writeLocalPreferences,
} from "@/lib/learner-preferences";

const DEFAULT_QUESTION_COUNT = 100;

type SyllabusTopic = {
  syllabus_item_id: number;
  title: string;
  kind?: string;
  category?: string;
  subtopics?: string[];
};

type AgencyExamSet = {
  id: string;
  title: string;
  questionCount: number;
  createdAt: string;
};

type ProgressState = {
  percent: number;
  message: string;
  generatedCount: number;
  targetCount: number;
};

/** หัวข้อจริงตามลำดับจาก syllabus (displayOrder) — ไม่ตัดเหลือ 10 */
function uniqueTopics(items: SyllabusTopic[]): SyllabusTopic[] {
  const byId = new Map<number, SyllabusTopic>();
  for (const item of items) {
    const isTopic = !item.kind || item.kind === "topic";
    if (!isTopic) {
      continue;
    }
    if (!byId.has(item.syllabus_item_id)) {
      byId.set(item.syllabus_item_id, item);
    }
  }
  if (byId.size > 0) {
    return [...byId.values()];
  }
  // Fallback: first unique syllabus ids จากแถวผสม (คงลำดับเดิม)
  for (const item of items) {
    if (!byId.has(item.syllabus_item_id)) {
      byId.set(item.syllabus_item_id, item);
    }
  }
  return [...byId.values()];
}

export function ExamCreateCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const agencyFromQuery = searchParams.get("agency")?.trim() || "";
  // อย่าอ่าน localStorage ตอน render — จะ hydration mismatch และการ์ดรายวิชาอาจไม่ขึ้น
  const [agencySlug, setAgencySlug] = useState(agencyFromQuery);

  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [agencyTitle, setAgencyTitle] = useState<string>("");
  const [syllabusError, setSyllabusError] = useState<string | null>(null);
  const [loadingSyllabus, setLoadingSyllabus] = useState(
    () => Boolean(agencyFromQuery),
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topicIndex, setTopicIndex] = useState(0);
  const [resumeAttempt, setResumeAttempt] = useState<{
    attemptId: string;
    title?: string;
  } | null>(null);
  const [setsOpen, setSetsOpen] = useState(false);
  const [agencySets, setAgencySets] = useState<AgencyExamSet[]>([]);
  const [loadingSets, setLoadingSets] = useState(false);
  const [setsError, setSetsError] = useState<string | null>(null);
  const [startingSetId, setStartingSetId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressState>({
    percent: 0,
    message: "",
    generatedCount: 0,
    targetCount: DEFAULT_QUESTION_COUNT,
  });

  const [customAgencies, setCustomAgencies] = useState<CustomAgency[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/custom-agencies", { cache: "no-store" })
      .then((res) => res.json() as Promise<{ items?: CustomAgency[] }>)
      .then((data) => {
        if (active && Array.isArray(data.items)) {
          setCustomAgencies(data.items);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const selectedAgency = useMemo(
    () =>
      HOME_AGENCY_OPTIONS.find((a) => a.slug === agencySlug) ??
      customAgencies.find((a) => a.slug === agencySlug),
    [agencySlug, customAgencies],
  );
  const displayAgencyTitle =
    agencyTitle || selectedAgency?.title || agencySlug || "—";

  useEffect(() => {
    document.body.classList.add("exam-create-active");
    return () => {
      document.body.classList.remove("exam-create-active");
    };
  }, []);

  useEffect(() => {
    if (agencyFromQuery) {
      setAgencySlug(agencyFromQuery);
      return;
    }
    const saved = readLocalPreferences().departmentCode?.trim() || "";
    setAgencySlug(saved);
    if (!saved) {
      setLoadingSyllabus(false);
    }
  }, [agencyFromQuery]);

  useEffect(() => {
    const prefs = readLocalPreferences();
    const attemptId = prefs.inProgressAttemptId?.trim();
    if (!attemptId) {
      setResumeAttempt(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/exams/${encodeURIComponent(attemptId)}`, {
        headers: sessionHeaders(),
      });
      if (cancelled) return;
      if (res.ok) {
        const data = await res.json();
        setResumeAttempt({
          attemptId,
          title: data.title ?? prefs.inProgressSetTitle,
        });
        return;
      }
      const body = await res.json().catch(() => null);
      if (/already submitted/i.test(String(body?.error ?? ""))) {
        writeLocalPreferences({
          inProgressAttemptId: undefined,
          inProgressSetTitle: undefined,
          lastSubmittedAttemptId: attemptId,
        });
      }
      setResumeAttempt(null);
    })().catch(() => {
      if (!cancelled) setResumeAttempt(null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!agencySlug) {
      setTopics([]);
      setAgencyTitle("");
      setSyllabusError("ยังไม่ได้เลือกหน่วยงาน — กลับไปเลือกจากหน้าแรก");
      setLoadingSyllabus(false);
      return;
    }

    let cancelled = false;
    writeLocalPreferences({
      departmentCode: agencySlug,
      generateMode: "agency",
    });

    async function loadSyllabus() {
      setLoadingSyllabus(true);
      setSyllabusError(null);
      setTopics([]);
      try {
        const res = await fetch(
          `/api/agencies/${encodeURIComponent(agencySlug)}/syllabus`,
        );
        const data = (await res.json().catch(() => null)) as {
          error?: string;
          agency?: { title?: string };
          items?: SyllabusTopic[] | null;
        } | null;
        if (cancelled) {
          return;
        }
        if (!res.ok || !data) {
          setAgencyTitle(selectedAgency?.title ?? agencySlug);
          setSyllabusError(
            data?.error ??
              "ยังไม่มีแนวทาง/รายวิชา published สำหรับหน่วยงานนี้",
          );
          return;
        }
        const items = Array.isArray(data.items) ? data.items : [];
        const nextTopics = uniqueTopics(items);
        setAgencyTitle(data.agency?.title ?? selectedAgency?.title ?? "");
        setTopics(nextTopics);
        setTopicIndex(0);
        setSyllabusError(
          nextTopics.length === 0
            ? "หน่วยงานนี้ยังไม่มีรายวิชาในฐานข้อมูล"
            : null,
        );
      } catch {
        if (!cancelled) {
          setTopics([]);
          setAgencyTitle(selectedAgency?.title ?? agencySlug);
          setSyllabusError("โหลดรายวิชาไม่สำเร็จ");
        }
      } finally {
        if (!cancelled) {
          setLoadingSyllabus(false);
        }
      }
    }

    void loadSyllabus();
    return () => {
      cancelled = true;
    };
  }, [agencySlug, selectedAgency?.title]);

  async function onGenerate() {
    if (!agencySlug || generating) {
      return;
    }
    if (topics.length === 0) {
      setError("ยังไม่มีรายวิชาของหน่วยงานนี้ในฐานข้อมูล");
      return;
    }

    setGenerating(true);
    setError(null);
    setProgress({
      percent: 2,
      message: "รอสักครู่ AI กำลังสร้างข้อสอบ...",
      generatedCount: 0,
      targetCount: DEFAULT_QUESTION_COUNT,
    });

    try {
      const res = await fetch("/api/generate/stream", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({
          agencySlug,
          questionCount: DEFAULT_QUESTION_COUNT,
          difficulty: "mixed",
          setTitle: `${displayAgencyTitle} · ชุดสอบ ${DEFAULT_QUESTION_COUNT} ข้อ`,
        }),
      });

      if (!res.ok || !res.body) {
        const fallback = await res.json().catch(() => null);
        throw new Error(
          fallback?.error ?? "สร้างข้อสอบไม่สำเร็จ",
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let setId: string | null = null;
      let questionCount = DEFAULT_QUESTION_COUNT;
      let lastGenerated = 0;
      let lastTarget = DEFAULT_QUESTION_COUNT;
      let sawError = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) {
            continue;
          }
          const payload = JSON.parse(line.slice(6)) as {
            type: string;
            error?: string;
            setId?: string;
            questionCount?: number;
            generatedCount?: number;
            targetCount?: number;
            message?: string;
            round?: number;
            totalRounds?: number;
          };

          if (payload.type === "error") {
            sawError = true;
            throw new Error(payload.error ?? "สร้างข้อสอบไม่สำเร็จ");
          }

          if (payload.type === "progress") {
            const target =
              payload.targetCount ?? DEFAULT_QUESTION_COUNT;
            const generated = payload.generatedCount ?? 0;
            lastGenerated = generated;
            lastTarget = target;
            const fromCount = Math.round((generated / Math.max(1, target)) * 100);
            const fromRound =
              payload.totalRounds && payload.round != null
                ? Math.round(
                    (payload.round / Math.max(1, payload.totalRounds)) * 100,
                  )
                : 0;
            setProgress((prev) => {
              const percent = Math.min(
                99,
                Math.max(2, fromCount, fromRound, prev.percent),
              );
              // ลด re-render ระหว่างสตรีม — อัปเดตเฉพาะเมื่อตัวเลขเปลี่ยนจริง
              if (
                percent === prev.percent &&
                generated === prev.generatedCount &&
                target === prev.targetCount
              ) {
                return prev;
              }
              return {
                percent,
                message:
                  payload.message?.trim() ||
                  "รอสักครู่ AI กำลังสร้างข้อสอบ...",
                generatedCount: generated,
                targetCount: target,
              };
            });
          }

          if (payload.type === "done") {
            setId = payload.setId ?? null;
            questionCount = payload.questionCount ?? questionCount;
            setProgress({
              percent: 100,
              message: `บันทึกชุดสอบ ${questionCount} ข้อแล้ว`,
              generatedCount: questionCount,
              targetCount: questionCount,
            });
          }
        }
      }

      if (!setId) {
        if (sawError) {
          throw new Error("สร้างข้อสอบไม่สำเร็จ");
        }
        if (lastGenerated > 0) {
          throw new Error(
            `การสร้างถูกตัดก่อนบันทึกสำเร็จ (ได้ประมาณ ${lastGenerated}/${lastTarget} ข้อ) — กรุณาลองใหม่อีกครั้ง`,
          );
        }
        throw new Error(
          "ไม่พบชุดข้อสอบที่สร้างเสร็จ — เซิร์ฟเวอร์อาจหมดเวลา กรุณาลองใหม่",
        );
      }

      const startRes = await fetch("/api/exams/start", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({ setId }),
      });
      const startData = await startRes.json();
      if (!startRes.ok) {
        throw new Error(startData.error ?? "เริ่มทำข้อสอบไม่สำเร็จ");
      }

      writeLocalPreferences({
        departmentCode: agencySlug,
        inProgressAttemptId: startData.attemptId,
      });
      window.location.assign(`/exam/${startData.attemptId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "สร้างข้อสอบไม่สำเร็จ");
      setGenerating(false);
      setProgress((prev) => ({
        ...prev,
        percent: 0,
        message: "",
      }));
    }
  }

  const topicTotal = topics.length;
  const safeTopicIndex = Math.min(
    Math.max(0, topicIndex),
    Math.max(0, topicTotal - 1),
  );

  async function loadAgencySets(slug: string) {
    if (!slug) {
      setAgencySets([]);
      return;
    }
    setLoadingSets(true);
    setSetsError(null);
    try {
      const res = await fetch(
        `/api/agencies/${encodeURIComponent(slug)}/sets`,
        { cache: "no-store" },
      );
      const data = (await res.json().catch(() => ({}))) as {
        sets?: AgencyExamSet[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "โหลดชุดสอบไม่สำเร็จ");
      }
      setAgencySets(Array.isArray(data.sets) ? data.sets : []);
    } catch (err) {
      setSetsError(
        err instanceof Error ? err.message : "โหลดชุดสอบไม่สำเร็จ",
      );
    } finally {
      setLoadingSets(false);
    }
  }

  function handleToggleSets() {
    const nextOpen = !setsOpen;
    setSetsOpen(nextOpen);
    if (nextOpen && agencySlug) {
      void loadAgencySets(agencySlug);
    }
  }

  async function handleStartExistingSet(setId: string) {
    if (startingSetId) {
      return;
    }
    setStartingSetId(setId);
    setSetsError(null);
    try {
      const startRes = await fetch("/api/exams/start", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({ setId }),
      });
      const startData = (await startRes.json().catch(() => ({}))) as {
        attemptId?: string;
        error?: string;
      };
      if (!startRes.ok || !startData.attemptId) {
        throw new Error(startData.error ?? "เปิดชุดข้อสอบไม่สำเร็จ");
      }
      writeLocalPreferences({
        departmentCode: agencySlug,
        inProgressAttemptId: startData.attemptId,
      });
      window.location.assign(`/exam/${startData.attemptId}`);
    } catch (err) {
      setSetsError(
        err instanceof Error ? err.message : "เปิดชุดข้อสอบไม่สำเร็จ",
      );
      setStartingSetId(null);
    }
  }

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  function goToTopic(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= topics.length) {
      return;
    }
    const topic = topics[nextIndex];
    if (!topic) {
      return;
    }
    setTopicIndex(nextIndex);
    const el = document.getElementById(
      `exam-create-topic-${topic.syllabus_item_id}-${nextIndex}`,
    );
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="exam-create-shell">
      <div className="exam-create-topnav-wrap">
        <ExamZoneTopNav
          onBack={goBack}
          onPrev={() => goToTopic(safeTopicIndex - 1)}
          onNext={() => goToTopic(safeTopicIndex + 1)}
          prevDisabled={topicTotal === 0 || safeTopicIndex <= 0}
          nextDisabled={topicTotal === 0 || safeTopicIndex >= topicTotal - 1}
          countLabel={
            topicTotal > 0 ? `${safeTopicIndex + 1}/${topicTotal}` : "—"
          }
          prevAriaLabel="หัวข้อก่อนหน้า"
          nextAriaLabel="หัวข้อถัดไป"
          title="สร้างและทำแบบทดสอบ"
        />
      </div>
      <article className="exam-create-card note-card">
        <div className="exam-create-head-row">
          <div>
            <p className="exam-create-kicker">หน้าทำแบบทดสอบ</p>
            <h1 className="exam-create-title">สร้างข้อสอบก่อนเริ่มทำ</h1>
          </div>
          <button
            type="button"
            className={`exam-create-sets-btn tap-target${setsOpen ? " is-open" : ""}`}
            disabled={!agencySlug}
            onClick={handleToggleSets}
          >
            ชุดสอบวิชานี้
          </button>
        </div>

        {setsOpen ? (
          <section
            className="exam-create-sets-panel"
            aria-label="รายการชุดข้อสอบของวิชานี้"
          >
            <div className="exam-create-sets-panel-head">
              <strong className="exam-create-sets-panel-title">
                ชุดสอบทั้งหมด · {displayAgencyTitle}
              </strong>
              <button
                type="button"
                className="exam-create-sets-close"
                onClick={() => setSetsOpen(false)}
              >
                ปิด
              </button>
            </div>
            {loadingSets ? (
              <p className="exam-create-sets-empty">กำลังโหลดชุดข้อสอบ…</p>
            ) : setsError ? (
              <p className="exam-create-sets-error" role="alert">
                {setsError}
              </p>
            ) : agencySets.length === 0 ? (
              <p className="exam-create-sets-empty">
                ยังไม่มีชุดข้อสอบของวิชานี้ กดปุ่ม &ldquo;สร้างข้อสอบ&rdquo;
                ด้านล่างเพื่อสร้างชุดแรกได้เลย
              </p>
            ) : (
              <ul className="exam-create-sets-list">
                {agencySets.map((item, idx) => (
                  <li key={item.id} className="exam-create-sets-item">
                    <div className="exam-create-sets-item-info">
                      <span className="exam-create-sets-item-title">
                        ชุดที่ {agencySets.length - idx} · {item.title}
                      </span>
                      <span className="exam-create-sets-item-meta">
                        {item.questionCount} ข้อ ·{" "}
                        {new Date(item.createdAt).toLocaleDateString("th-TH", {
                          day: "numeric",
                          month: "short",
                          year: "2-digit",
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="exam-create-sets-open-btn tap-target"
                      disabled={startingSetId !== null}
                      onClick={() => void handleStartExistingSet(item.id)}
                    >
                      {startingSetId === item.id ? "กำลังเปิด…" : "ทำชุดนี้"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {resumeAttempt ? (
          <div className="exam-create-resume" role="status">
            <p className="exam-create-resume-title">มีชุดที่ทำค้างอยู่</p>
            <p className="exam-create-resume-text">
              {resumeAttempt.title ?? "ชุดข้อสอบที่ยังไม่ได้ส่ง"}
            </p>
            <button
              type="button"
              className="exam-create-resume-btn tap-target"
              onClick={() => {
                window.location.assign(`/exam/${resumeAttempt.attemptId}`);
              }}
            >
              กลับไปทำต่อ
            </button>
          </div>
        ) : null}

        <div className="exam-create-agency">
          <span className="exam-create-label">หน่วยงานที่เลือก</span>
          <p className="exam-create-agency-name">{displayAgencyTitle}</p>
        </div>

        <div className="exam-create-summary">
          <div>
            <span className="exam-create-stat-label">จำนวนข้อ</span>
            <strong className="exam-create-stat-value">
              {DEFAULT_QUESTION_COUNT} ข้อ
            </strong>
          </div>
          <div>
            <span className="exam-create-stat-label">รายวิชา / หัวข้อ</span>
            <strong className="exam-create-stat-value">
              {topics.length > 0 ? `${topics.length} หัวข้อ` : "—"}
            </strong>
          </div>
        </div>

        <section className="exam-create-topics" aria-live="polite">
          <h2 className="exam-create-topics-title">
            รายวิชา / หัวข้อจากฐานข้อมูล
            {!loadingSyllabus && !syllabusError && topics.length > 0
              ? ` (${topics.length})`
              : ""}
          </h2>
          {loadingSyllabus ? (
            <p className="exam-create-topics-empty">กำลังโหลดรายวิชา…</p>
          ) : syllabusError ? (
            <p className="exam-create-topics-empty" role="alert">
              {syllabusError}
            </p>
          ) : topics.length === 0 ? (
            <p className="exam-create-topics-empty">
              ไม่พบรายวิชาของหน่วยงานนี้ในฐานข้อมูล
            </p>
          ) : (
            <ol className="exam-create-topics-list">
              {topics.map((topic, index) => (
                <li
                  key={`${topic.syllabus_item_id}-${index}`}
                  id={`exam-create-topic-${topic.syllabus_item_id}-${index}`}
                  className={
                    index === safeTopicIndex ? "is-focused" : undefined
                  }
                  onClick={() => setTopicIndex(index)}
                >
                  <span className="exam-create-topic-id">
                    {topic.syllabus_item_id}
                  </span>
                  <span className="exam-create-topic-title">{topic.title}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {generating ? (
          <div className="exam-create-progress" role="status">
            <div className="exam-create-progress-meta">
              <span>รอสักครู่ AI กำลังสร้างข้อสอบ...</span>
              <span className="tabular-nums">{progress.percent}%</span>
            </div>
            <div
              className="exam-create-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
              aria-label="ความคืบหน้าการสร้างข้อสอบ"
            >
              <div
                className="exam-create-progress-fill"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <p className="exam-create-progress-count tabular-nums">
              {progress.generatedCount}/{progress.targetCount} ข้อ
            </p>
          </div>
        ) : null}

        {error ? (
          <p className="exam-create-error" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          className="exam-create-submit tap-target"
          disabled={!agencySlug || generating || topics.length === 0}
          onClick={() => void onGenerate()}
        >
          {generating ? "รอสักครู่ AI กำลังสร้างข้อสอบ..." : "สร้างข้อสอบ"}
        </button>
      </article>
    </div>
  );
}
