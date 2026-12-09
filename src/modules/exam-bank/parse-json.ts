/**
 * รองรับ JSON ที่ export ไม่สมบูรณ์ (ต่อ array/object ติดกัน, NDJSON)
 */
export function parseExamBankFile(raw: string): unknown[] {
  const text = raw.trim();
  if (!text) {
    return [];
  }

  try {
    const parsed = JSON.parse(text) as unknown;
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    // ลองซ่อมรูปแบบ ][{ หรือ }{ ติดกัน
    const repaired = repairConcatenatedJson(text);
    try {
      const parsed = JSON.parse(repaired) as unknown;
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      const nd = parseNdjsonObjects(text);
      if (nd.length > 0) {
        return nd;
      }
      return extractTopLevelJsonObjects(text);
    }
  }
}

function repairConcatenatedJson(text: string): string {
  let s = text;
  s = s.replace(/\]\s*\{/g, ",{");
  s = s.replace(/\]\s*\[/g, ",");
  if (!s.startsWith("[")) {
    s = s.replace(/\}\s*\{/g, "},{");
    s = `[${s}]`;
  }
  return s;
}

function parseNdjsonObjects(text: string): unknown[] {
  const objects: unknown[] = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "{") {
      if (depth === 0) {
        start = i;
      }
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const chunk = text.slice(start, i + 1);
        try {
          objects.push(JSON.parse(chunk));
        } catch {
          // skip invalid chunk
        }
        start = -1;
      }
    }
  }

  return objects;
}

/** ดึง object ระดับบนสุดที่ปิดวงเล็บครบ (รองรับไฟล์ JSON เสียหาย) */
function extractTopLevelJsonObjects(text: string): unknown[] {
  const objects: unknown[] = [];
  let i = 0;

  while (i < text.length) {
    if (text[i] !== "{") {
      i += 1;
      continue;
    }

    const start = i;
    let depth = 0;
    let inString = false;
    let escape = false;

    for (; i < text.length; i += 1) {
      const c = text[i];

      if (inString) {
        if (escape) {
          escape = false;
        } else if (c === "\\") {
          escape = true;
        } else if (c === '"') {
          inString = false;
        }
        continue;
      }

      if (c === '"') {
        inString = true;
        continue;
      }
      if (c === "{") {
        depth += 1;
      }
      if (c === "}") {
        depth -= 1;
        if (depth === 0) {
          const chunk = text.slice(start, i + 1);
          try {
            objects.push(JSON.parse(chunk));
          } catch {
            // skip invalid chunk
          }
          i += 1;
          break;
        }
      }
    }

    if (depth !== 0) {
      i = start + 1;
    }
  }

  if (objects.length === 0) {
    throw new Error("Unable to parse exam bank JSON");
  }

  return objects;
}

export function countBankItems(records: unknown[]): number {
  return records.length;
}