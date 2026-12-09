export type ChoiceKey = "a" | "b" | "c" | "d";

export type ExamChoice = {
  key: ChoiceKey | string;
  label: string;
};

export type ExamMedia = {
  imageUrl?: string;
  svgCode?: string;
};

/** ข้อสอบเต็ม (ใช้หลังส่งหรือฝั่ง server เท่านั้น) */
export type ExamQuestion = {
  id: string;
  subjectId: string;
  stem: string;
  choices: ExamChoice[];
  correctKey: string;
  explanation: string;
  media?: ExamMedia;
  topic?: string | null;
};

/** โหลดตอนทำข้อสอบ — ไม่มีเฉลย */
export type ExamQuestionPublic = {
  id: string;
  ordinal: number;
  stem: string;
  choices: ExamChoice[];
  media?: ExamMedia;
  topic?: string | null;
};

export type ExamSessionPayload = {
  attemptId: string;
  subject: { id: string; slug: string; title: string };
  setId: string;
  title: string;
  totalQuestions: number;
  status: "in_progress" | "submitted";
  questions: ExamQuestionPublic[];
  savedAnswers: Record<string, string | null | undefined>;
  /** เวลารวมต่อข้อ (วินาที) ที่เซฟไว้ใน DB — สำหรับ resume */
  savedTimes?: Record<string, number | null | undefined>;
};

export type ExamAnswerResult = {
  questionId: string;
  ordinal: number;
  selectedKey: string | null;
  correctKey: string;
  isCorrect: boolean;
  stem: string;
  choices: ExamChoice[];
  explanation: string;
  topicTitle?: string | null;
  legalOrStandardRef?: string | null;
  syllabusItemId?: number | null;
  category?: string | null;
  timeSpentSec?: number | null;
  media?: ExamMedia;
};

export type ExamResultPayload = {
  attemptId: string;
  subject: { id: string; slug: string; title: string };
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  submittedAt: string;
  answers: ExamAnswerResult[];
};

export type { ProfessionalSubjectSlug } from "@/modules/subjects/catalog";

export type SubjectSummary = {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  sortOrder: number;
  questionCount: number;
  setCount: number;
  track: {
    slug: string;
    title: string;
  };
};

/** JSON เนื้อหาต้นฉบับต่อ 1 วิชา */
export type SourceDocumentInput = {
  subject: {
    slug: string;
    title: string;
    description?: string;
  };
  sections: Array<{
    title: string;
    content: string;
    imageUrl?: string;
    svgCode?: string;
  }>;
};