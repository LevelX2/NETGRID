import type { RunPaymentAction } from "../payment/run-credit-receipt";

/** No card ids from Grip, HQ or R&D are sealed into a public event before a trash. */
export function storedAccessTrashPublicContext(action: RunPaymentAction) {
  const p = action.payload;
  const stage = p?.storedAccessTrashStage;
  if (
    !p ||
    typeof p.storedAccessTrashSourceDefinitionId !== "number" ||
    (stage !== "banked" &&
      stage !== "run_started" &&
      stage !== "redraw" &&
      stage !== "trashed")
  )
    return {};
  const context: Record<string, string | number> = {
    storedAccessTrashStage: stage,
    storedAccessTrashSourceDefinitionId: p.storedAccessTrashSourceDefinitionId,
  };
  if (stage === "banked") {
    if (typeof p.storedAccessTrashHandSizeBefore === "number")
      context.storedAccessTrashHandSizeBefore =
        p.storedAccessTrashHandSizeBefore;
    if (typeof p.storedAccessTrashHandSizeAfter === "number")
      context.storedAccessTrashHandSizeAfter = p.storedAccessTrashHandSizeAfter;
  } else if (stage === "redraw") {
    if (typeof p.storedAccessTrashShuffled === "number")
      context.storedAccessTrashShuffled = p.storedAccessTrashShuffled;
    if (typeof p.storedAccessTrashDrawRequested === "number")
      context.storedAccessTrashDrawRequested = p.storedAccessTrashDrawRequested;
    if (typeof p.storedAccessTrashDrawnNow === "number")
      context.storedAccessTrashDrawnNow = p.storedAccessTrashDrawnNow;
  } else if (stage === "run_started") {
    const server = action.cardRunStart?.declaredServerId;
    if (server === "hq" || server === "rd")
      context.storedAccessTrashServerId = server;
  } else if (stage === "trashed") {
    if (typeof p.storedAccessTrashTargetDefinitionId === "number")
      context.storedAccessTrashTargetDefinitionId =
        p.storedAccessTrashTargetDefinitionId;
    if (
      p.storedAccessTrashServerId === "hq" ||
      p.storedAccessTrashServerId === "rd"
    )
      context.storedAccessTrashServerId = p.storedAccessTrashServerId;
  }
  return context;
}
