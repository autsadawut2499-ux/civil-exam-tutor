import { mapAiError } from "@/lib/ai-timeout";
import { generateAndStoreAgencyExamSet } from "@/modules/generation/service";
import { generateRequestSchema } from "@/modules/generation/schemas";

/** Vercel / โฮสต์: อนุญาตสร้างชุดยาว (หลายรอบ Gemini) */
export const maxDuration = 300;
export const runtime = "nodejs";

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
        send({
          type: "progress",
          generatedCount: 0,
          targetCount,
          round: 0,
          totalRounds: Math.max(1, Math.ceil(targetCount / 10)),
          phase: "topic",
          message: "รอสักครู่ AI กำลังสร้างข้อสอบ...",
        });

        const result = await generateAndStoreAgencyExamSet(body, {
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
