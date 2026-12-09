import { z } from "zod";

import {
  createTutorialVideo,
  createTutorialVideosBatch,
  listAllVideosAdmin,
} from "@/modules/videos/service";
import { readAdminTokenFromRequest, verifyAdminToken } from "@/lib/admin-auth";
import { jsonError, jsonOk } from "@/lib/http";

const singleSchema = z.object({
  agencySlug: z.string().min(1).max(120),
  title: z.string().min(1).max(255),
  category: z.string().max(120).optional().nullable(),
  youtubeInput: z.string().min(1).max(2000),
});

const batchSchema = z.object({
  agencySlug: z.string().min(1).max(120),
  videos: z
    .array(
      z.object({
        title: z.string().min(1).max(255),
        category: z.string().max(120).optional().nullable(),
        youtubeInput: z.string().min(1).max(2000),
      }),
    )
    .min(1)
    .max(40),
});

function assertAdmin(request: Request) {
  const token = readAdminTokenFromRequest(request);
  if (!verifyAdminToken(token)) {
    return jsonError("Unauthorized", 401);
  }
  return null;
}

export async function GET(request: Request) {
  const denied = assertAdmin(request);
  if (denied) {
    return denied;
  }
  const rows = await listAllVideosAdmin();
  return jsonOk({
    videos: rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      youtubeVideoId: r.youtubeVideoId,
      embedUrl: r.embedUrl,
      sourceInput: r.sourceInput,
      sortOrder: r.sortOrder,
      isPublished: r.isPublished,
      createdAt: r.createdAt.toISOString(),
      agencySlug: r.agencySlug,
      agencyTitle: r.agencyTitle,
    })),
  });
}

export async function POST(request: Request) {
  const denied = assertAdmin(request);
  if (denied) {
    return denied;
  }
  try {
    const raw = await request.json();

    if (Array.isArray((raw as { videos?: unknown }).videos)) {
      const body = batchSchema.parse(raw);
      const result = await createTutorialVideosBatch(body);
      return jsonOk({
        ok: true,
        createdCount: result.created.length,
        errors: result.errors,
        videos: result.created.map((row) => ({
          id: row.id,
          title: row.title,
          category: row.category,
          youtubeVideoId: row.youtubeVideoId,
          embedUrl: row.embedUrl,
          isPublished: row.isPublished,
          sortOrder: row.sortOrder,
        })),
      });
    }

    const body = singleSchema.parse(raw);
    const row = await createTutorialVideo(body);
    return jsonOk({
      video: {
        id: row.id,
        title: row.title,
        category: row.category,
        youtubeVideoId: row.youtubeVideoId,
        embedUrl: row.embedUrl,
        isPublished: row.isPublished,
        sortOrder: row.sortOrder,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 400);
  }
}
