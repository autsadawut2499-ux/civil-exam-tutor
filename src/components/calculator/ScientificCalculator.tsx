"use client";

import { useMemo, useState } from "react";

function formatResult(n: number): string {
  if (!Number.isFinite(n)) {
    return "ผิดพลาด";
  }
  const rounded = Math.round(n * 1e6) / 1e6;
  let text = String(rounded);
  if (text.includes("e") || text.length > 12) {
    text = rounded.toPrecision(8).replace(/\.?0+$/, "");
  }
  return text;
}

/** ประเมินนิพจน์เครื่องคิดเลขวิทยาศาสตร์ (องศาสำหรับ sin/cos/tan) */
function evaluateExpression(raw: string): number {
  let s = raw
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, `(${Math.PI})`)
    .replace(/√\(/g, "sqrt(")
    .replace(/√([0-9.]+)/g, "sqrt($1)")
    .replace(/(\d+\.?\d*)%/g, "($1/100)")
    .replace(/\^/g, "**")
    .replace(/\bsin\s*\(/gi, "sin(")
    .replace(/\bcos\s*\(/gi, "cos(")
    .replace(/\btan\s*\(/gi, "tan(")
    .replace(/\blog\s*\(/gi, "log(")
    .replace(/\bln\s*\(/gi, "ln(");

  if (/[^0-9+\-*/().,\sA-Za-z*]/.test(s)) {
    throw new Error("invalid");
  }

  const deg = Math.PI / 180;
  // eslint-disable-next-line no-new-func
  const fn = new Function(
    "sin",
    "cos",
    "tan",
    "log",
    "ln",
    "sqrt",
    `"use strict"; return (${s});`,
  ) as (
    sin: (x: number) => number,
    cos: (x: number) => number,
    tan: (x: number) => number,
    log: (x: number) => number,
    ln: (x: number) => number,
    sqrt: (x: number) => number,
  ) => number;

  return fn(
    (x) => Math.sin(x * deg),
    (x) => Math.cos(x * deg),
    (x) => Math.tan(x * deg),
    (x) => Math.log10(x),
    (x) => Math.log(x),
    (x) => Math.sqrt(x),
  );
}

type KeyTone = "sci" | "num" | "op" | "clear" | "util";

type KeyDef = {
  label: string;
  insert?: string;
  action?: "clear" | "back" | "eq" | "pow" | "ce";
  tone: KeyTone;
  /** column span in the active grid */
  span?: 2 | 3;
  /** row span (e.g. tall +) */
  rowSpan?: 2;
};

const SCI_ROW_1: KeyDef[] = [
  { label: "(", insert: "(", tone: "sci" },
  { label: ")", insert: ")", tone: "sci" },
  { label: "xʸ", action: "pow", tone: "sci" },
  { label: "π", insert: "π", tone: "sci" },
  { label: "sin", insert: "sin(", tone: "sci" },
  { label: "cos", insert: "cos(", tone: "sci" },
];

const SCI_ROW_2: KeyDef[] = [
  { label: "tan", insert: "tan(", tone: "sci" },
  { label: "log", insert: "log(", tone: "sci" },
  { label: "ln", insert: "ln(", tone: "sci" },
  { label: "√", insert: "√(", tone: "sci" },
  { label: "^", action: "pow", tone: "sci" },
  { label: "%", insert: "%", tone: "sci" },
];

/**
 * Main pad matching standard 6×4 calculator layout:
 *   ⌫  7  8  9  %  √
 *   →  4  5  6  ×  ÷
 *   CE 1  2  3  +  −   (+ spans 2 rows)
 *   AC 0 00  .  +  =
 */
const MAIN_KEYS: KeyDef[] = [
  { label: "⌫", action: "back", tone: "util" },
  { label: "7", insert: "7", tone: "num" },
  { label: "8", insert: "8", tone: "num" },
  { label: "9", insert: "9", tone: "num" },
  { label: "%", insert: "%", tone: "op" },
  { label: "√", insert: "√(", tone: "op" },

  { label: "→", action: "back", tone: "util" },
  { label: "4", insert: "4", tone: "num" },
  { label: "5", insert: "5", tone: "num" },
  { label: "6", insert: "6", tone: "num" },
  { label: "×", insert: "×", tone: "op" },
  { label: "÷", insert: "÷", tone: "op" },

  { label: "CE", action: "ce", tone: "clear" },
  { label: "1", insert: "1", tone: "num" },
  { label: "2", insert: "2", tone: "num" },
  { label: "3", insert: "3", tone: "num" },
  { label: "+", insert: "+", tone: "op", rowSpan: 2 },
  { label: "−", insert: "−", tone: "op" },

  { label: "AC", action: "clear", tone: "clear" },
  { label: "0", insert: "0", tone: "num" },
  { label: "00", insert: "00", tone: "num" },
  { label: ".", insert: ".", tone: "num" },
  // + already spans into this row (col 5)
  { label: "=", action: "eq", tone: "op" },
];

export function ScientificCalculator() {
  const [expr, setExpr] = useState("sin(45)×15.2+ln(8)");
  const [result, setResult] = useState("12.827");
  const [error, setError] = useState(false);

  const displayExpr = useMemo(() => expr || "0", [expr]);

  function append(chunk: string) {
    setError(false);
    setExpr((prev) => {
      if (prev === "0" && /^[0-9.]+$/.test(chunk)) {
        return chunk.replace(/^0+(?=\d)/, "") || chunk;
      }
      return `${prev}${chunk}`;
    });
  }

  function clearAll() {
    setExpr("");
    setResult("0");
    setError(false);
  }

  function clearEntry() {
    setError(false);
    setExpr("");
  }

  function backspace() {
    setError(false);
    setExpr((prev) => prev.slice(0, -1));
  }

  function equals() {
    const source = expr.trim();
    if (!source) {
      setResult("0");
      return;
    }
    try {
      const value = evaluateExpression(source);
      const text = formatResult(value);
      setResult(text);
      setError(text === "ผิดพลาด");
      if (text !== "ผิดพลาด") {
        setExpr(text);
      }
    } catch {
      setResult("ผิดพลาด");
      setError(true);
    }
  }

  function press(key: KeyDef) {
    if (key.action === "clear") {
      clearAll();
      return;
    }
    if (key.action === "ce") {
      clearEntry();
      return;
    }
    if (key.action === "back") {
      backspace();
      return;
    }
    if (key.action === "eq") {
      equals();
      return;
    }
    if (key.action === "pow") {
      append("^(");
      return;
    }
    if (key.insert) {
      append(key.insert);
    }
  }

  return (
    <div className="sci-calc">
      <div className="sci-calc-display" aria-live="polite">
        <p className="sci-calc-expr">{displayExpr}</p>
        <p className={`sci-calc-result ${error ? "sci-calc-result-error" : ""}`}>
          {result}
        </p>
      </div>

      <div className="sci-calc-pad" role="group" aria-label="แป้นกด">
        <div className="sci-calc-sci" aria-label="ฟังก์ชันวิทยาศาสตร์">
          {SCI_ROW_1.map((k) => (
            <CalcKey key={`sci1-${k.label}`} def={k} onPress={press} />
          ))}
          {SCI_ROW_2.map((k) => (
            <CalcKey key={`sci2-${k.label}`} def={k} onPress={press} />
          ))}
        </div>

        <div className="sci-calc-main" aria-label="แป้นตัวเลข">
          {MAIN_KEYS.map((k) => (
            <CalcKey
              key={`main-${k.label}-${k.action ?? k.insert}`}
              def={k}
              onPress={press}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CalcKey({
  def,
  onPress,
}: {
  def: KeyDef;
  onPress: (key: KeyDef) => void;
}) {
  const spanClass =
    def.span === 2
      ? "sci-calc-key-span-2"
      : def.span === 3
        ? "sci-calc-key-span-3"
        : "";
  const tallClass = def.rowSpan === 2 ? "sci-calc-key-tall" : "";

  return (
    <button
      type="button"
      className={`sci-calc-key sci-calc-key-${def.tone} ${spanClass} ${tallClass}`.trim()}
      onClick={() => onPress(def)}
      aria-label={def.label}
    >
      {def.label}
    </button>
  );
}
