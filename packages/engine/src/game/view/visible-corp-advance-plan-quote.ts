import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  GameState,
  LegalAction,
  PlayerView,
  ServerId,
} from "@netgrid/shared";
import {
  NORMAL_ADVANCE_REWARD_SOURCE,
  normalRootAdvanceRewardForSource,
  quoteNormalAdvanceReward,
} from "../turn/normal-advance-rewards";
import { basicAdvanceQuote } from "../../mechanics/corp-development";

/** Conditional on the same installed sources. No choices, actions or RNG are executed. */
export function visibleCorpAdvancePlanQuote(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  legalActions: readonly LegalAction[],
): PlayerView["servers"][number]["corpAdvancePlanQuote"] {
  if (
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    state.winner
  )
    return;
  // During a bonus choice the fort trigger has already been consumed. Quote the
  // remaining basic advances so Score can compare paying now with using clicks.
  if (
    state.pendingChoice &&
    (state.pendingChoice.source !== NORMAL_ADVANCE_REWARD_SOURCE ||
      state.pendingNormalAdvanceRewards?.serverId !== serverId)
  )
    return;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) throw Error("corp_advance_plan_server_missing");
  const sources = server.root
    .slice()
    .sort()
    .flatMap((sourceCardId) => {
      const source = state.cardInstances[sourceCardId]!;
      const reward = normalRootAdvanceRewardForSource(state, sourceCardId);
      if (!reward) return [];
      const rez = source.rezzed
        ? undefined
        : legalActions.find(
            (a) =>
              a.type === "rez_card" &&
              a.source === sourceCardId &&
              a.side === "corp" &&
              a.expiresAtStateVersion === state.stateVersion &&
              a.targetRequirements.length === 0 &&
              (a.choiceRequirements?.length ?? 0) === 0 &&
              a.costs.every(
                (c) =>
                  Object.keys(c).every((k) => k === "credits") &&
                  Number.isSafeInteger(c.credits) &&
                  c.credits! >= 0,
              ),
          );
      if (!source.rezzed && !rez) return [];
      return [
        {
          reward,
          ...(rez
            ? {
                rez: {
                  actionId: rez.actionId,
                  credits: actionCreditCost(rez),
                },
              }
            : {}),
        },
      ];
    });
  const hasRewardSource = server.root.some(
    (id) => normalRootAdvanceRewardForSource(state, id) !== undefined,
  );
  if (!hasRewardSource) return;
  const history = state.normalRootAdvanceThisTurn;
  const consumed =
    history !== undefined &&
    history.turnSerial === state.turnSerial &&
    history.serverIds.includes(serverId);
  const basic = basicAdvanceQuote(state);
  return {
    schemaVersion: "corp-basic-advance-plan-v2",
    stateVersion: state.stateVersion,
    serverId,
    basicCreditCosts: Array.from(
      { length: 12 },
      (_, i) => basicAdvanceQuote(state, i).credits,
    ),
    assumedActiveSourceCardIds:
      basic.payload.basicAdvanceDiscountSourceCardIds?.split(",") ?? [],
    rewards: consumed
      ? []
      : sources.map(({ reward, rez }) => {
          const copies = sources.filter(
            (s) => s.reward.sourceDefinitionId === reward.sourceDefinitionId,
          );
          return {
            sourceCardId: reward.sourceCardId,
            amount: reward.amount,
            creditsByActiveCopies: copies.map(
              (_, i) => quoteNormalAdvanceReward(reward, i + 1).creditCost,
            ),
            ...(rez ? { rez } : {}),
          };
        }),
  };
}
