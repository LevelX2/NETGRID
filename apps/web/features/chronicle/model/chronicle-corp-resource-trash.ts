import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { record } from "./detail-payload";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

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
