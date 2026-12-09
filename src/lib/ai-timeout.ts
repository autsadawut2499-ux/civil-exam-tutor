import "server-only";

/**
 * เวลาสูงสุดต่อหนึ่งคำขอ Gemini
 * เก็บสั้นลงเพื่อให้วนหลายรอบ + บันทึก DB ได้ก่อน Vercel maxDuration (300s)
 */
export const GEMINI_GENERATE_TIMEOUT_MS = 55_000;
export const GEMINI_ADVISOR_TIMEOUT_MS = 45_000;

/** สำรองท้ายสุดสำหรับ insert คำถาม + question set ลง DB */
export const GENERATION_SAVE_BUFFER_MS = 40_000;

/**
 * สัดส่วนขั้นต่ำที่ยอมรับเพื่อบันทึกชุดสอบ (แทน throw แล้วเสียทั้งชุด)
 * 65/100 ต้องผ่านเกณฑ์นี้
 */
export const GENERATION_MIN_ACCEPT_RATIO = 0.5;

export function mapAiError(error: unknown): Error {
  const raw =
    error instanceof Error ? error.message : String(error ?? "AI request failed");

  if (/GEMINI_API_KEY is not set/i.test(raw)) {
    return new Error(
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ — เพิ่มใน environment แล้วลองใหม่",
    );
  }
  if (/timed out|timeout|TimeoutError|aborted/i.test(raw)) {
    return new Error(
      "การเรียก AI ใช้เวลานานเกินไปหรือถูกตัดการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
    );
  }
  if (/429|resource exhausted|quota/i.test(raw)) {
    return new Error(
      "โควตาหรืออัตราเรียก AI เต็มชั่วคราว กรุณารอสักครู่แล้วลองใหม่",
    );
  }
  return error instanceof Error ? error : new Error(raw);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label = "AI",
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `${label} timed out after ${Math.max(1, Math.round(ms / 1000))}s`,
            ),
          );
        }, ms);
      }),
    ]);
  } catch (error) {
    throw mapAiError(error);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
