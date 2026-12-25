"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { NewsFormModal } from "@/components/news/NewsFormModal";
import {
  formatThaiBuddhistDate,
  sanitizeExternalUrl,
} from "@/lib/applications-utils";
import {
  matchesNewsFilterTab,
  resolveNewsStatus,
  type NewsFilterTab,
} from "@/lib/news-utils";
import {
  NEWS_STATUS_LABELS,
  type NewsPost,
  type NewsPostInput,
  type NewsStatusTag,
} from "@/types/news";

const PAGE_SIZE = 8;

const FILTER_TABS: Array<{
  key: NewsFilterTab;
  label: string;
  dotClass?: string;
}> = [
  { key: "all", label: "ทั้งหมด" },
  { key: "pinned", label: "ปักหมุด", dotClass: "bg-rose-500" },
  { key: "open", label: "เปิดรับสมัครอยู่", dotClass: "bg-emerald-500" },
  { key: "schedule", label: "ประกาศรายชื่อ/วันสอบ", dotClass: "bg-amber-500" },
  {
    key: "study_guide",
    label: "แนวข้อสอบ & สรุปเนื้อหา",
    dotClass: "bg-teal-500",
  },
  { key: "closed", label: "ปิดรับสมัครแล้ว", dotClass: "bg-rose-600" },
];

function StatusBadge({
  item,
  effectiveStatus,
}: {
  item: NewsPost;
  effectiveStatus: NewsStatusTag;
}) {
  const label = NEWS_STATUS_LABELS[effectiveStatus] ?? "ประกาศทั่วไป";
  const prefix = item.isPinned && effectiveStatus !== "closed" ? "ปักหมุด • " : "";

  if (effectiveStatus === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">
        <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden />
        <span>ปิดรับสมัครแล้ว</span>
      </span>
    );
  }

  if (effectiveStatus === "upcoming") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">
        {item.isPinned ? (
          <PinMiniIcon className="text-sky-600" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden />
        )}
        <span>{prefix}กำลังจะเปิดรับ</span>
      </span>
    );
  }

  if (effectiveStatus === "open") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
        {item.isPinned ? (
          <PinMiniIcon className="text-rose-500" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
        )}
        <span>{prefix}เปิดรับสมัคร</span>
      </span>
    );
  }

  if (effectiveStatus === "candidate_list") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
        {item.isPinned ? (
          <PinMiniIcon className="text-amber-600" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
        )}
        <span>{prefix}ประกาศรายชื่อ</span>
      </span>
    );
  }

  if (effectiveStatus === "exam_date") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">
        {item.isPinned ? (
          <PinMiniIcon className="text-sky-600" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden />
        )}
        <span>{prefix}วันสอบข้อเขียน</span>
      </span>
    );
  }

  if (effectiveStatus === "study_guide") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
        <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden />
        <span>{prefix}แนวข้อสอบ</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700">
      <span>{prefix}{label}</span>
    </span>
  );
}

function PinMiniIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M16 3l5 5-3 3 1 5-4-4-6 6-1-1 6-6-4-4 5 1 3-3z" />
    </svg>
  );
}

export function NewsBoardScreen() {
  const [items, setItems] = useState<NewsPost[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NewsFilterTab>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [now, setNow] = useState<Date | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/news", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: NewsPost[];
          isAdmin?: boolean;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "ไม่สามารถโหลดกระดานข่าวสารได้");
        }
        return {
          items: Array.isArray(data.items) ? data.items : [],
          isAdmin: Boolean(data.isAdmin),
        };
      })
      .then((loaded) => {
        if (!active) {
          return;
        }
        setNow(new Date());
        setItems(loaded.items);
        setIsAdmin(loaded.isAdmin);
        setError(null);
      })
      .catch((err) => {
        if (!active) {
          return;
        }
        setNow(new Date());
        setError(
          err instanceof Error ? err.message : "ไม่สามารถโหลดกระดานข่าวสารได้",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const tabCounts = useMemo(() => {
    const counts: Record<NewsFilterTab, number> = {
      all: items.length,
      pinned: 0,
      open: 0,
      schedule: 0,
      study_guide: 0,
      closed: 0,
    };
    for (const item of items) {
      if (matchesNewsFilterTab(item, "pinned", now)) counts.pinned += 1;
      if (matchesNewsFilterTab(item, "open", now)) counts.open += 1;
      if (matchesNewsFilterTab(item, "schedule", now)) counts.schedule += 1;
      if (matchesNewsFilterTab(item, "study_guide", now)) counts.study_guide += 1;
      if (matchesNewsFilterTab(item, "closed", now)) counts.closed += 1;
    }
    return counts;
  }, [items, now]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!matchesNewsFilterTab(item, activeTab, now)) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(q) ||
        (item.agencyName?.toLowerCase().includes(q) ?? false) ||
        (item.position?.toLowerCase().includes(q) ?? false) ||
        (item.examTopics?.toLowerCase().includes(q) ?? false) ||
        (item.summary?.toLowerCase().includes(q) ?? false)
      );
    });
    // ปักหมุดอยู่บนสุดเสมอ
    return [...list].sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
  }, [items, activeTab, query, now]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredItems.slice(startIndex, startIndex + PAGE_SIZE);

  async function handleCreateNews(payload: NewsPostInput) {
    const res = await fetch("/api/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { item?: NewsPost; error?: string };
    if (!res.ok || !data.item) {
      throw new Error(data.error || "ไม่สามารถเพิ่มประกาศข่าวได้");
    }
    setItems((prev) => [data.item!, ...prev]);
  }

  return (
    <div className="news-board-page space-y-5">
      {/* Header + Search + Admin button */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="shrink-0 text-blue-700"
              aria-hidden
            >
              <path
                d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15.5 8.5a4 4 0 0 1 0 7M18.5 6a7.5 7.5 0 0 1 0 12"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>กระดานข่าวสารและประกาศสอบ (นายช่างโยธา)</span>
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            รวบรวมประกาศรับสมัคร กำหนดการสอบ จำนวนอัตรา และแนวข้อสอบนายช่างโยธาทุกหน่วยงาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-72 sm:flex-initial">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
              <path
                d="M20 20l-3.5-3.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="ค้นหาหน่วยงาน ตำแหน่ง หรือแนวข้อสอบ..."
              className="w-full rounded-full border border-slate-200 bg-white py-2 pr-4 pl-9 text-xs text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-sm"
            />
          </div>

          {isAdmin ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-full bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800 sm:text-sm"
              >
                + เพิ่มประกาศข่าว
              </button>
              <Link
                href="/admin/news"
                className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                จัดการ (แอดมิน)
              </Link>
            </div>
          ) : (
            <Link
              href="/admin/news"
              className="rounded-full bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800 sm:text-sm"
            >
              + เพิ่มประกาศข่าว (แอดมิน)
            </Link>
          )}
        </div>
      </header>

      {/* Filter Pills with Counts */}
      <div role="tablist" aria-label="ตัวกรองข่าวสาร" className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition sm:text-[13px] ${
                active
                  ? "border-blue-600 bg-blue-50 text-blue-700 shadow-xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
              }`}
            >
              {tab.dotClass ? (
                <span className={`h-2 w-2 rounded-full ${tab.dotClass}`} aria-hidden />
              ) : null}
              <span>
                {tab.label} ({tabCounts[tab.key]})
              </span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="ed-card p-10 text-center text-sm text-slate-500">
          กำลังโหลดกระดานข่าวสารและประกาศสอบ...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="ed-card space-y-2 p-10 text-center">
          <p className="text-base font-bold text-slate-800">
            ยังไม่มีประกาศข่าวในหมวดนี้
          </p>
          <p className="text-xs text-slate-500">
            แอดมินสามารถเพิ่มประกาศรับสมัคร กำหนดการสอบ และแนวข้อสอบได้ที่หน้าจัดการข่าวสาร
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.05)] md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold text-slate-600">
                    <th className="px-4 py-3.5 whitespace-nowrap">สถานะ</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">หน่วยงาน / ตำแหน่ง</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">จำนวนที่รับ</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">วันปิดรับ / วันสอบ</th>
                    <th className="px-4 py-3.5">แนวข้อสอบ / หัวข้อสอบ</th>
                    <th className="px-4 py-3.5 text-right whitespace-nowrap">ลิงก์ประกาศ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((item) => {
                    const resolved = resolveNewsStatus(item, now);
                    const safeUrl = sanitizeExternalUrl(item.driveUrl);
                    const linkLabel = item.linkLabel?.trim() || "ดูประกาศ";
                    const agencyDisplay = item.agencyName || item.title;
                    const topicsDisplay = item.examTopics || item.summary || "—";

                    return (
                      <tr
                        key={item.id}
                        className="align-middle transition hover:bg-blue-50/35"
                      >
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            item={item}
                            effectiveStatus={resolved.effectiveStatus}
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-extrabold text-slate-900">
                            {agencyDisplay}
                          </p>
                          {item.position ? (
                            <p className="mt-0.5 text-xs text-slate-500">
                              {item.position}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-bold text-slate-800">
                            {item.openings || "—"}
                          </p>
                          {item.salary ? (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {item.salary}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p
                            className={`text-xs font-bold ${
                              resolved.effectiveStatus === "closed"
                                ? "text-rose-700"
                                : "text-slate-800"
                            }`}
                          >
                            {resolved.primaryDateText}
                          </p>
                          {resolved.countdownText ? (
                            <p className="mt-0.5 text-xs font-semibold text-blue-700">
                              {resolved.countdownText}
                            </p>
                          ) : null}
                          {item.publishedDate ? (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              ประกาศ: {formatThaiBuddhistDate(item.publishedDate)}
                            </p>
                          ) : null}
                        </td>
                        <td className="max-w-md px-4 py-3.5 text-xs leading-relaxed text-slate-700">
                          <p className="line-clamp-2">{topicsDisplay}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-bold text-blue-700 transition hover:border-blue-600 hover:bg-blue-50"
                            >
                              <span>{linkLabel}</span>
                              <span aria-hidden>↗</span>
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="space-y-3 md:hidden">
            {pageItems.map((item) => {
              const resolved = resolveNewsStatus(item, now);
              const safeUrl = sanitizeExternalUrl(item.driveUrl);
              const linkLabel = item.linkLabel?.trim() || "ดูประกาศ";
              const agencyDisplay = item.agencyName || item.title;
              const topicsDisplay = item.examTopics || item.summary;

              return (
                <article
                  key={item.id}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge
                      item={item}
                      effectiveStatus={resolved.effectiveStatus}
                    />
                    {item.openings ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                        {item.openings}
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900">
                      {agencyDisplay}
                    </h2>
                    {item.position ? (
                      <p className="text-xs text-slate-500">{item.position}</p>
                    ) : null}
                  </div>

                  <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <p
                      className={`font-bold ${
                        resolved.effectiveStatus === "closed"
                          ? "text-rose-700"
                          : "text-slate-800"
                      }`}
                    >
                      {resolved.primaryDateText}{" "}
                      {resolved.countdownText ? (
                        <span className="text-blue-700">
                          {resolved.countdownText}
                        </span>
                      ) : null}
                    </p>
                    {item.publishedDate ? (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        วันประกาศ: {formatThaiBuddhistDate(item.publishedDate)}
                      </p>
                    ) : null}
                  </div>

                  {topicsDisplay ? (
                    <p className="text-xs leading-relaxed text-slate-700">
                      <span className="font-bold text-slate-800">แนวข้อสอบ: </span>
                      {topicsDisplay}
                    </p>
                  ) : null}

                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                    >
                      <span>{linkLabel}</span>
                      <span aria-hidden>↗</span>
                    </a>
                  ) : null}
                </article>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              แสดง {startIndex + 1} -{" "}
              {Math.min(startIndex + PAGE_SIZE, filteredItems.length)} จากทั้งหมด{" "}
              {filteredItems.length} รายการ
            </p>
            {totalPages > 1 ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  ◀
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={`rounded-lg border px-2.5 py-1 font-bold ${
                        num === safePage
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {num}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  ▶
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}

      {isAdmin ? (
        <NewsFormModal
          key={modalOpen ? "public-admin-new-news" : "public-admin-closed"}
          open={modalOpen}
          initialItem={null}
          onClose={() => setModalOpen(false)}
          onSave={handleCreateNews}
        />
      ) : null}
    </div>
  );
}
