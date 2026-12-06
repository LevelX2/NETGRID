import type { LegalAction } from "@netgrid/shared";

/** Preserve the existing owner decision after each actual marker placement. */
export function deferredNormalAdvanceActions(
  actions: LegalAction[],
): LegalAction[] {
  const variants = actions.filter(
    (action) =>
      action.type === "advance_card" &&
      action.payload?.normalAdvanceSelectedSourceIds !== undefined,
  );
  if (!variants.length) return actions;
  const deferred = actions.filter((action) => !variants.includes(action));
  if (
    variants.some(
      (variant) =>
        !deferred.some(
          (action) =>
            action.type === "advance_card" && action.source === variant.source,
        ),
    )
  )
    throw Error("normal_advance_deferred_offer_missing");
  return deferred;
}
