import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  corpFaceupNonAgendaArchives,
  corpHandArchiveFunction,
} from "../../actions/corp-hand-archive-facts";
import type { CorpHandArchiveDrawHorizonPreparation } from "../../plans/corp-defense-contracts";
import {
  corpHandArchiveCurrentNeed,
  corpHandArchiveMandatoryDrawCount,
} from "./hand-archive-owner";

/** Conditional preparation of the existing closed one-action function.
 * No future action is created and no card moves before its actual activation. */
export function corpHandArchivePreparationValue(
  input: AiDecisionInput,
  target: VisibleCard,
  cost: Readonly<{ clicks: number; credits: number }>,
):
  | { value: number; horizon: CorpHandArchiveDrawHorizonPreparation }
  | undefined {
  const definition = target.definitionId
    ? planningCardByDefinitionId(target.definitionId)
    : undefined;
  const ability = target.definitionId
    ? corpHandArchiveFunction(target.definitionId)
    : undefined;
  const supportedEngineFields = new Set([
    "schemaVersion",
    "characteristics",
    "abilities",
    "maintenance",
    "accessHooks",
  ]);
  if (
    input.side !== "corp" ||
    input.playerView.run ||
    !target.known ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    target.maintenance ||
    !definition ||
    !ability ||
    ability.effects[0]?.kind !== "corp_faceup_archives_card_to_rd_bottom" ||
    definition.engine.abilities?.length !== 1 ||
    Object.keys(definition.engine).some(
      (key) => !supportedEngineFields.has(key),
    ) ||
    !Number.isSafeInteger(cost.clicks) ||
    cost.clicks < 0 ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits < 0 ||
    corpHandArchiveCurrentNeed(input, target) !==
      "restore_mandatory_draw_horizon"
  )
    return undefined;
  const requiredDrawCount = corpHandArchiveMandatoryDrawCount(input);
  const currentDeckCount = input.playerView.own.stackOrRdCount;
  const recyclingActions = Math.max(1, requiredDrawCount - currentDeckCount);
  // The recovered source leaves Archives before the future function can use it.
  const remainingTargets = corpFaceupNonAgendaArchives(input).filter(
    (card) => card.instanceId !== target.instanceId,
  );
  const restricted = input.playerView.own.installRezOnlyCredits ?? 0;
  const obligation = input.playerView.own.corpEndTurnCreditObligation;
  if (
    !Number.isSafeInteger(currentDeckCount) ||
    currentDeckCount < 0 ||
    remainingTargets.length < recyclingActions ||
    input.playerView.own.clicks < cost.clicks + recyclingActions ||
    input.playerView.own.credits < cost.credits ||
    !Number.isSafeInteger(restricted) ||
    restricted < 0 ||
    restricted > input.playerView.own.credits ||
    (obligation &&
      (obligation.expiresAtStateVersion !== input.playerView.stateVersion ||
        !Number.isSafeInteger(obligation.creditsDue) ||
        obligation.creditsDue < 0 ||
        input.playerView.own.credits - Math.max(restricted, cost.credits) <
          obligation.creditsDue))
  )
    return undefined;
  return {
    value: 200 - cost.credits,
    horizon: {
      observedAtStateVersion: input.playerView.stateVersion,
      sourceCardInstanceId: target.instanceId,
      requiredDrawCount,
      currentDeckCount,
      recyclingActions,
      remainingArchiveTargets: remainingTargets.length,
      preparationClicks: cost.clicks,
      preparationCredits: cost.credits,
    },
  };
}
