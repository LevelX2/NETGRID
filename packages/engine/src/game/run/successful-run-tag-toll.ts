import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  availableRunnerRunCredits,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";
import { successfulRunServerId } from "./run-server-identities";
type SuccessfulRunTagTollHost = {
  state: GameState;
  tags: {
    addRunnerTagsWithPrevention: (
      action: LegalAction,
      amount: number,
      source: string,
    ) => boolean;
  };
};

export const SUCCESSFUL_RUN_TAG_TOLL = "successful_run.tag_toll";
type Toll = NonNullable<
  NonNullable<GameState["run"]>["successfulRunTagTolls"]
>[number];

/** Freeze triggered instances before another success reaction can change sources. */
export function captureSuccessfulRunTagTolls(state: GameState): void {
  const run = state.run;
  if (!run || run.successfulRunTagTolls !== undefined) return;
  const serverId = successfulRunServerId(run);
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) throw Error("successful_run_tag_toll_server_missing");
  run.successfulRunTagTolls = [];
  for (const id of server.root.slice().sort()) {
    const card = state.cardInstances[id];
    if (
      !card ||
      card.controller !== "corp" ||
      card.rezzed !== true ||
      card.maintenance === true
    )
      continue;
    const rules =
      cardImplementationForDefinitionId(
        card.definitionId,
      )?.successfulRunFollowups?.filter(
        (f) => f.kind === "runner_pay_or_take_tags",
      ) ?? [];
    for (const rule of rules) {
      if (
        rule.timing !== "after_successful_run_before_first_access" ||
        rule.visibility !== "public" ||
        !Number.isSafeInteger(rule.creditCost) ||
        rule.creditCost < 0 ||
        !Number.isSafeInteger(rule.tags) ||
        rule.tags <= 0
      )
        throw Error("successful_run_tag_toll_contract_invalid");
      run.successfulRunTagTolls.push({
        sourceCardId: id,
        sourceDefinitionId: card.definitionId,
        serverId,
        creditCost: rule.creditCost,
        tags: rule.tags,
      });
    }
  }
}

function canPay(state: GameState, toll: Toll): boolean {
  const cap = state.run?.runCreditSpendCap;
  return (
    availableRunnerRunCredits(runDurationPaymentHost(state)) >=
      toll.creditCost &&
    (!cap || cap.announcedSpendCap - cap.spentDuringRun >= toll.creditCost)
  );
}

function choiceId(state: GameState, toll: Toll): string {
  return `${SUCCESSFUL_RUN_TAG_TOLL}:${state.run!.runId}:${toll.sourceCardId}`;
}

export function openSuccessfulRunTagToll(state: GameState): boolean {
  const run = state.run,
    toll = run?.successfulRunTagTolls?.[0];
  if (!run || !toll || state.winner) return false;
  if (state.pendingChoice || run.breach)
    throw Error("successful_run_tag_toll_window_invalid");
  run.successful = true;
  run.phase = "access";
  const metadata = {
    creditCost: toll.creditCost,
    amount: toll.tags,
    targetServerId: toll.serverId,
  };
  state.pendingChoice = {
    choiceId: choiceId(state, toll),
    source: SUCCESSFUL_RUN_TAG_TOLL,
    sourceCardInstanceId: toll.sourceCardId,
    sourceCardDefinitionId: toll.sourceDefinitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "successful_run_tag_toll",
    prompt: "Credits bezahlen oder Tags nehmen",
    options: [
      ...(canPay(state, toll)
        ? [{ id: "pay", value: "pay", label: "Bezahlen", metadata }]
        : []),
      { id: "take_tag", value: "take_tag", label: "Tags nehmen", metadata },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  state.activeSide = "runner";
  return true;
}

function resultPayload(
  action: LegalAction,
  toll: Pick<Toll, "sourceDefinitionId" | "serverId" | "tags">,
  status: "pay" | "tag_pending" | "tag",
  paid: number,
  tagsAdded: number,
): void {
  action.payload = {
    ...action.payload,
    tagTollSourceDefinitionId: toll.sourceDefinitionId,
    tagTollServerId: toll.serverId,
    tagTollStatus: status,
    tagTollCreditsPaid: paid,
    tagTollTagsRequested: toll.tags,
    tagTollTagsAdded: tagsAdded,
  };
}

export function resolveSuccessfulRunTagToll(
  host: SuccessfulRunTagTollHost,
  action: LegalAction,
  player: PlayerAction,
  resume: () => void,
): void {
  const state = host.state,
    run = state.run,
    choice = state.pendingChoice,
    toll = run?.successfulRunTagTolls?.[0],
    selected = selectedChoiceIds(player.selectedChoices);
  if (
    !run ||
    !toll ||
    !choice ||
    choice.source !== SUCCESSFUL_RUN_TAG_TOLL ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.side !== "runner" ||
    choice.choiceId !== choiceId(state, toll) ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== toll.sourceCardId ||
    choice.sourceCardDefinitionId !== toll.sourceDefinitionId ||
    selected.length !== 1 ||
    !choice.options.some(
      (o) =>
        o.id === selected[0] &&
        o.value === selected[0] &&
        o.metadata?.creditCost === toll.creditCost &&
        o.metadata.amount === toll.tags &&
        o.metadata.targetServerId === toll.serverId,
    )
  )
    throw Error("successful_run_tag_toll_choice_binding_invalid");
  if (selected[0] === "pay") {
    if (!canPay(state, toll))
      throw Error("successful_run_tag_toll_payment_unavailable");
    const payment = spendRunnerRunCredits(
      runDurationPaymentHost(state),
      toll.creditCost,
      undefined,
      action,
    );
    if (payment.paid === false) {
      choice.stateVersion = state.stateVersion + 1;
      return;
    }
    delete state.pendingChoice;
    run.successfulRunTagTolls!.shift();
    resultPayload(action, toll, "pay", toll.creditCost, 0);
    resume();
    return;
  }
  if (selected[0] !== "take_tag")
    throw Error("successful_run_tag_toll_option_invalid");
  delete state.pendingChoice;
  run.successfulRunTagTolls!.shift();
  state.pendingAddTagContinuation = {
    kind: "successful_run_tag_toll",
    runId: run.runId,
    sourceCardId: toll.sourceCardId,
    sourceDefinitionId: toll.sourceDefinitionId,
    serverId: toll.serverId,
    tags: toll.tags,
    runnerTagsBefore: state.runner.tags,
  };
  resultPayload(action, toll, "tag_pending", 0, 0);
  if (
    host.tags.addRunnerTagsWithPrevention(
      action,
      toll.tags,
      String(toll.sourceDefinitionId),
    )
  )
    return;
  resumeSuccessfulRunTagToll(state, action, resume);
}

export function resumeSuccessfulRunTagToll(
  state: GameState,
  action: LegalAction,
  resume: () => void,
): void {
  const continuation = state.pendingAddTagContinuation;
  if (
    continuation?.kind !== "successful_run_tag_toll" ||
    (!state.winner && state.run?.runId !== continuation.runId) ||
    state.pendingChoice ||
    state.eventModificationWindow
  )
    throw Error("successful_run_tag_toll_continuation_invalid");
  delete state.pendingAddTagContinuation;
  resultPayload(
    action,
    continuation,
    "tag",
    0,
    continuation.receivedTags ?? Math.max(0, state.runner.tags - continuation.runnerTagsBefore),
  );
  if (!state.winner) resume();
}
