import { z } from "zod";

const sectionSchema = z.object({
  sectionKey: z.string().min(1).max(80),
  sortOrder: z.number().int().optional(),
  title: z.string().min(1).max(255),
  bodyMarkdown: z.string().min(1),
  bodyPayload: z.record(z.string(), z.unknown()).optional(),
});

export const upsertAgencyGuidelineSchema = z.object({
  title: z.string().min(1).max(255),
  guidelinesMarkdown: z.string().optional(),
  guidelinesPayload: z.record(z.string(), z.unknown()).optional(),
  aiSystemPrompt: z.string().optional(),
  sourceNotes: z.string().optional(),
  sections: z.array(sectionSchema).optional(),
  publish: z.boolean().optional(),
});