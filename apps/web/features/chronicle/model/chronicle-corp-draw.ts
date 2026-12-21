import { isCardDefinitionId } from "@netgrid/shared";

/** Shared by the result formatter and event visibility; never infer meaning from text. */
export function corpDrawPublicProgress(payload: Record<string, unknown>) {
  if (payload.corpDrawResultStatus === undefined) return;
  const sourceDefinitionId = payload.corpDrawResultSourceDefinitionId,
    drawnCount = payload.corpDrawResultCount;
  if (
    payload.corpDrawResultStatus !== "awaiting_choice" ||
    !isCardDefinitionId(sourceDefinitionId) ||
    typeof drawnCount !== "number" ||
    !Number.isSafeInteger(drawnCount) ||
    drawnCount < 0
  )
    throw Error("chronicle_corp_draw_progress_unbound");
  return { sourceDefinitionId, drawnCount };
}
