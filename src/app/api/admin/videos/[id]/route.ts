import { z } from "zod";

import {
  deleteTutorialVideo,
  setTutorialVideoPublished,
} from "@/modules/videos/service";
import { readAdminTokenFromRequest, verifyAdminToken } from "@/lib/admin-auth";
import { jsonError, jsonOk } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

function assertAdmin(request: Request) {
  const token = readAdminTokenFromRequest(request);
  if (!verifyAdminToken(token)) {
    return jsonError("Unauthorized", 401);
  }
  return null;
}

export async function DELETE(request: Request, context: Ctx) {
  const denied = assertAdmin(request);
  if (denied) {
    return denied;
  }
  const { id } = await context.params;
  await deleteTutorialVideo(id);
  return jsonOk({ ok: true });
}

const patchSchema = z.object({
  isPublished: z.boolean(),
});

export async function PATCH(request: Request, context: Ctx) {
  const denied = assertAdmin(request);
  if (denied) {
    return denied;
  }
  try {
    const { id } = await context.params;
    const body = patchSchema.parse(await request.json());
    const row = await setTutorialVideoPublished(id, body.isPublished);
    if (!row) {
      return jsonError("Not found", 404);
    }
    return jsonOk({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 400);
  }
}