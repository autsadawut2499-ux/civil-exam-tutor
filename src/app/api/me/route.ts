import {
  buildLearnerBootstrap,
  updateLearnerPreferences,
} from "@/modules/learner/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";
import type { LearnerPreferences } from "@/types/learner";

export async function GET(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session", 401);
    }
    const url = new URL(request.url);
    const userKey = url.searchParams.get("user_key") ?? sessionId.slice(0, 12);
    const data = await buildLearnerBootstrap(sessionId, userKey);
    return jsonOk(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session", 401);
    }
    const body = (await request.json()) as {
      userKey?: string;
      preferences?: LearnerPreferences;
    };
    const userKey = body.userKey?.slice(0, 64) ?? sessionId.slice(0, 12);
    const data = await buildLearnerBootstrap(
      sessionId,
      userKey,
      body.preferences,
    );
    return jsonOk(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session", 401);
    }
    const patch = (await request.json()) as LearnerPreferences;
    const updated = await updateLearnerPreferences(sessionId, patch);
    if (!updated) {
      return jsonError("Profile not found — call POST /api/me first", 404);
    }
    return jsonOk({ preferences: updated.preferences });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}