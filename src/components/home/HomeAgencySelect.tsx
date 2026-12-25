"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { AgencySealIcon } from "@/components/home/AgencySealIcon";
import {
  HOME_AGENCY_OPTIONS,
  type HomeAgencyOption,
} from "@/components/home/agency-home-options";
import { NewsCard } from "@/components/news/NewsCard";
import { NewsFormModal } from "@/components/news/NewsFormModal";
import { writeLocalPreferences } from "@/lib/learner-preferences";
import type { NewsPost, NewsPostInput } from "@/types/news";

type HomeFilterKey =
  | "all"
  | "open"
  | "dpd"
  | "local"
  | "oag"
  | "news"
  | "popular";

const FILTER_PILLS: Array<{ key: HomeFilterKey; label: string }> = [
  { key: "all", label: "ทั้งหมด" },
  { key: "open", label: "เปิดรับสมัครอยู่" },
  { key: "dpd", label: "กรมโยธาฯ" },
  { key: "local", label: "ท้องถิ่น/อบต." },
  { key: "oag", label: "สำนักงานอัยการ" },
  { key: "news", label: "ข่าวสารประชาสัมพันธ์" },
  { key: "popular", label: "ยอดนิยม" },
];

const POPULAR_SLUGS = new Set([
  "oag",
  "dpd",
  "doh",
  "drr",
  "rid",
  "dola",
  "bma",
  "lands",
]);

const DPD_GROUP_SLUGS = new Set(["dpd", "doh", "drr", "rid"]);
const LOCAL_GROUP_SLUGS = new Set(["dola", "bma"]);

export function HomeAgencySelect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<HomeFilterKey>("all");
  const [newsItems, setNewsItems] = useState<NewsPost[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsModalOpen, setNewsModalOpen] = useState(false);

  useEffect(() => {
    document.body.classList.add("home-landing-active");
    return () => {
      document.body.classList.remove("home-landing-active");
    };
  }, []);

  useEffect(() => {
    router.prefetch("/exam");
  }, [router]);

  useEffect(() => {
    if (searchParams.get("focus") === "search") {
      searchInputRef.current?.focus();
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    fetch("/api/news?limit=6", { cache: "no-store" })
      .then(
        (res) =>
          res.json() as Promise<{ items?: NewsPost[]; isAdmin?: boolean }>,
      )
      .then((data) => {
        if (!active) {
          return;
        }
        setNow(new Date());
        if (Array.isArray(data.items)) {
          setNewsItems(data.items);
        }
        setIsAdmin(Boolean(data.isAdmin));
      })
      .catch(() => {
        if (active) {
          setNow(new Date());
        }
      })
      .finally(() => {
        if (active) {
          setNewsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const openAgencySlugs = useMemo(() => {
    const set = new Set<string>();
    for (const post of newsItems) {
      if (post.statusTag === "open" && post.agencySlug) {
        set.add(post.agencySlug);
      }
    }
    return set;
  }, [newsItems]);

  const filteredNews = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = newsItems.filter((item) => {
      if (!q) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(q) ||
        (item.summary?.toLowerCase().includes(q) ?? false)
      );
    });
    return list.slice(0, 3);
  }, [newsItems, query]);

  const filteredAgencies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HOME_AGENCY_OPTIONS.filter((agency) => {
      if (q && !agency.title.toLowerCase().includes(q) && !agency.slug.includes(q)) {
        return false;
      }
      if (activeFilter === "all" || activeFilter === "news") {
        return true;
      }
      if (activeFilter === "open") {
        return openAgencySlugs.has(agency.slug);
      }
      if (activeFilter === "dpd") {
        return DPD_GROUP_SLUGS.has(agency.slug);
      }
      if (activeFilter === "local") {
        return LOCAL_GROUP_SLUGS.has(agency.slug);
      }
      if (activeFilter === "oag") {
        return agency.slug === "oag";
      }
      if (activeFilter === "popular") {
        return POPULAR_SLUGS.has(agency.slug);
      }
      return true;
    });
  }, [query, activeFilter, openAgencySlugs]);

  async function handleCreateNews(payload: NewsPostInput) {
    const res = await fetch("/api/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { item?: NewsPost; error?: string };
    if (!res.ok || !data.item) {
      throw new Error(data.error || "ไม่สามารถบันทึกข่าวสารได้");
    }
    setNewsItems((prev) => [data.item!, ...prev]);
  }

  return (
    <div className="home-landing-v2 space-y-8">
      {/* 2. Hero & Search */}
      <header className="flex flex-col items-center pt-2 text-center">
        <div className="mb-4 flex h-[86px] w-[86px] items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-sky-100 via-white to-blue-100 p-1.5 shadow-[0_12px_32px_rgba(37,99,235,0.18)]">
          <Image
            src="/brand/logo-ai.jpg"
            alt="โลโก้ ศูนย์รวมข้อสอบนายช่างโยธา"
            width={72}
            height={72}
            className="h-full w-full rounded-full object-cover"
            priority
          />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          ศูนย์รวมข้อสอบนายช่างโยธา
        </h1>
        <p className="mt-1.5 max-w-xl text-xs font-medium text-slate-500 sm:text-sm">
          คลังข้อสอบ สรุปเนื้อหา และระบบติดตามการสมัครสอบนายช่างโยธาอัจฉริยะ
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            searchInputRef.current?.focus();
          }}
          className="mt-5 flex w-full max-w-xl items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 pl-3.5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            className="shrink-0 text-slate-400"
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
            ref={searchInputRef}
            id="home-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาหน่วยงาน ตำแหน่ง หรือข่าวสาร..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="ค้นหา"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-800"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2.2" />
              <path
                d="M20 20l-3.5-3.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </form>
      </header>

      {/* 3. กระดานข่าวสารและประกาศล่าสุด */}
      <section aria-label="กระดานข่าวสารและประกาศล่าสุด" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 sm:text-lg">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              className="text-blue-700"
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
            <span>กระดานข่าวสารและประกาศล่าสุด</span>
          </h2>

          <div className="flex items-center gap-3">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setNewsModalOpen(true)}
                className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
              >
                + เพิ่มประกาศ
              </button>
            ) : null}
            <Link
              href="/news"
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 transition hover:text-blue-900 sm:text-sm"
            >
              <span>ดูทั้งหมด</span>
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>

        {newsLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-2xl border border-slate-200/80 bg-white/80"
              />
            ))}
          </div>
        ) : filteredNews.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/85 px-5 py-5">
            <div>
              <p className="text-sm font-bold text-slate-800">
                ยังไม่มีข่าวสารหรือประกาศในระบบ
              </p>
              <p className="text-xs text-slate-500">
                เพิ่มประกาศรับสมัคร กำหนดการสอบ หรือลิงก์ Google Drive เพื่อแสดงบนกระดานนี้
              </p>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setNewsModalOpen(true)}
                className="ed-btn-primary"
              >
                + เพิ่มข่าว / ประกาศ
              </button>
            ) : (
              <Link href="/admin/news" className="ed-btn-secondary">
                จัดการข่าว (แอดมิน)
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {filteredNews.map((item) => (
              <NewsCard key={item.id} item={item} now={now} />
            ))}
          </div>
        )}
      </section>

      {/* 4. แท็บกรอง & การ์ดหน่วยงาน 4 คอลัมน์ */}
      <section aria-label="เลือกหน่วยงานราชการ" className="space-y-4">
        <div
          role="tablist"
          aria-label="ตัวกรองหน่วยงาน"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_PILLS.map((pill) => {
            const active = activeFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (pill.key === "news") {
                    router.push("/news");
                    return;
                  }
                  setActiveFilter(pill.key);
                }}
                className={`rounded-full border px-4 py-1.5 text-xs font-bold transition sm:text-[13px] ${
                  active
                    ? "border-blue-700 bg-blue-700 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {filteredAgencies.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-bold text-slate-700">
              ไม่พบหน่วยงานที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveFilter("all");
              }}
              className="mt-3 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              แสดงหน่วยงานทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredAgencies.map((option) => (
              <AgencyCard
                key={option.id}
                option={option}
                isPopular={POPULAR_SLUGS.has(option.slug)}
                isOpen={openAgencySlugs.has(option.slug)}
              />
            ))}
          </div>
        )}
      </section>

      <NewsFormModal
        key={newsModalOpen ? "home-new-news" : "home-closed-news"}
        open={newsModalOpen}
        initialItem={null}
        onClose={() => setNewsModalOpen(false)}
        onSave={handleCreateNews}
      />
    </div>
  );
}

function AgencyCard({
  option,
  isPopular,
  isOpen,
}: {
  option: HomeAgencyOption;
  isPopular: boolean;
  isOpen: boolean;
}) {
  const href = `/exam?agency=${encodeURIComponent(option.slug)}`;

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_20px_rgba(15,23,42,0.05)] transition hover:border-blue-300 hover:shadow-[0_12px_28px_rgba(37,99,235,0.1)]">
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <AgencySealIcon optionId={option.id} accent={option.accent} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[14.5px] font-extrabold leading-snug text-slate-900">
            {option.title}
          </h3>
          {isOpen ? (
            <p className="mt-1 text-[11px] font-bold text-emerald-600">
              เปิดรับสมัครอยู่
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              ข้อสอบ &amp; เฉลยละเอียด
            </span>
            {isPopular ? (
              <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                ยอดนิยม
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <Link
        href={href}
        prefetch
        onClick={() => {
          writeLocalPreferences({
            departmentCode: option.slug,
            generateMode: "agency",
          });
        }}
        className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:border-blue-600 hover:bg-blue-50 hover:text-blue-700"
      >
        <span>เข้าสู่คลังข้อสอบ</span>
        <span aria-hidden>→</span>
      </Link>
    </article>
  );
}
