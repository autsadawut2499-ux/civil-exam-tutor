/** โปรไฟล์แสดงผลที่เก็บใน learner_profiles.preferences */
export type LearnerDisplayProfilePrefs = {
  profileName?: string;
  profilePhone?: string;
  profilePhotoDataUrl?: string;
  profileHouseNo?: string;
  profileVillage?: string;
  profileSubdistrict?: string;
  profileDistrict?: string;
  profileProvince?: string;
};

export type LearnerPreferences = LearnerDisplayProfilePrefs & {
  departmentCode?: string;
  generateMode?: "agency" | "subject";
  subjectSlug?: string;
  difficulty?: string;
  syllabusCategories?: string[];
  /** ชุดข้อสอบที่ทำค้างอยู่ */
  inProgressAttemptId?: string;
  inProgressSetTitle?: string;
  lastSubmittedAttemptId?: string;
  lastScorePercent?: number;
  needsRetryAgency?: string;
};

export type LearnerBootstrapResponse = {
  userKey: string;
  anonymousSessionId: string;
  preferences: LearnerPreferences;
  wrongOpenCount: number;
  inProgressAttempt: {
    attemptId: string;
    setTitle: string;
    subjectTitle: string;
  } | null;
};

export type LearnerHistoryRow = {
  attemptId: string;
  setTitle: string;
  subjectTitle: string;
  agencyTitle: string | null;
  totalQuestions: number;
  correctCount: number | null;
  /** จำนวนข้อที่มีคำตอบค้างไว้ (ใช้กับสถานะ in_progress) */
  answeredCount: number;
  status: string;
  submittedAt: string | null;
  createdAt: string;
};