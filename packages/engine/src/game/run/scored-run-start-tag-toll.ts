import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { activeCardImplementationModifiersForScoredCorpAgendas } from "../../ability-engine/card-implementation-modifiers";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  availableRunnerRunCredits,
  remainingRunnerRunCreditSpend,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";

export const SCORED_RUN_START_TAG_TOLL = "runner_run_start.scored_tag_toll";

function tolls(state: GameState) {
  const tags = Math.max(0, Math.floor(state.runner.tags));
  if (!tags) return [];
  return activeCardImplementationModifiersForScoredCorpAgendas(
    state,
    "scored_run_start_tag_toll",
  )
    .filter(({ sourceCardInstanceId, modifier, sourceDefinition }) => {
      const card = state.cardInstances[sourceCardInstanceId];
      return (
        card?.owner === "corp" &&
        card.controller === "corp" &&
        card.faceup &&
        card.zone.zone === "scoreArea" &&
        card.zone.side === "corp" &&
        sourceDefinition.type === "agenda" &&
        modifier.activeWhile === "scored" &&
        modifier.sourceZone === "corp_scored_agenda" &&
        modifier.operation === "pay_or_end_run" &&
        modifier.visibility === "public" &&
        modifier.creditsPerTag === 1
      );
    })
    .map(({ sourceCardInstanceId, sourceDefinitionId, modifier }) => ({
      sourceCardInstanceId,
      sourceDefinitionId,
      tags,
      credits: tags * modifier.creditsPerTag,
    }));
}

export function scoredRunStartTagTollTotal(state: GameState): number {
  return tolls(state).reduce((sum, s) => sum + s.credits, 0);
}

function due(state: GameState) {
  const paid = state.run?.scoredRunStartToll?.paidSourceIds ?? [];
  return tolls(state).filter((t) => !paid.includes(t.sourceCardInstanceId));
}
function available(state: GameState): number {
  return Math.min(
    availableRunnerRunCredits(runDurationPaymentHost(state)),
    remainingRunnerRunCreditSpend(state) ?? Infinity,
  );
}
function key(state: GameState, sourceId: string) {
  return `scored_tag_toll:${state.run!.runId}:${sourceId}:${state.stateVersion + 1}`;
}
type Toll = ReturnType<typeof tolls>[number];

function receipt(
  action: LegalAction | undefined,
  state: GameState,
  toll: Toll,
  status: "offered" | "paid" | "ended",
  charged: number,
  outstanding: number,
) {
  if (!action) return;
  if (!state.run) throw Error("scored_run_start_tag_toll_receipt_unbound");
  action.payload = {
    ...action.payload,
    scoredRunStartTollStatus: status,
    scoredRunStartTollSourceDefinitionId: toll.sourceDefinitionId,
    scoredRunStartTollCredits: toll.credits,
    scoredRunStartTollCreditsPaid: charged,
    scoredRunStartTollTags: toll.tags,
    scoredRunStartTollOutstanding: outstanding,
    scoredRunStartTollServer: state.run.attackedServerId,
  };
}

export function openScoredRunStartTagToll(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  if (!run || state.winner || run.scoredRunStartToll?.stage === "settled")
    return false;
  const remaining = due(state),
    next = remaining[0];
  if (!next) {
    if (run.scoredRunStartToll) run.scoredRunStartToll.stage = "settled";
    return false;
  }
  if (
    state.pendingChoice ||
    run.successful ||
    run.breach ||
    run.phase !== "approach_ice"
  )
    throw Error("scored_run_start_tag_toll_window_invalid");
  run.scoredRunStartToll ??= { stage: "pending", paidSourceIds: [] };
  const total = remaining.reduce((sum, t) => sum + t.credits, 0);
  const availableNow = available(state);
  const metadata = {
    creditCost: next.credits,
    amount: total,
    targetServerId: run.attackedServerId,
  };
  state.pendingChoice = {
    source: SCORED_RUN_START_TAG_TOLL,
    choiceId: key(state, next.sourceCardInstanceId),
    sourceCardInstanceId: next.sourceCardInstanceId,
    sourceCardDefinitionId: next.sourceDefinitionId,
    presentationKey: "scored_run_start_tag_toll",
    prompt: `${next.credits} Credits pro Angebot zahlen oder den Run beenden`,
    side: "runner",
    kind: "select_option",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    options: [
      ...(availableNow >= next.credits
        ? [
            {
              id: "pay",
              value: "pay",
              label: "Zahlen",
              metadata: {
                ...metadata,
                optionKind:
                  availableNow >= total
                    ? "scored_toll_pay_bound"
                    : "scored_toll_pay_insufficient_for_remaining",
              },
            },
          ]
        : []),
      { id: "end", value: "end", label: "Run beenden", metadata },
    ],
  };
  state.timingPoint = "run.approach_ice";
  state.activeSide = "runner";
  if (action?.payload?.scoredRunStartTollStatus === "paid")
    action.payload.scoredRunStartTollNextCredits = next.credits;
  else receipt(action, state, next, "offered", 0, total);
  return true;
}

export function resolveScoredRunStartTagToll(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  resume: () => void,
  finish: () => void,
): void {
  const run = state.run,
    choice = state.pendingChoice,
    remaining = due(state),
    next = remaining[0];
  const keys = selectedChoiceIds(player.selectedChoices),
    selected = keys[0];
  const option = choice?.options.find((o) => o.id === selected);
  const total = remaining.reduce((sum, t) => sum + t.credits, 0);
  if (
    !run ||
    run.scoredRunStartToll?.stage !== "pending" ||
    !next ||
    !choice ||
    choice.source !== SCORED_RUN_START_TAG_TOLL ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "run.approach_ice" ||
    state.phase !== "run" ||
    run.successful ||
    run.breach ||
    choice.side !== "runner" ||
    player.side !== "runner" ||
    action.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    choice.sourceCardInstanceId !== next.sourceCardInstanceId ||
    choice.sourceCardDefinitionId !== next.sourceDefinitionId ||
    keys.length !== 1 ||
    (selected !== "pay" && selected !== "end") ||
    option?.value !== selected ||
    option.metadata?.creditCost !== next.credits ||
    option.metadata.amount !== total ||
    option.metadata.targetServerId !== run.attackedServerId
  )
    throw Error("scored_run_start_tag_toll_choice_stale");
  if (selected === "end") {
    delete state.pendingChoice;
    receipt(action, state, next, "ended", 0, total);
    finish();
    return;
  }
  if (available(state) < next.credits)
    throw Error("scored_run_start_tag_toll_payment_unavailable");
  const paid = spendRunnerRunCredits(
    runDurationPaymentHost(state),
    next.credits,
    undefined,
    action,
  );
  if (paid.paid === false) {
    choice.stateVersion = state.stateVersion + 1;
    return;
  }
  delete state.pendingChoice;
  run.scoredRunStartToll.paidSourceIds.push(next.sourceCardInstanceId);
  receipt(action, state, next, "paid", next.credits, total - next.credits);
  resume();
}
