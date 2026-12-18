import { applyCreditGain } from "./credit-gain";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";

export function currentRunnerCorpTrashReward(
  state: GameState,
  target: CardDefinition,
) {
  if (target.type !== "asset" && target.type !== "upgrade") return;
  const sources = state.runner.rig.resources.flatMap((id) => {
    const c = state.cardInstances[id];
    if (!c?.faceup || c.controller !== "runner" || c.maintenance) return [];
    const rule = engineCardByDefinitionId(c.definitionId)?.engine
      .runnerCorpTrashReward;
    if (rule?.kind !== "gain_per_node_or_upgrade_trashed_by_runner") return [];
    if (!Number.isSafeInteger(rule.creditsPerCard) || rule.creditsPerCard <= 0)
      throw Error("runner_corp_trash_reward_amount_invalid");
    return [{ definitionId: c.definitionId, credits: rule.creditsPerCard }];
  });
  if (!sources.length) return;
  return { sources, credits: sources.reduce((n, c) => n + c.credits, 0) };
}

export function awardActualRunnerCorpTrash(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  action: LegalAction,
) {
  const target = state.cardInstances[cardId];
  if (
    action.side !== "runner" ||
    target?.zone.side !== "corp" ||
    target.zone.zone !== "archives" ||
    !state.corp.archives.includes(cardId)
  )
    return;
  const reward = currentRunnerCorpTrashReward(state, definition);
  if (!reward) return;
  const creditGain = applyCreditGain(state, {
    side: "runner",
    baseAmount: reward.credits,
    source: {
      kind: "card_effect",
      sourceDefinitionIds: [
        ...new Set(reward.sources.map((source) => source.definitionId)),
      ],
      reason: "runner_actual_corp_node_or_upgrade_trash",
    },
  });
  const p = action.payload;
  const previous = (key: string) =>
    typeof p?.[key] === "number" ? Number(p[key]) : 0;
  const ids =
    typeof p?.runnerTrashRewardSourceDefinitionIds === "string"
      ? p.runnerTrashRewardSourceDefinitionIds.split(",")
      : [];
  action.payload = {
    ...p,
    runnerTrashRewardSourceDefinitionIds: [
      ...new Set([
        ...ids,
        ...reward.sources.map((c) => String(c.definitionId)),
      ]),
    ].join(","),
    runnerTrashRewardCreditsGained:
      previous("runnerTrashRewardCreditsGained") + creditGain.creditedAmount,
    runnerTrashRewardTrashCount: previous("runnerTrashRewardTrashCount") + 1,
    runnerTrashRewardTriggerCount:
      previous("runnerTrashRewardTriggerCount") + reward.sources.length,
    runnerTrashRewardCreditsAfter: state.runner.credits,
  };
}
