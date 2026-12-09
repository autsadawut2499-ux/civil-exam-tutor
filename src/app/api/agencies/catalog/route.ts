import {
  AGENCY_CATALOG,
  AGENCY_REGULATION_SLOT_DEFINITIONS,
  FOREMAN_CIVIL_POSITION_TITLE,
} from "@/modules/agencies/catalog";
import { jsonOk } from "@/lib/http";

export async function GET() {
  return jsonOk({
    positionTitle: FOREMAN_CIVIL_POSITION_TITLE,
    agencies: AGENCY_CATALOG,
    regulationSlotDefinitions: AGENCY_REGULATION_SLOT_DEFINITIONS,
  });
}