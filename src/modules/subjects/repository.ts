import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { curriculumTracks, subjects } from "@/db/schema";
import type { SourceDocumentInput } from "@/types/exam";

import { FOREMAN_CIVIL_POSITION_TITLE } from "@/modules/agencies/catalog";

import {
  getCatalogSubject,
  isProfessionalSubjectSlug,
  PROFESSIONAL_CIVIL_SUBJECTS,
  PROFESSIONAL_CIVIL_TRACK,
  PROFESSIONAL_CIVIL_TRACK_SLUG,
} from "./catalog";

const AGENCY_EXAM_SUBJECT_PREFIX = "foreman-civil@" as const;

export function agencyExamSubjectSlug(agencySlug: string) {
  return `${AGENCY_EXAM_SUBJECT_PREFIX}${agencySlug}`;
}

export async function ensureProfessionalCivilTrack() {
  const db = getDb();
  const existing = await db
    .select()
    .from(curriculumTracks)
    .where(eq(curriculumTracks.slug, PROFESSIONAL_CIVIL_TRACK_SLUG))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const [created] = await db
    .insert(curriculumTracks)
    .values({
      slug: PROFESSIONAL_CIVIL_TRACK.slug,
      title: PROFESSIONAL_CIVIL_TRACK.title,
      description: PROFESSIONAL_CIVIL_TRACK.description,
      isActive: true,
    })
    .returning();
  return created;
}

export async function seedProfessionalCivilSubjects() {
  const track = await ensureProfessionalCivilTrack();
  const db = getDb();
  const seeded = [];

  for (const item of PROFESSIONAL_CIVIL_SUBJECTS) {
    const existing = await db
      .select()
      .from(subjects)
      .where(eq(subjects.slug, item.slug))
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(subjects)
        .set({
          trackId: track.id,
          title: item.title,
          description: item.description,
          sortOrder: item.sortOrder,
        })
        .where(eq(subjects.id, existing[0].id))
        .returning();
      seeded.push(updated);
      continue;
    }

    const [created] = await db
      .insert(subjects)
      .values({
        trackId: track.id,
        slug: item.slug,
        title: item.title,
        description: item.description,
        sortOrder: item.sortOrder,
      })
      .returning();
    seeded.push(created);
  }

  return { track, subjects: seeded };
}

export async function upsertAgencyForemanExamSubject(agency: {
  slug: string;
  title: string;
}) {
  const track = await ensureProfessionalCivilTrack();
  const slug = agencyExamSubjectSlug(agency.slug);
  const title = `${FOREMAN_CIVIL_POSITION_TITLE} — ${agency.title}`;
  const description = `ข้อสอบตำแหน่งนายช่างโยธาเฉพาะ ${agency.title} (แยกกรม)`;

  const db = getDb();
  const existing = await db
    .select()
    .from(subjects)
    .where(eq(subjects.slug, slug))
    .limit(1);

  if (existing[0]) {
    const [updated] = await db
      .update(subjects)
      .set({ title, description })
      .where(eq(subjects.id, existing[0].id))
      .returning();
    return updated;
  }

  const maxSort = await db
    .select()
    .from(subjects)
    .where(eq(subjects.trackId, track.id));

  const sortOrder =
    maxSort.reduce((m, s) => Math.max(m, s.sortOrder), 0) + 1;

  const [created] = await db
    .insert(subjects)
    .values({
      trackId: track.id,
      slug,
      title,
      description,
      sortOrder,
    })
    .returning();
  return created;
}

export async function upsertSubjectFromSource(doc: SourceDocumentInput) {
  if (!isProfessionalSubjectSlug(doc.subject.slug)) {
    throw new Error(
      `วิชา "${doc.subject.slug}" ยังไม่อยู่ในหมวดวิชาชีพโยธา — ห้ามปนกฎหมาย/ระเบียบ`,
    );
  }

  const catalog = getCatalogSubject(doc.subject.slug);
  if (!catalog) {
    throw new Error("ไม่พบรายวิชาใน catalog");
  }

  await seedProfessionalCivilSubjects();

  const db = getDb();
  const existing = await db
    .select()
    .from(subjects)
    .where(eq(subjects.slug, doc.subject.slug))
    .limit(1);

  if (existing[0]) {
    const [updated] = await db
      .update(subjects)
      .set({
        title: catalog.title,
        description: doc.subject.description ?? catalog.description,
      })
      .where(eq(subjects.id, existing[0].id))
      .returning();
    return updated;
  }

  const track = await ensureProfessionalCivilTrack();
  const [created] = await db
    .insert(subjects)
    .values({
      trackId: track.id,
      slug: catalog.slug,
      title: catalog.title,
      description: doc.subject.description ?? catalog.description,
      sortOrder: catalog.sortOrder,
    })
    .returning();
  return created;
}

export async function getSubjectBySlug(slug: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(subjects)
    .where(eq(subjects.slug, slug))
    .limit(1);
  return rows[0] ?? null;
}

export async function getSubjectById(id: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function listProfessionalSubjectsOrdered() {
  const track = await ensureProfessionalCivilTrack();
  const db = getDb();
  return db
    .select()
    .from(subjects)
    .where(eq(subjects.trackId, track.id))
    .orderBy(asc(subjects.sortOrder));
}

export async function getActiveTrackBySlug(trackSlug: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(curriculumTracks)
    .where(
      and(
        eq(curriculumTracks.slug, trackSlug),
        eq(curriculumTracks.isActive, true),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}