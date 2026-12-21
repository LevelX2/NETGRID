import type {
  CardInstanceId,
  GameState,
  ResolvedGameEffect,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { applyCreditGain } from "../economy/credit-gain";

export function applyRunnerStartBoardIncome(
  state: GameState,
  sourceId: CardInstanceId,
  effects?: ResolvedGameEffect[],
) {
  const instance = state.cardInstances[sourceId];
  if (
    !instance?.faceup ||
    instance.controller !== "runner" ||
    !state.runner.rig.resources.includes(sourceId)
  )
    return;
  const rule = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.runnerStartBoardIncome;
  if (!rule) return;
  if (!Number.isSafeInteger(rule.creditsPerCard) || rule.creditsPerCard < 1)
    throw Error("runner_start_board_income_rate_invalid");
  const roots = state.corp.servers
    .flatMap((s) => s.root)
    .filter((id) => {
      const target = state.cardInstances[id];
      if (
        !target?.rezzed ||
        target.controller !== "corp" ||
        target.zone.zone !== "serverRoot"
      )
        return false;
      const kind = definitionFor(state, id).type;
      return kind === "asset" || kind === "upgrade";
    });
  const amount = roots.length * rule.creditsPerCard;
  if (!amount) return;
  const gain = applyCreditGain(state, {
    side: "runner",
    baseAmount: amount,
    source: {
      kind: "turn_effect",
      sourceDefinitionId: instance.definitionId,
      sourceCardId: sourceId,
      reason: "runner_rezzed_corp_root_income",
    },
  });
  effects?.push({
    effectId: `runner.start.board_income.${sourceId}`,
    kind: "gain_credits",
    visibility: "public",
    side: "runner",
    amount: gain.creditedAmount,
    reason: "start_of_turn",
    sourceDefinitionId: instance.definitionId,
    sourceTitle: definitionFor(state, sourceId).title,
    sourceCardInstanceId: sourceId,
  });
}
