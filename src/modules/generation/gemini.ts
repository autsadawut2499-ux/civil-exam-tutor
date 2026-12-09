import "server-only";

import type { SourceDocumentInput } from "@/types/exam";
import {
  GEMINI_GENERATE_TIMEOUT_MS,
  withTimeout,
} from "@/lib/ai-timeout";

import { getGeminiJsonModel } from "./gemini-model";
import {
  isDuplicateStem,
  stemFingerprint,
} from "./question-bank";
import { generatedBatchSchema, type GeneratedQuestion } from "./schemas";

/** Per-round batch size — keeps responses within token limits. */
const BATCH_SIZE = 10;
const MAX_EMPTY_ROUNDS = 3;

function buildPrompt(
  source: SourceDocumentInput,
  options: {
    batchSize: number;
    totalCount: number;
    avoidFingerprints: string[];
    roundTopics: string[];
  },
): string {
  return `คุณเป็นผู้เชี่ยวชาญการออกข้อสอบตำแหน่งนายช่างโยธา
สร้างข้อสอบปรนัยภาษาไทย 4 ตัวเลือก (a, b, c, d) เฉพาะวิชา "${source.subject.title}" (slug: ${source.subject.slug}) เท่านั้น
ห้ามอ้างอิงหรือผสมเนื้อหาวิชาอื่น

เนื้อหาต้นฉบับ (JSON จากเนื้อหาที่อัปโหลด/ฐานข้อมูลวิชา):
${JSON.stringify(source, null, 2)}

เป้าหมายชุดเต็ม: ประมาณ ${options.totalCount} ข้อ (มาตรฐาน ~100 ข้อ) โดยเฉลี่ยครอบคลุมประมาณ 10 เนื้อหา/หัวข้อจากต้นฉบับ ให้สัดส่วนสมดุล
รอบย่อยนี้สร้าง ${options.batchSize} ข้อเท่านั้น ระบบจะวนสร้างรอบถัดไปจนครบ เพื่อป้องกัน Token ไม่พอ

เน้นหัวข้อในรอบนี้: ${options.roundTopics.join(", ") || "กระจายตามเนื้อหาต้นฉบับ"}
หลีกเลี่ยงโจทย์ซ้ำกับคลัง/ประวัติและข้อในชุดนี้: ${options.avoidFingerprints.slice(0, 80).join(" | ") || "ไม่มี"}

กติกา:
- ห้ามซ้ำข้อความโจทย์หรือมุมคำถาม/ตัวเลือกเดียวกันในชุด
- ระบุ correctKey ให้ถูกต้องเท่านั้น — ห้ามสร้างคำอธิบายเฉลย (explanation ว่างหรือไม่ส่ง)
- ตอบเป็น JSON ตามโครงสร้างเท่านั้น ห้ามเกริ่นนำหรือข้อความอื่นนอกโครงสร้าง

รูปแบบ JSON:
{
  "questions": [
    {
      "stem": "คำถาม",
      "choices": [{"key":"a","label":"..."},{"key":"b","label":"..."},{"key":"c","label":"..."},{"key":"d","label":"..."}],
      "correctKey": "a",
      "explanation": "",
      "imageUrl": null,
      "svgCode": null,
      "topic": "หัวข้อย่อย"
    }
  ]
}

ถ้าเนื้อหาต้นฉบับมี imageUrl หรือ svgCode ที่เกี่ยวข้อง ให้ใส่ในข้อนั้นได้
correctKey ต้องตรงกับ choices[].key หนึ่งในนั้น และ choices ต้องมีครบ 4 ตัวเลือก`;
}

export async function generateQuestionsWithGemini(
  source: SourceDocumentInput,
  totalCount: number,
  options?: { existingStemFingerprints?: Set<string> },
): Promise<GeneratedQuestion[]> {
  const model = getGeminiJsonModel();
  const all: GeneratedQuestion[] = [];
  const seen = new Set<string>(options?.existingStemFingerprints ?? []);
  const topics: string[] = [];
  const sectionTitles = source.sections.map((s) => s.title).filter(Boolean);
  const topicPool =
    sectionTitles.length > 0
      ? sectionTitles.slice(0, 10)
      : [source.subject.title];

  // Round through ~10 topics with balanced counts
  const perTopic = Math.max(1, Math.floor(totalCount / topicPool.length));
  let emptyRounds = 0;

  for (let t = 0; t < topicPool.length && all.length < totalCount; t += 1) {
    const topic = topicPool[t]!;
    let got = 0;
    const topicTarget =
      t === topicPool.length - 1
        ? totalCount - all.length
        : Math.min(perTopic, totalCount - all.length);
    emptyRounds = 0;

    while (got < topicTarget && all.length < totalCount && emptyRounds < MAX_EMPTY_ROUNDS) {
      const need = Math.min(BATCH_SIZE, topicTarget - got, totalCount - all.length);
      const prompt = buildPrompt(source, {
        batchSize: need,
        totalCount,
        avoidFingerprints: [...seen].slice(-80),
        roundTopics: [topic],
      });
      const result = await withTimeout(
        model.generateContent(prompt),
        GEMINI_GENERATE_TIMEOUT_MS,
        "Exam generation AI",
      );
      const text = result.response.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        emptyRounds += 1;
        continue;
      }
      const batch = generatedBatchSchema.parse(parsed);
      let added = 0;
      for (const q of batch.questions) {
        const keys = new Set(q.choices.map((c) => c.key));
        if (!keys.has(q.correctKey) || q.choices.length < 4) {
          continue;
        }
        if (isDuplicateStem(q.stem, seen)) {
          continue;
        }
        seen.add(stemFingerprint(q.stem));
        all.push({
          ...q,
          explanation: "",
          topic: q.topic ?? topic,
          choices: q.choices.slice(0, 4),
        });
        topics.push(q.topic ?? topic);
        got += 1;
        added += 1;
        if (all.length >= totalCount || got >= topicTarget) {
          break;
        }
      }
      if (added === 0) {
        emptyRounds += 1;
      } else {
        emptyRounds = 0;
      }
    }
  }

  // Fill remainder if short
  emptyRounds = 0;
  while (all.length < totalCount && emptyRounds < MAX_EMPTY_ROUNDS) {
    const need = Math.min(BATCH_SIZE, totalCount - all.length);
    const prompt = buildPrompt(source, {
      batchSize: need,
      totalCount,
      avoidFingerprints: [...seen].slice(-80),
      roundTopics: topicPool,
    });
    const result = await withTimeout(
      model.generateContent(prompt),
      GEMINI_GENERATE_TIMEOUT_MS,
      "Exam generation AI",
    );
    const text = result.response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      emptyRounds += 1;
      continue;
    }
    const batch = generatedBatchSchema.parse(parsed);
    let added = 0;
    for (const q of batch.questions) {
      const keys = new Set(q.choices.map((c) => c.key));
      if (!keys.has(q.correctKey) || q.choices.length < 4) {
        continue;
      }
      if (isDuplicateStem(q.stem, seen)) {
        continue;
      }
      seen.add(stemFingerprint(q.stem));
      all.push({ ...q, explanation: "", choices: q.choices.slice(0, 4) });
      added += 1;
      if (all.length >= totalCount) {
        break;
      }
    }
    if (added === 0) {
      emptyRounds += 1;
    } else {
      emptyRounds = 0;
    }
  }

  if (all.length === 0) {
    throw new Error("Gemini returned no valid questions");
  }

  return all.slice(0, totalCount);
}
