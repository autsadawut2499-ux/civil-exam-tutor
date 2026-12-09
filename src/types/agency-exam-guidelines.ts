/** โครงสร้างแนะนำใน `guidelines_payload` — ยืดหยุ่นได้ */
export type AgencyExamGuidelinePayload = {
  positionTitle?: string;
  examPurpose?: string;
  questionCountHint?: number;
  questionFormats?: string[];
  difficultyRules?: string[];
  topicPriorities?: string[];
  contentSources?: string[];
  prohibitedBehaviors?: string[];
  language?: "th";
  custom?: Record<string, unknown>;
};

export type AgencyExamGuidelineSectionInput = {
  sectionKey: string;
  sortOrder?: number;
  title: string;
  bodyMarkdown: string;
  bodyPayload?: Record<string, unknown>;
};

export type UpsertAgencyExamGuidelineInput = {
  agencySlug: string;
  title: string;
  guidelinesMarkdown?: string;
  guidelinesPayload?: AgencyExamGuidelinePayload;
  aiSystemPrompt?: string;
  sourceNotes?: string;
  sections?: AgencyExamGuidelineSectionInput[];
  /** true = เผยแพร่ revision นี้ (archive published เก่าของกรมเดียวกัน) */
  publish?: boolean;
};