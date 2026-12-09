"use client";

import type { ViewportMode } from "./viewport-mode";

type Props = {
  mode: ViewportMode;
  onChange: (mode: ViewportMode) => void;
};

function PhoneIcon() {
  return (
    <svg
      className="viewport-preview-icon"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <rect
        x="7"
        y="2.5"
        width="10"
        height="19"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M10 18.5h4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DesktopIcon() {
  return (
    <svg
      className="viewport-preview-icon"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <rect
        x="2.5"
        y="4"
        width="19"
        height="13"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M8 20.5h8M12 17v3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ViewportPreviewBar({ mode, onChange }: Props) {
  return (
    <div
      className="viewport-preview-bar"
      role="toolbar"
      aria-label="สลับมุมมองอุปกรณ์"
      suppressHydrationWarning
    >
      <p className="viewport-preview-bar-title" suppressHydrationWarning>
        ศูนย์รวมข้อสอบนายช่างโยธา
      </p>
      <div className="viewport-preview-toggle" role="group" aria-label="Mobile หรือ Desktop">
        <button
          type="button"
          className={`viewport-preview-btn ${mode === "mobile" ? "is-active" : ""}`}
          onClick={() => onChange("mobile")}
          aria-pressed={mode === "mobile"}
        >
          <PhoneIcon />
          Mobile
        </button>
        <button
          type="button"
          className={`viewport-preview-btn ${mode === "desktop" ? "is-active" : ""}`}
          onClick={() => onChange("desktop")}
          aria-pressed={mode === "desktop"}
        >
          <DesktopIcon />
          Desktop
        </button>
      </div>
    </div>
  );
}
