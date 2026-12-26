import type {
  CardDefinitionId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { mustServer } from "../state/card-server-lookup";

/** The same current public rule sources serve ordinary and card-effect runs. */
export function runStartTaxForCorpRootAssets(state: GameState) {
  const sourceDefinitionIds: CardDefinitionId[] = state.corp.servers
    .flatMap((server) => server.root)
    .filter((id) => {
      const card = state.cardInstances[id]!;
      return (
        card.rezzed &&
        !card.maintenance &&
        cardImplementationForDefinitionId(card.definitionId)?.corpUtility
          ?.kind === "run_start_tax"
      );
    })
    .map((id) => state.cardInstances[id]!.definitionId);
  return { amount: sourceDefinitionIds.length, sourceDefinitionIds };
}
export function runStartCreditLossForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
) {
  const sourceDefinitionIds = mustServer(state, serverId)
    .root.slice()
    .sort()
    .filter((id) => {
      const card = state.cardInstances[id]!;
      return (
        card.rezzed &&
        !card.maintenance &&
        cardImplementationForDefinitionId(card.definitionId)?.corpUtility
          ?.kind === "run_start_lose_runner_credits_per_tag"
      );
    })
    .map((id) => state.cardInstances[id]!.definitionId);
  const tags = Math.max(0, Math.floor(state.runner.tags));
  return {
    amount: tags * sourceDefinitionIds.length,
    sourceDefinitionIds: tags ? sourceDefinitionIds : [],
  };
}

export function applyRunStartCreditLoss(
  state: GameState,
  action: LegalAction,
  serverId: Exclude<ServerId, "new_remote">,
  amount: number,
) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("invalid_run_start_credit_loss");
  if (!amount) return;
  const lost = Math.min(state.runner.credits, amount);
  state.runner.credits -= lost;
  action.payload = {
    ...action.payload,
    runStartLossCredits: amount,
    runStartLossApplied: lost,
    runStartLossAfterAdvance:
      typeof action.payload?.runStartAdvanceGrantedCredits === "number",
    runnerCreditsAfter: state.runner.credits,
  };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `run.start.lose_runner_credits.${serverId}`,
      kind: "lose_credits",
      visibility: "public",
      side: "runner",
      amount: lost,
      reason: "start_of_run",
    },
  ];
}
