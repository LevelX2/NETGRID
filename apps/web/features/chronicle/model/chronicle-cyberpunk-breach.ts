import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { numberValue } from "./payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

/** Source and protocol receipts describe only public grants and completed trashes. */
export function cyberpunkBreachChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const payload = event.publicPayload;
  if (
    payload.cyberpunkBreachSource === undefined &&
    payload.cyberpunkBreachTrashSource === undefined
  )
    return;
  const source = publicCardTitle(
    cardDefinitionIdValue(
      payload.cyberpunkBreachTrashSource ?? payload.cyberpunkBreachSource,
    ),
    context.cardPresentationsById,
  );
  const remaining = numberValue(payload.cyberpunkBreachFreeTrashes);
  if (
    !source ||
    remaining === undefined ||
    !Number.isSafeInteger(remaining) ||
    remaining < 0
  )
    throw Error("chronicle_cyberpunk_breach_binding_missing");
  if (payload.cyberpunkBreachTrashSource !== undefined) {
    const target = publicCardTitle(
      cardDefinitionIdValue(payload.cyberpunkBreachTrashedDefinitionId),
      context.cardPresentationsById,
    );
    if (!target) throw Error("chronicle_cyberpunk_trash_target_missing");
    return context.translate("details.cyberpunkBreachTrash", {
      source,
      target,
      remaining,
    });
  }
  const extra = numberValue(payload.cyberpunkBreachAccessBonus);
  if (extra === undefined || !Number.isSafeInteger(extra) || extra < 0)
    throw Error("chronicle_cyberpunk_breach_access_missing");
  return context.translate("details.cyberpunkBreachStarted", {
    source,
    extra,
    remaining,
  });
}
