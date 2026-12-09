import { listPublishedVideosForAgency } from "@/modules/videos/service";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const rows = await listPublishedVideosForAgency(slug);
    return jsonOk(
      {
        agencySlug: slug,
        videos: rows.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          youtubeVideoId: r.youtubeVideoId,
          embedUrl: r.embedUrl,
          sortOrder: r.sortOrder,
          createdAt: r.createdAt,
          agencyId: r.agencyId,
          agencySlug: r.agencySlug,
          agencyName: r.agencyName,
          agencyTitle: r.agencyTitle,
        })),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 404);
  }
}