"use client";

import {
  formatThaiBuddhistDate,
  sanitizeExternalUrl,
} from "@/lib/applications-utils";
import {
  NEWS_CATEGORY_LABELS,
  NEWS_STATUS_LABELS,
  type NewsPost,
} from "@/types/news";

export function NewsCard({
  item,
  onEdit,
  onDelete,
  busy,
}: {
  item: NewsPost;
  onEdit?: (item: NewsPost) => void;
  onDelete?: (item: NewsPost) => void;
  busy?: boolean;
}) {
  const safeDriveUrl = sanitizeExternalUrl(item.driveUrl);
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
    item.statusTag === "open"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : item.statusTag === "closed"
        ? "bg-slate-100 text-slate-600 border-slate-200"
        : "bg-blue-50 text-blue-700 border-blue-200";

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_20px_rgba(15,23,42,0.05)] transition hover:border-blue-200 hover:shadow-[0_10px_26px_rgba(37,99,235,0.09)]">
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeTone}`}
          >
            {showPinBadge ? (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M16 3l5 5-3 3 1 5-4-4-6 6-1-1 6-6-4-4 5 1 3-3z" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M8 3v4M16 3v4M3 10h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
            <span>{categoryLabel}</span>
          </span>

          {onEdit || onDelete ? (
            <div className="flex items-center gap-1">
              {onEdit ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(item)}
                  className="rounded-md px-2 py-0.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"
                >
                  แก้ไข
                </button>
              ) : null}
              {onDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(item)}
                  className="rounded-md px-2 py-0.5 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  ลบ
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <h3 className="line-clamp-2 text-[14.5px] font-extrabold leading-snug text-slate-900">
          {item.title}
        </h3>

        {item.summary ? (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {item.summary}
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
          {item.statusTag !== "none" ? (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusTone}`}
            >
              {NEWS_STATUS_LABELS[item.statusTag]}
            </span>
          ) : null}

          {safeDriveUrl ? (
            <a
              href={safeDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M8.5 3.5h7l6 10.5h-7l-6-10.5z" fill="#F4B400" />
                <path d="M2.5 14l6-10.5 3.5 6-6 10.5-3.5-6z" fill="#0F9D58" />
                <path d="M6 20h12l3.5-6h-12L6 20z" fill="#4285F4" />
              </svg>
              <span>Google Drive</span>
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
