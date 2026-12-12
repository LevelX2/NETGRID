import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
export const upgradeExchangeSource = "corp.exchange_rezzed_upgrade_from_rd";

export function currentUpgradeExchangeFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const c = input.playerView.pendingChoice;
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the exact private replacement options, predecessor, fort, source and current version.",
    );
  };
  if (
    input.side !== "corp" ||
    !c ||
    c.source !== upgradeExchangeSource ||
    c.side !== "corp" ||
    c.stateVersion !== input.playerView.stateVersion ||
    c.kind !== "select_cards" ||
    c.minSelections !== 0 ||
    c.maxSelections !== 1 ||
    c.visibility !== "hidden_info_barrier" ||
    !c.sourceCardInstanceId ||
    c.sourceCardDefinitionId === undefined ||
    planningCardByDefinitionId(c.sourceCardDefinitionId)?.engine.corpUtility
      ?.kind !== "exchange_rezzed_upgrade_from_rd" ||
    exactCurrentChoiceAction(input, c)?.actionId !== action.actionId
  )
    return fail();
  const options = c.options.map((o) => {
    const m = o.metadata,
      target = o.card;
    const predecessor = input.playerView.servers
      .flatMap((s) => s.root)
      .find((r) => r.instanceId === m?.sourceCardInstanceId);
    if (
      !target?.known ||
      target.type !== "upgrade" ||
      target.instanceId !== o.value ||
      target.definitionId !== m?.targetDefinitionId ||
      target.instanceId !== m?.targetCardInstanceId ||
      !predecessor?.known ||
      predecessor.definitionId !== m?.sourceDefinitionId ||
      !input.playerView.servers.some(
        (s) =>
          s.id === m?.targetServerId &&
          s.root.some((r) => r.instanceId === predecessor.instanceId),
      ) ||
      typeof m?.creditCost !== "number" ||
      !Number.isSafeInteger(m.creditCost) ||
      m.creditCost < 0 ||
      m.creditCost > input.playerView.own.credits
    )
      return fail();
    return { id: o.id, cost: m.creditCost, predecessor };
  });
  return {
    c,
    options,
    fingerprint: JSON.stringify([
      c.options,
      action.corpRootInstallOptionQuotes,
    ]),
  };
}

/** Prices the already bound owner choice; never chooses another option. */
export function currentUpgradeExchangeChoicePrice(
  input: AiDecisionInput,
  action: LegalAction,
  selectedOptionIds?: readonly string[],
) {
  if (
    input.side !== "corp" ||
    input.playerView.pendingChoice?.source !== upgradeExchangeSource
  )
    return;
  const f = currentUpgradeExchangeFacts(input, action);
  if (!selectedOptionIds) return;
  if (
    selectedOptionIds.length > 1 ||
    !selectedOptionIds.every((id) => f.options.some((o) => o.id === id))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Price only the exact Hand-bound upgrade exchange.",
    );
  return {
    credits: selectedOptionIds.length
      ? f.options.find((o) => o.id === selectedOptionIds[0])!.cost
      : 0,
  };
}
