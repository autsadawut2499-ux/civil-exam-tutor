"use client";

import { useRef } from "react";

type Props = {
  idPrefix: string;
  value: string;
  onChange: (digits: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
};

const SLOT_COUNT = 10;

function toSlots(raw: string): string[] {
  const digits = raw.replace(/\D/g, "").slice(0, SLOT_COUNT);
  return Array.from({ length: SLOT_COUNT }, (_, i) => digits[i] ?? "");
}

export function PhoneTenDigitInput({
  idPrefix,
  value,
  onChange,
  disabled = false,
  ariaLabel = "เบอร์โทรศัพท์ 10 หลัก",
}: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const slots = toSlots(value);

  function focusSlot(index: number) {
    const clamped = Math.max(0, Math.min(SLOT_COUNT - 1, index));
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

    // Handle multi-digit input (e.g. mobile autofill / paste into single box)
    if (digits.length > 1) {
      const next = [...slots];
      const start = digits.length >= SLOT_COUNT ? 0 : index;
      for (let i = 0; i < digits.length && start + i < SLOT_COUNT; i++) {
        next[start + i] = digits[i]!;
      }
      updateSlots(next);
      focusSlot(Math.min(SLOT_COUNT - 1, start + digits.length));
      return;
    }

    const next = [...slots];
    next[index] = digits[0]!;
    updateSlots(next);
    if (index < SLOT_COUNT - 1) {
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
    if (e.key === "ArrowRight" && index < SLOT_COUNT - 1) {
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
      .slice(0, SLOT_COUNT);
    if (!pasted) {
      return;
    }
    const next = [...slots];
    const start = pasted.length >= SLOT_COUNT ? 0 : index;
    for (let i = 0; i < pasted.length && start + i < SLOT_COUNT; i++) {
      next[start + i] = pasted[i]!;
    }
    updateSlots(next);
    focusSlot(Math.min(SLOT_COUNT - 1, start + pasted.length));
  }

  return (
    <div
      className="phone-ten-grid"
      role="group"
      aria-label={ariaLabel}
    >
      {slots.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={`${idPrefix}-digit-${index}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          autoComplete={index === 0 ? "tel-national" : "off"}
          aria-label={`เบอร์โทรศัพท์หลักที่ ${index + 1}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          onFocus={(e) => e.currentTarget.select()}
          className="phone-ten-cell"
        />
      ))}
    </div>
  );
}
