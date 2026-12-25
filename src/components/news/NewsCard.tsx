"use client";

import {
  formatThaiBuddhistDate,
  sanitizeExternalUrl,
} from "@/lib/applications-utils";
import { resolveNewsStatus } from "@/lib/news-utils";
import {
  NEWS_CATEGORY_LABELS,
  NEWS_STATUS_LABELS,
  type NewsPost,
} from "@/types/news";

export function NewsCard({
  item,
  now = null,
}: {
  item: NewsPost;
  now?: Date | null;
}) {
  const safeDriveUrl = sanitizeExternalUrl(item.driveUrl);
  const resolved = resolveNewsStatus(item, now);
  const showPinBadge = item.isPinned || item.category === "pinned";
  const categoryLabel = showPinBadge
    ? NEWS_CATEGORY_LABELS.pinned
    : NEWS_CATEGORY_LABELS[item.category];

  const badgeTone = showPinBadge
    ? "bg-rose-50 text-rose-700 border-rose-200/80"
    : item.category === "exam_schedule"
      ? "bg-sky-50 text-sky-700 border-sky-200/80"
      : "bg-indigo-50 text-indigo-700 border-indigo-200/80";

  const statusTone =
    resolved.effectiveStatus === "open"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : resolved.effectiveStatus === "closed"
        ? "bg-rose-50 text-rose-700 border-rose-200"
        : "bg-blue-50 text-blue-700 border-blue-200";

  const heading =
    item.agencyName && item.position
      ? `${item.agencyName} — ${item.position}`
      : item.title;
  const subtext = item.examTopics || item.summary;

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_20px_rgba(15,23,42,0.05)] transition hover:border-blue-200 hover:shadow-[0_10px_26px_rgba(37,99,235,0.09)]">
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeTone}`}
          >
            <span>{categoryLabel}</span>
          </span>
          {item.openings ? (
            <span className="text-[11px] font-bold text-slate-500">
              {item.openings}
            </span>
          ) : null}
        </div>

        <h3 className="line-clamp-2 text-[14.5px] font-extrabold leading-snug text-slate-900">
          {heading}
        </h3>

        {subtext ? (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {subtext}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <span className="text-xs font-medium text-slate-500">
          {item.publishedDate
            ? formatThaiBuddhistDate(item.publishedDate)
            : formatThaiBuddhistDate(item.createdAt.slice(0, 10))}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {resolved.effectiveStatus !== "none" ? (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusTone}`}
            >
              {NEWS_STATUS_LABELS[resolved.effectiveStatus]}
            </span>
          ) : null}

          {safeDriveUrl ? (
            <a
              href={safeDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              <span>{item.linkLabel || "ดูประกาศ"} ↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
