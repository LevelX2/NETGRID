import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { LegalAction } from "@netgrid/shared";

/** A second Engine payment within the selected operation, not its printed play cost. */
export function operationIceRezCreditCost(
  action: LegalAction,
): number | undefined {
  const invalid = () =>
    Object.assign(new Error("invalid_operation_ice_rez_cost"), {
      name: "ActionCostProjectionError",
      code: "invalid_operation_ice_rez_cost",
      owner: "action_semantics",
      actionId: action.actionId,
    });
  if (action.type !== "play_operation") return undefined;
  if (
    action.payload?.cardImplementationEffectKind !==
      "rez_installed_ice_with_credit_reduction" &&
    action.payload?.operationRezEffect === undefined &&
    action.payload?.operationRezCreditCost === undefined
  )
    return undefined;
  if (!action.payload || action.payload.operationRezEffect !== true)
    throw invalid();
  const payload = action.payload;
  const sourceDefinitionId = payload.operationRezSourceDefinitionId;
  const card =
    typeof sourceDefinitionId === "number"
      ? planningCardByDefinitionId(sourceDefinitionId)
      : undefined;
  const effects =
    card?.engine.abilities
      ?.filter((ability) => ability.kind === "on_play")
      .flatMap((ability) => ability.effects) ?? [];
  const effect = effects[0],
    amount = payload.operationRezCreditCost;
  if (
    action.side !== "corp" ||
    payload.cardId !== action.source ||
    payload.operationRezSourceCardId !== action.source ||
    card?.side !== "corp" ||
    card.cardType !== "operation" ||
    effects.length !== 1 ||
    effect?.kind !== "rez_installed_ice_with_credit_reduction" ||
    effect.reduction !== payload.operationRezCreditReduction ||
    typeof payload.targetCardId !== "string" ||
    typeof payload.targetDefinitionId !== "number" ||
    typeof payload.operationRezActionId !== "string" ||
    payload.operationRezActionId.length === 0 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    payload.rezCostPaid !== amount
  )
    throw invalid();
  return amount;
}
