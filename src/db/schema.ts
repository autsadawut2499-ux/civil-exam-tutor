import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const sourceDocStatus = pgEnum("source_doc_status", [
  "pending",
  "processing",
  "ready",
  "failed",
]);

export const questionSetStatus = pgEnum("question_set_status", [
  "draft",
  "ready",
]);

export const examAttemptStatus = pgEnum("exam_attempt_status", [
  "in_progress",
  "submitted",
]);

export const wrongItemStatus = pgEnum("wrong_item_status", [
  "open",
  "mastered",
]);

export const agencyContentStatus = pgEnum("agency_content_status", [
  "vacant",
  "draft",
  "ready",
]);

export const agencyRegulationSlotStatus = pgEnum(
  "agency_regulation_slot_status",
  ["vacant", "draft", "ready"],
);

/** คลังเนื้อหาคู่มือข้อสอบ — แยกวิชา/กลุ่ม/กรม ไม่ปนกัน */
export const contentBankGroup = pgEnum("content_bank_group", [
  "professional_trade",
  "law_regulations",
  "agency_specific",
]);

/** แนวทางการออกข้อสอบต่อกรม (สำหรับให้ AI ใช้ — แยกกรม ไม่ปน) */
export const agencyExamGuidelineStatus = pgEnum("agency_exam_guideline_status", [
  "draft",
  "published",
  "archived",
]);

/** หมวดหัวข้อ Syllabus สำหรับออกข้อสอบนายช่างโยธาต่อกรม */
export const examSyllabusCategory = pgEnum("exam_syllabus_category", [
  "agency_info",
  "civil_core",
  "central_law",
  "dept_law",
  "dept_reg",
]);

export const examSyllabusItemKind = pgEnum("exam_syllabus_item_kind", [
  "topic",
  "subtopic",
  "mission",
  "legal_ref",
]);

/**
 * หมวดหลักของระบบ (ตอนนี้เปิดเฉพาะวิชาชีพโยธา)
 * อนาคต: law, government-regulations — แยก track ไม่ปนกับ professional
 */
export const curriculumTracks = pgTable(
  "curriculum_tracks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("curriculum_tracks_slug_unique").on(t.slug)],
);

/** รายวิชา — ทุกข้อสอบและชุดสอบผูกกับวิชาเดียวใน track เดียว */
export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trackId: uuid("track_id")
      .notNull()
      .references(() => curriculumTracks.id, { onDelete: "restrict" }),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("subjects_slug_unique").on(t.slug),
    uniqueIndex("subjects_track_sort_unique").on(t.trackId, t.sortOrder),
  ],
);

/**
 * หน่วยงานระดับกรม — แยกข้อมูลต่อกรมเมื่อมีการป้อนทีหลัง
 * คลังข้อสอบวิชาชีพ (agency_id = null) ใช้ร่วมได้ ข้อเฉพาะกรมผูก agency_id
 */
export const agencies = pgTable(
  "agencies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    groupLabel: varchar("group_label", { length: 120 }),
    sortOrder: integer("sort_order").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("agencies_slug_unique").on(t.slug)],
);

/** ตำแหน่งสอบต่อกรม (ตอนนี้เตรียม นายช่างโยธา) */
export const agencyExamPositions = pgTable(
  "agency_exam_positions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    positionSlug: varchar("position_slug", { length: 80 }).notNull(),
    positionTitle: varchar("position_title", { length: 255 }).notNull(),
    contentStatus: agencyContentStatus("content_status")
      .default("vacant")
      .notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("agency_exam_positions_agency_position").on(
      t.agencyId,
      t.positionSlug,
    ),
  ],
);

/** ช่องว่างกฎหมาย/ระเบียบต่อกรม — payload เติมทีหลัง */
export const agencyRegulationSlots = pgTable(
  "agency_regulation_slots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    slotKey: varchar("slot_key", { length: 80 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    payload: jsonb("payload"),
    sourceDocumentId: uuid("source_document_id"),
    status: agencyRegulationSlotStatus("status").default("vacant").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("agency_regulation_slots_agency_key").on(
      t.agencyId,
      t.slotKey,
    ),
  ],
);

/**
 * รุ่น (revision) แนวทางออกข้อสอบ — ผูกกรมเดียว
 * เพิ่ม revision ใหม่เมื่ออัปเดตแนวทางของกรมนั้น
 */
export const agencyExamGuidelineRevisions = pgTable(
  "agency_exam_guideline_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    revisionNo: integer("revision_no").notNull(),
    status: agencyExamGuidelineStatus("status").default("draft").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    /** ข้อความแนวทางที่คุณวางให้ (อ่านง่าย / ให้ AI) */
    guidelinesMarkdown: text("guidelines_markdown"),
    /** โครงสร้างสำหรับ AI (รูปแบบข้อ, หัวข้อ, ข้อห้าม, น้ำหนักหัวข้อ ฯลฯ) */
    guidelinesPayload: jsonb("guidelines_payload").$type<Record<string, unknown>>(),
    /** บล็อก prompt ระบบเฉพาะกรม (เติมทีหลังเมื่อพร้อม generate) */
    aiSystemPrompt: text("ai_system_prompt"),
    sourceNotes: text("source_notes"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("agency_exam_guideline_revisions_agency_rev").on(
      t.agencyId,
      t.revisionNo,
    ),
  ],
);

/** หัวข้อย่อยในแต่ละ revision — รองรับค่อยๆ เพิ่มทีละส่วน */
/**
 * รายการหัวข้อ/กฎหมาย/ระเบียบต่อกรม (ผูก revision แนวทางที่เผยแพร่)
 * ใช้เป็น Syllabus / Context ให้ AI — แยกกรม ไม่ปน
 */
export const examSyllabusItems = pgTable(
  "exam_syllabus_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => agencyExamGuidelineRevisions.id, {
        onDelete: "cascade",
      }),
    itemKey: varchar("item_key", { length: 120 }).notNull(),
    parentItemKey: varchar("parent_item_key", { length: 120 }),
    kind: examSyllabusItemKind("kind").default("topic").notNull(),
    category: examSyllabusCategory("category").notNull(),
    /** ลำดับหัวข้อหลักสำหรับอ้างอิงใน AI (เช่น 1–14) */
    syllabusItemId: integer("syllabus_item_id").notNull(),
    displayOrder: integer("display_order").notNull(),
    title: text("title").notNull(),
    detailMarkdown: text("detail_markdown"),
    legalReference: text("legal_reference"),
    subtopics: jsonb("subtopics").$type<string[]>(),
    weight: integer("weight").default(10).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("exam_syllabus_items_rev_key").on(t.revisionId, t.itemKey),
    uniqueIndex("exam_syllabus_items_agency_rev_key").on(
      t.agencyId,
      t.revisionId,
      t.itemKey,
    ),
  ],
);

export const agencyExamGuidelineSections = pgTable(
  "agency_exam_guideline_sections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => agencyExamGuidelineRevisions.id, {
        onDelete: "cascade",
      }),
    sectionKey: varchar("section_key", { length: 80 }).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    bodyMarkdown: text("body_markdown").notNull(),
    bodyPayload: jsonb("body_payload").$type<Record<string, unknown>>(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("agency_exam_guideline_sections_rev_key").on(
      t.revisionId,
      t.sectionKey,
    ),
  ],
);

export const examGuideBanks = pgTable(
  "exam_guide_banks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    bankGroup: contentBankGroup("bank_group").notNull(),
    agencyId: uuid("agency_id").references(() => agencies.id, {
      onDelete: "set null",
    }),
    sourceFileName: varchar("source_file_name", { length: 255 }).notNull(),
    sourcePath: text("source_path"),
    itemCount: integer("item_count").default(0).notNull(),
    payload: jsonb("payload").notNull(),
    importedAt: timestamp("imported_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("exam_guide_banks_slug_unique").on(t.slug)],
);

export const sourceDocuments = pgTable("source_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  agencyId: uuid("agency_id").references(() => agencies.id, {
    onDelete: "set null",
  }),
  title: varchar("title", { length: 255 }).notNull(),
  payload: jsonb("payload").notNull(),
  status: sourceDocStatus("status").default("pending").notNull(),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    agencyId: uuid("agency_id").references(() => agencies.id, {
      onDelete: "set null",
    }),
    examSyllabusItemId: uuid("exam_syllabus_item_id").references(
      () => examSyllabusItems.id,
      { onDelete: "set null" },
    ),
    sourceDocumentId: uuid("source_document_id").references(
      () => sourceDocuments.id,
      { onDelete: "set null" },
    ),
    stem: text("stem").notNull(),
    choices: jsonb("choices").notNull().$type<
      Array<{ key: string; label: string }>
    >(),
    correctKey: varchar("correct_key", { length: 8 }).notNull(),
    explanation: text("explanation").notNull(),
    imageUrl: text("image_url"),
    svgCode: text("svg_code"),
    topic: varchar("topic", { length: 255 }),
    tags: jsonb("tags").$type<string[]>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("questions_id_subject").on(t.id, t.subjectId)],
);

export const questionSets = pgTable("question_sets", {
  id: uuid("id").defaultRandom().primaryKey(),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  agencyId: uuid("agency_id").references(() => agencies.id, {
    onDelete: "set null",
  }),
  title: varchar("title", { length: 255 }).notNull(),
  targetCount: integer("target_count").notNull(),
  status: questionSetStatus("status").default("ready").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const questionSetItems = pgTable(
  "question_set_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    setId: uuid("set_id")
      .notNull()
      .references(() => questionSets.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
  },
  (t) => [
    uniqueIndex("question_set_items_set_ordinal").on(t.setId, t.ordinal),
    uniqueIndex("question_set_items_set_question").on(t.setId, t.questionId),
  ],
);

export const examAttempts = pgTable("exam_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  agencyId: uuid("agency_id").references(() => agencies.id, {
    onDelete: "set null",
  }),
  setId: uuid("set_id")
    .notNull()
    .references(() => questionSets.id, { onDelete: "cascade" }),
  anonymousSessionId: varchar("anonymous_session_id", { length: 64 }).notNull(),
  status: examAttemptStatus("status").default("in_progress").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  correctCount: integer("correct_count"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const attemptAnswers = pgTable(
  "attempt_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => examAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    selectedKey: varchar("selected_key", { length: 8 }),
    isCorrect: boolean("is_correct"),
    timeSpentSec: integer("time_spent_sec"),
    syllabusItemId: integer("syllabus_item_id"),
    category: examSyllabusCategory("category"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("attempt_answers_attempt_question").on(
      t.attemptId,
      t.questionId,
    ),
  ],
);

export const wrongQuestionItems = pgTable("wrong_question_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  attemptId: uuid("attempt_id")
    .notNull()
    .references(() => examAttempts.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  agencyId: uuid("agency_id").references(() => agencies.id, {
    onDelete: "set null",
  }),
  questionId: uuid("question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  anonymousSessionId: varchar("anonymous_session_id", { length: 64 }).notNull(),
  status: wrongItemStatus("status").default("open").notNull(),
  needsRetry: boolean("needs_retry").default(true).notNull(),
  correctStreak: integer("correct_streak").default(0).notNull(),
  syllabusItemId: integer("syllabus_item_id"),
  category: examSyllabusCategory("category"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/** บันทึกทุกครั้งที่ตรวจคำตอบเมื่อส่งชุด (หนึ่งแถวต่อข้อต่อ attempt) */
export const userQuestionAttempts = pgTable(
  "user_question_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    anonymousSessionId: varchar("anonymous_session_id", { length: 64 }).notNull(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => examAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    agencyId: uuid("agency_id").references(() => agencies.id, {
      onDelete: "set null",
    }),
    departmentCode: varchar("department_code", { length: 120 }),
    syllabusItemId: integer("syllabus_item_id"),
    category: examSyllabusCategory("category"),
    selectedKey: varchar("selected_key", { length: 8 }),
    isCorrect: boolean("is_correct").notNull(),
    timeSpentSec: integer("time_spent_sec"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("user_question_attempts_attempt_question").on(
      t.attemptId,
      t.questionId,
    ),
  ],
);

/** สะสมต่อผู้ใช้+ข้อ — ใช้ปลด needs_retry */
export const userQuestionMastery = pgTable(
  "user_question_mastery",
  {
    anonymousSessionId: varchar("anonymous_session_id", { length: 64 }).notNull(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    agencyId: uuid("agency_id").references(() => agencies.id, {
      onDelete: "set null",
    }),
    departmentCode: varchar("department_code", { length: 120 }),
    syllabusItemId: integer("syllabus_item_id"),
    category: examSyllabusCategory("category"),
    attemptCount: integer("attempt_count").default(0).notNull(),
    correctCount: integer("correct_count").default(0).notNull(),
    consecutiveCorrect: integer("consecutive_correct").default(0).notNull(),
    needsRetry: boolean("needs_retry").default(true).notNull(),
    totalTimeSpentSec: integer("total_time_spent_sec").default(0).notNull(),
    lastIsCorrect: boolean("last_is_correct"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("user_question_mastery_session_question").on(
      t.anonymousSessionId,
      t.questionId,
    ),
  ],
);

/** โปรไฟล์ผู้เรียนแบบไม่ล็อกอิน — ผูก anonymous session / user_key */
export const learnerProfiles = pgTable("learner_profiles", {
  anonymousSessionId: varchar("anonymous_session_id", { length: 64 })
    .primaryKey(),
  userKey: varchar("user_key", { length: 64 }).notNull(),
  preferences: jsonb("preferences")
    .$type<Record<string, unknown>>()
    .default({})
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (t) => [uniqueIndex("learner_profiles_user_key").on(t.userKey)]);

/** คลิปวิดีโอติว (YouTube) — จัดการจากแอดมิน */
export const tutorialVideos = pgTable(
  "tutorial_videos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    category: varchar("category", { length: 120 }),
    youtubeVideoId: varchar("youtube_video_id", { length: 32 }).notNull(),
    embedUrl: varchar("embed_url", { length: 512 }).notNull(),
    sourceInput: text("source_input"),
    sortOrder: integer("sort_order").default(0).notNull(),
    isPublished: boolean("is_published").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("tutorial_videos_agency_youtube").on(
      t.agencyId,
      t.youtubeVideoId,
    ),
  ],
);

/** --- บัญชีผู้ใช้ผู้เรียน (สร้างโปรไฟล์ + ลงชื่อเข้าใช้ด้วยเบอร์โทร + PIN 6 หลัก) --- */
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    phone: varchar("phone", { length: 10 }),
    pinHash: varchar("pin_hash", { length: 255 }),
    displayName: varchar("display_name", { length: 120 }),
    sessionId: varchar("session_id", { length: 64 }),
    failedPinAttempts: integer("failed_pin_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    email: varchar("email", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("users_phone_unique").on(t.phone),
    uniqueIndex("users_session_id_unique").on(t.sessionId),
  ],
);

export const packages = pgTable("packages", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const entitlements = pgTable("entitlements", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  packageId: uuid("package_id")
    .notNull()
    .references(() => packages.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").references(() => subjects.id, {
    onDelete: "set null",
  }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});

/** โปรไฟล์ผู้ใช้งานแบบไม่บังคับล็อกอิน (แยกชื่อตารางไม่ชน public.users ของโปรเจกต์อื่น) */
export const civilUserProfiles = pgTable(
  "civil_user_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 10 }).notNull(),
    pinHash: varchar("pin_hash", { length: 255 }).notNull(),
    role: varchar("role", { length: 32 }).notNull().default("user"),
    address: text("address"),
    photoDataUrl: text("photo_data_url"),
    sessionId: varchar("session_id", { length: 64 }).notNull(),
    failedPinAttempts: integer("failed_pin_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("civil_user_profiles_phone_unique").on(t.phone),
    uniqueIndex("civil_user_profiles_session_id_unique").on(t.sessionId),
  ],
);

/** ติดตามสถานะการสมัครสอบ (17 ฟิลด์ — ผูก profile_id เพื่อแยกข้อมูลแต่ละโปรไฟล์ไม่ปนกับโหมดแขก) */
export const examApplications = pgTable("exam_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  profileId: uuid("profile_id"),
  agencyName: varchar("agency_name", { length: 255 }).notNull(),
  position: varchar("position", { length: 255 }).notNull(),
  documentUrl: text("document_url"),
  announcementUrl: text("announcement_url"),
  salary: varchar("salary", { length: 120 }),
  openings: varchar("openings", { length: 120 }),
  openDate: varchar("open_date", { length: 20 }),
  closeDate: varchar("close_date", { length: 20 }),
  applicationStatus: varchar("application_status", { length: 32 })
    .default("not_applied")
    .notNull(),
  announcementListDate: varchar("announcement_list_date", { length: 64 }),
  eligibleListUrl: text("eligible_list_url"),
  writtenExamDate: varchar("written_exam_date", { length: 64 }),
  interviewDate: varchar("interview_date", { length: 64 }),
  examLocation: text("exam_location"),
  examStatus: varchar("exam_status", { length: 32 })
    .default("pending")
    .notNull(),
  examMapUrl: text("exam_map_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/** กระดานข่าวสารและประกาศล่าสุด (ตั้งชื่อแยก `civil_news_posts` ไม่ชนตารางอื่นใน Neon) */
export const civilNewsPosts = pgTable("civil_news_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  summary: text("summary"),
  category: varchar("category", { length: 32 }).notNull().default("announcement"),
  isPinned: boolean("is_pinned").notNull().default(false),
  agencySlug: varchar("agency_slug", { length: 64 }),
  agencyName: varchar("agency_name", { length: 255 }),
  position: varchar("position", { length: 255 }),
  openings: varchar("openings", { length: 120 }),
  salary: varchar("salary", { length: 120 }),
  publishedDate: varchar("published_date", { length: 20 }),
  openDate: varchar("open_date", { length: 20 }),
  closeDate: varchar("close_date", { length: 20 }),
  examDate: varchar("exam_date", { length: 20 }),
  examTopics: text("exam_topics"),
  statusTag: varchar("status_tag", { length: 32 }).notNull().default("open"),
  linkLabel: varchar("link_label", { length: 120 }),
  driveUrl: text("drive_url"),
  createdByProfileId: uuid("created_by_profile_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/**
 * การ์ดหน่วยงานที่แอดมินสร้างเอง — แยกตารางชัดเจนไม่ชนตาราง `agencies` เดิม
 */
export const civilCustomAgencies = pgTable(
  "civil_custom_agencies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 96 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    imageDataUrl: text("image_data_url"),
    examTopics: text("exam_topics").notNull(),
    accent: varchar("accent", { length: 24 }).default("#1d4ed8").notNull(),
    isPublished: boolean("is_published").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("civil_custom_agencies_slug_unique").on(table.slug)],
);