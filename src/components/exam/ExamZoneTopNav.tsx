"use client";

import type { ReactNode } from "react";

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

type Props = {
  onBack: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  countLabel?: string;
  title?: string;
  trailing?: ReactNode;
  prevAriaLabel?: string;
  nextAriaLabel?: string;
  className?: string;
};

/** แถบบนโซนสอบ: กลับ + ลูกศรก่อน/ถัดไป — ใช้ร่วมหลายหน้า ไม่ทับเนื้อหา */
export function ExamZoneTopNav({
  onBack,
  onPrev,
  onNext,
  prevDisabled = false,
  nextDisabled = false,
  countLabel,
  title,
  trailing,
  prevAriaLabel = "ก่อนหน้า",
  nextAriaLabel = "ถัดไป",
  className = "",
}: Props) {
  const showPager = typeof onPrev === "function" || typeof onNext === "function";

  return (
    <div
      className={`exam-zone-topnav${className ? ` ${className}` : ""}`}
      role="navigation"
      aria-label="นำทางโซนสอบ"
    >
      <button
        type="button"
        className="exam-zone-topnav-back tap-target"
        onClick={onBack}
        aria-label="ย้อนกลับไปหน้าก่อนหน้า"
      >
        <ChevronLeftIcon />
        <span>กลับ</span>
      </button>

      {title ? <p className="exam-zone-topnav-title">{title}</p> : null}

      {showPager ? (
        <div className="exam-zone-topnav-pager" aria-label="เลื่อนก่อนหน้าหรือถัดไป">
          <button
            type="button"
            className="exam-zone-topnav-arrow tap-target"
            onClick={onPrev}
            disabled={prevDisabled || !onPrev}
            aria-label={prevAriaLabel}
          >
            <ChevronLeftIcon />
          </button>
          {countLabel ? (
            <span className="exam-zone-topnav-count tabular-nums" aria-hidden>
              {countLabel}
            </span>
          ) : null}
          <button
            type="button"
            className="exam-zone-topnav-arrow tap-target"
            onClick={onNext}
            disabled={nextDisabled || !onNext}
            aria-label={nextAriaLabel}
          >
            <ChevronRightIcon />
          </button>
        </div>
      ) : null}

      {trailing ? (
        <div className="exam-zone-topnav-trailing">{trailing}</div>
      ) : null}
    </div>
  );
}
