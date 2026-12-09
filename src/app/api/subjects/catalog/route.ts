import {
  PROFESSIONAL_CIVIL_SUBJECTS,
  PROFESSIONAL_CIVIL_TRACK,
} from "@/modules/subjects/catalog";
import { jsonOk } from "@/lib/http";

export async function GET() {
  return jsonOk({
    track: PROFESSIONAL_CIVIL_TRACK,
    subjects: PROFESSIONAL_CIVIL_SUBJECTS,
  });
}