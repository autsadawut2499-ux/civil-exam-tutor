import {
  GENERATION_SAVE_BUFFER_MS,
  mapAiError,
} from "@/lib/ai-timeout";
import { generateAndStoreAgencyExamSet } from "@/modules/generation/service";
import { generateRequestSchema } from "@/modules/generation/schemas";

/** Vercel Fluid default ceiling (Hobby/Pro): 300s — ต้องจบ+บันทึกก่อนถึง */
export const maxDuration = 300;

function sseData(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
    generateRequestSchema.parse(body);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid generate request";
    return Response.json({ error: message }, { status: 400 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(sseData(payload)));
      };

      try {
        const targetCount =
          typeof (body as { questionCount?: number }).questionCount === "number"
            ? (body as { questionCount: number }).questionCount
            : 100;
        // หยุดสร้างก่อนหมด maxDuration เพื่อเหลือเวลา insert DB + ส่ง done
        const deadlineAt =
          Date.now() + maxDuration * 1000 - GENERATION_SAVE_BUFFER_MS;

        send({
          type: "progress",
          generatedCount: 0,
          targetCount,
          round: 0,
          totalRounds: Math.max(1, Math.ceil(targetTotalRounds(targetCount))),
          phase: "topic",
          message: "รอสักครู่ AI กำลังสร้างข้อสอบ...",
        });

        const result = await generateAndStoreAgencyExamSet(body, {
          deadlineAt,
          onProgress: async (event) => {
            send({ type: "progress", ...event });
          },
        });

        send({ type: "done", ...result });
      } catch (error) {
        const mapped = mapAiError(error);
        send({
          type: "error",
          error: mapped.message,
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

function targetTotalRounds(targetCount: number): number {
  return Math.ceil(targetCount / 15);
}
