"use client";

import { useRef, useState } from "react";

type Props = {
  idPrefix: string;
  value: string;
  onChange: (digits: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
};

const PIN_COUNT = 6;

function toSlots(raw: string): string[] {
  const digits = raw.replace(/\D/g, "").slice(0, PIN_COUNT);
  return Array.from({ length: PIN_COUNT }, (_, i) => digits[i] ?? "");
}

export function PinSixDigitInput({
  idPrefix,
  value,
  onChange,
  disabled = false,
  ariaLabel = "รหัส PIN 6 หลัก",
}: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const [visible, setVisible] = useState(false);
  const slots = toSlots(value);

  function focusSlot(index: number) {
    const clamped = Math.max(0, Math.min(PIN_COUNT - 1, index));
    const el = refs.current[clamped];
    if (el) {
      el.focus();
      el.select();
    }
  }

  function updateSlots(nextSlots: string[]) {
    onChange(nextSlots.join(""));
  }

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      const next = [...slots];
      next[index] = "";
      updateSlots(next);
      return;
    }

    if (digits.length > 1) {
      const next = [...slots];
      const start = digits.length >= PIN_COUNT ? 0 : index;
      for (let i = 0; i < digits.length && start + i < PIN_COUNT; i++) {
        next[start + i] = digits[i]!;
      }
      updateSlots(next);
      focusSlot(Math.min(PIN_COUNT - 1, start + digits.length));
      return;
    }

    const next = [...slots];
    next[index] = digits[0]!;
    updateSlots(next);
    if (index < PIN_COUNT - 1) {
      focusSlot(index + 1);
    }
  }

  function handleKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...slots];
      if (next[index]) {
        next[index] = "";
        updateSlots(next);
      } else if (index > 0) {
        next[index - 1] = "";
        updateSlots(next);
        focusSlot(index - 1);
      }
      return;
    }
    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      focusSlot(index - 1);
      return;
    }
    if (e.key === "ArrowRight" && index < PIN_COUNT - 1) {
      e.preventDefault();
      focusSlot(index + 1);
    }
  }

  function handlePaste(
    index: number,
    e: React.ClipboardEvent<HTMLInputElement>,
  ) {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, PIN_COUNT);
    if (!pasted) {
      return;
    }
    const next = [...slots];
    const start = pasted.length >= PIN_COUNT ? 0 : index;
    for (let i = 0; i < pasted.length && start + i < PIN_COUNT; i++) {
      next[start + i] = pasted[i]!;
    }
    updateSlots(next);
    focusSlot(Math.min(PIN_COUNT - 1, start + pasted.length));
  }

  return (
    <div className="pin-six-wrap">
      <div className="pin-six-grid" role="group" aria-label={ariaLabel}>
        {slots.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={`${idPrefix}-pin-${index}`}
            type={visible ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete="off"
            aria-label={`รหัส PIN หลักที่ ${index + 1}`}
            value={digit}
            disabled={disabled}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={(e) => handlePaste(index, e)}
            onFocus={(e) => e.currentTarget.select()}
            className="pin-six-cell"
          />
        ))}
      </div>
      <button
        type="button"
        className="pin-six-toggle"
        disabled={disabled}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? "ซ่อน" : "แสดง"}
      </button>
    </div>
  );
}
