import type { GameState, LegalAction, PlayerView, ServerId } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { basicAdvanceQuote } from "../../mechanics/corp-development";

/** Conditional on the same installed sources. No choices, actions or RNG are executed. */
export function visibleCorpAdvancePlanQuote(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  legalActions: readonly LegalAction[],
): PlayerView["servers"][number]["corpAdvancePlanQuote"] {
  if (state.activeSide !== "corp" || state.timingPoint !== "corp_action.main" ||
      state.run || state.pendingChoice || state.winner) return;
  const server = state.corp.servers.find(s => s.id === serverId);
  if (!server) throw Error("corp_advance_plan_server_missing");
  const sources = server.root.slice().sort().flatMap(sourceCardId => {
    const source = state.cardInstances[sourceCardId]!;
    if (source.controller !== "corp" || source.maintenance) return [];
    const reward = cardImplementationForDefinitionId(source.definitionId)?.normalAdvanceReward;
    if (!reward) return [];
    const rez = source.rezzed ? undefined : legalActions.find(a =>
      a.type === "rez_card" && a.source === sourceCardId && a.side === "corp" &&
      a.expiresAtStateVersion === state.stateVersion &&
      a.targetRequirements.length === 0 && (a.choiceRequirements?.length ?? 0) === 0 &&
      a.costs.every(c => Object.keys(c).every(k => k === "credits") &&
        Number.isSafeInteger(c.credits) && c.credits! >= 0));
    if (!source.rezzed && !rez) return [];
    return [{ sourceCardId, amount: reward.amount, credits: reward.creditCost,
      ...(rez ? { rez: { actionId: rez.actionId,
        credits: rez.costs.reduce((sum,c) => sum + c.credits!, 0) } } : {}) }];
  });
  const hasRewardSource = server.root.some(id => {
    const source = state.cardInstances[id]!;
    return source.controller === "corp" && !source.maintenance &&
      cardImplementationForDefinitionId(source.definitionId)?.normalAdvanceReward !== undefined;
  });
  if (!hasRewardSource) return;
  const history = state.normalRootAdvanceThisTurn;
  const consumed = history !== undefined && history.turnSerial === state.turnSerial &&
    history.serverIds.includes(serverId);
  const basic = basicAdvanceQuote(state);
  return {
    schemaVersion: "corp-basic-advance-plan-v1",
    stateVersion: state.stateVersion, serverId,
    basicCreditCosts: Array.from({length: 12}, (_,i) => basicAdvanceQuote(state,i).credits),
    assumedActiveSourceCardIds: basic.payload.basicAdvanceDiscountSourceCardIds?.split(",") ?? [],
    rewards: consumed ? [] : sources,
  };
}
