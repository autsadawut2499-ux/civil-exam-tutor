import { z } from "zod";

import { AGENCY_CATALOG } from "@/modules/agencies/catalog";
import { PROFESSIONAL_CIVIL_SUBJECTS } from "@/modules/subjects/catalog";

const professionalSlugs = PROFESSIONAL_CIVIL_SUBJECTS.map((s) => s.slug) as [
  string,
  ...string[],
];

const agencySlugs = AGENCY_CATALOG.map((a) => a.slug) as [string, ...string[]];

export const sourceDocumentSchema = z.object({
  subject: z.object({
    slug: z.enum(professionalSlugs),
    title: z.string().min(1).max(255),
    description: z.string().optional(),
  }),
  sections: z
    .array(
      z.object({
        title: z.string().min(1),
        content: z.string().min(1),
        imageUrl: z.string().optional(),
        svgCode: z.string().optional(),
      }),
    )
    .min(1),
});

export const generatedQuestionSchema = z.object({
  stem: z.string().min(1),
  choices: z
    .array(
      z.object({
        key: z.string().min(1).max(8),
        label: z.string().min(1),
      }),
    )
    .min(2)
    .max(6),
  correctKey: z.string().min(1).max(8),
  /** ชุดใหม่ไม่สร้างคำอธิบาย — เก็บว่างได้ */
  explanation: z.string().optional().default(""),
  imageUrl: z.string().optional().nullable(),
  svgCode: z.string().optional().nullable(),
  topic: z.string().optional().nullable(),
  syllabusItemId: z.number().int().positive().optional().nullable(),
  difficulty: z.string().optional().nullable(),
  legalOrStandardRef: z.string().optional().nullable(),
});

export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;

export const agencyAiExamQuestionSchema = z.object({
  syllabus_item_id: z.coerce.number().int().positive(),
  category: z.string().min(1).optional().default("civil_core"),
  difficulty: z
    .enum(["easy", "medium", "hard"])
    .or(z.string().min(1))
    .optional()
    .default("medium"),
  question_text: z.string().min(1),
  choice_a: z.string().min(1),
  choice_b: z.string().min(1),
  choice_c: z.string().min(1),
  choice_d: z.string().min(1),
  correct_choice: z.union([z.string(), z.number()]).transform(String),
  /** ไม่บังคับ — ถ้า AI ส่งมาก็ตัดทิ้งตอน map */
  explanation: z.string().optional(),
  legal_or_standard_ref: z.string().optional(),
});

export const agencyAiExamBatchSchema = z.object({
  department_code: z.string().optional(),
  questions: z.array(agencyAiExamQuestionSchema).min(1),
});

export const generatedBatchSchema = z.object({
  questions: z.array(generatedQuestionSchema).min(1),
});

export const generateRequestSchema = z
  .object({
    source: sourceDocumentSchema.optional(),
    sampleSlug: z.enum(professionalSlugs).optional(),
    agencySlug: z.enum(agencySlugs).optional(),
    questionCount: z.number().int().min(1).max(200).default(100),
    setTitle: z.string().min(1).max(255).optional(),
    difficulty: z
      .enum(["easy", "medium", "hard", "mixed"])
      .optional()
      .default("mixed"),
    retryTopics: z
      .array(z.union([z.number().int(), z.string()]))
      .optional(),
    syllabusCategories: z
      .array(
        z.enum([
          "agency_info",
          "civil_core",
          "central_law",
          "dept_law",
          "dept_reg",
        ]),
      )
      .optional(),
  })
  .superRefine((data, ctx) => {
    const agencyMode = Boolean(data.agencySlug);
    const legacyMode = Boolean(data.source || data.sampleSlug);
    if (agencyMode === legacyMode) {
      ctx.addIssue({
        code: "custom",
        message:
          "ระบุ agencySlug สำหรับข้อสอบตามกรม หรือ source/sampleSlug สำหรับข้อสอบตามวิชาเดิม (อย่างใดอย่างหนึ่ง)",
        path: ["agencySlug"],
      });
    }
  });