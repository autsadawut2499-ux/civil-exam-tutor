import {
  getCustomAgencyBySlug,
  parseCustomAgencyTopics,
} from "@/modules/custom-agencies/service";
import { getAgencySyllabusFromDb } from "@/modules/exam-syllabus/service";
import { OAG_SYLLABUS_ITEMS } from "@/modules/generation/oag-curriculum";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const categories = url.searchParams.getAll("category");
    const idsParam = url.searchParams.get("syllabus_item_ids");
    const syllabusItemIds = idsParam
      ? idsParam
          .split(",")
          .map((s) => Number.parseInt(s.trim(), 10))
          .filter((n) => Number.isFinite(n))
      : undefined;

    const customAgency = await getCustomAgencyBySlug(slug).catch(() => null);
    if (customAgency) {
      const allItems = parseCustomAgencyTopics(customAgency.examTopics);
      const filteredItems =
        syllabusItemIds && syllabusItemIds.length > 0
          ? allItems.filter((it) =>
              syllabusItemIds.includes(it.syllabus_item_id),
            )
          : allItems;
      return jsonOk({
        agency: {
          id: customAgency.id,
          slug: customAgency.slug,
          title: customAgency.title,
        },
        revision: {
          id: customAgency.id,
          revisionNo: 1,
          title: `แนวข้อสอบ ${customAgency.title}`,
        },
        items: filteredItems,
        rawCount: allItems.length,
      });
    }

    const data = await getAgencySyllabusFromDb(slug, {
      categories: categories.length > 0 ? categories : undefined,
      syllabusItemIds,
    });

    if (!data.revision) {
      return jsonError(
        `กรม ${slug} ยังไม่มีแนวทาง published หรือยังไม่ได้ซิงก์ syllabus`,
        404,
      );
    }

    if (slug === "oag") {
      return jsonOk({
        ...data,
        items: OAG_SYLLABUS_ITEMS,
        rawCount: OAG_SYLLABUS_ITEMS.length,
      });
    }

    return jsonOk(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load syllabus";
    return jsonError(message, 404);
  }
}