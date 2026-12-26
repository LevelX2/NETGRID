import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { record } from "./detail-payload";
import { stringValue } from "./payload";
import type { ChronicleContext } from "./types";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

/** The basic action resolves immediately, including any public reveal. */
export function basicResourceTrashPayment(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
) {
  const p = event.publicPayload;
  const amount = p.trashCostPaid;
  if (
    p.actor !== "corp" ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0
  )
    throw Error("chronicle_corp_resource_trash_payment_missing");
  const target = cardDefinitionIdValue(p.cardDefinitionId);
  if (
    target === undefined ||
    (p.redactedKind !== undefined &&
      (p.redactedKind !== "hidden_runner_resource" ||
        p.hiddenRunnerResourceRevealed !== true ||
        p.publicRevealDefinitionId !== target))
  )
    throw Error("chronicle_corp_resource_trash_result_missing");
  const card =
    context.cardTitle ??
    publicCardTitle(target, context.cardPresentationsById) ??
    stringValue(p.title);
  if (!card) throw Error("chronicle_corp_resource_trash_title_missing");
  return { amount, card };
}

/** A paid attempt and a completed trash are distinct public results. */
export function corpResourceTrashDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, s, n, b, p, sourceId, source, name, say } = facts;
  if (
    action !== "trigger_ability" ||
    s("corpAbility") !== "trash_installed_runner_resource_source"
  )
    return;
  const amount = n("trashCostPaid");
  if (
    !sourceId ||
    !name(sourceId) ||
    amount === undefined ||
    !Number.isSafeInteger(amount) ||
    amount < 0
  )
    throw Error("chronicle_corp_resource_trash_payment_missing");
  if (
    b("eventModificationWindowOpened") === true &&
    s("imminentEventType") === "runner_installed_trash"
  )
    return say("corpResourceTrashPending", { card: source, amount });
  const targetId = cardDefinitionIdValue(
    p.trashedCardDefinitionId ?? record(p.targets)?.trashedCardDefinitionId,
  );
  if (targetId !== sourceId)
    throw Error("chronicle_corp_resource_trash_result_missing");
  return say("corpResourceTrashed", { card: source, amount });
}
