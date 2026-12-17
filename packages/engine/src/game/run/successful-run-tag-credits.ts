import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";
import { selectedChoiceIds } from "../choices/choice-validation";
import { addRunnerTagsWithPrevention } from "../damage/damage-core";
import { creditGainPublicPayload } from "../economy/credit-gain";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { credits } from "../state/economy-mutation";

export const SUCCESS_TAG_CREDIT_SOURCE = "successful_run.tags_for_credits";
type Offer = NonNullable<
  NonNullable<GameState["run"]>["successfulRunTagCreditSources"]
>[number];

/** Freeze eligible copies before recording success or running any success reactions. */
export function captureSuccessfulRunTagCredits(state: GameState): void {
  const run = state.run;
  if (!run || run.successfulRunTagCreditSources !== undefined) return;
  const history = requireRunnerTurnRunHistory(state);
  run.successfulRunTagCreditSources = [];
  if (history.current === null || history.current.length !== 0) return;
  for (const id of runnerInstalledCardIds(state).slice().sort()) {
    const card = state.cardInstances[id]!;
    if (card.controller !== "runner" || !card.faceup || card.maintenance)
      continue;
    for (const rule of cardImplementationForDefinitionId(card.definitionId)
      ?.successfulRunFollowups ?? []) {
      if (rule.kind !== "optional_tags_for_credits") continue;
      if (
        rule.timing !== "first_successful_run_of_own_turn" ||
        !Number.isSafeInteger(rule.tagAmount) ||
        rule.tagAmount <= 0 ||
        !Number.isSafeInteger(rule.creditAmount) ||
        rule.creditAmount <= 0
      )
        throw Error("successful_run_tag_credit_contract_invalid");
      run.successfulRunTagCreditSources.push({
        sourceCardId: id,
        sourceDefinitionId: card.definitionId,
        tagAmount: rule.tagAmount,
        creditAmount: rule.creditAmount,
      });
    }
  }
}

export function openSuccessfulRunTagCredits(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run,
    offer = run?.successfulRunTagCreditSources?.[0];
  if (!run || !offer || state.winner) return false;
  if (!action || state.pendingChoice || state.pendingAddTagContinuation)
    throw Error("successful_run_tag_credit_window_invalid");
  run.successful = true;
  run.phase = "access";
  state.activeSide = "runner";
  state.pendingChoice = {
    choiceId: `${SUCCESS_TAG_CREDIT_SOURCE}:${run.runId}:${offer.sourceCardId}:${state.stateVersion + 1}`,
    source: SUCCESS_TAG_CREDIT_SOURCE,
    sourceCardInstanceId: offer.sourceCardId,
    sourceCardDefinitionId: offer.sourceDefinitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "successful_run_tags_for_credits",
    prompt: "Tags für Credits nehmen?",
    options: [
      {
        id: "take_tags",
        value: "take_tags",
        label: "Tags nehmen",
        metadata: {
          tagAmount: offer.tagAmount,
          creditAmount: offer.creditAmount,
        },
      },
      { id: "decline", value: "decline", label: "Verzichten" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  action.payload = {
    ...action.payload,
    tagCreditOpenedSourceDefinitionId: offer.sourceDefinitionId,
    tagCreditOpenedSourceCardId: offer.sourceCardId,
    tagCreditOfferedTags: offer.tagAmount,
    tagCreditOfferedCredits: offer.creditAmount,
  };
  return true;
}

function resultPayload(action: LegalAction, offer: Offer, status: string) {
  action.payload = {
    ...action.payload,
    tagCreditSourceDefinitionId: offer.sourceDefinitionId,
    tagCreditSourceCardId: offer.sourceCardId,
    tagCreditStatus: status,
  };
}

export function resolveSuccessfulRunTagCredits(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  resume: () => void,
): void {
  const choice = state.pendingChoice,
    run = state.run;
  const offer = run?.successfulRunTagCreditSources?.[0];
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !run ||
    !offer ||
    choice.source !== SUCCESS_TAG_CREDIT_SOURCE ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.choiceId !==
      `${SUCCESS_TAG_CREDIT_SOURCE}:${run.runId}:${offer.sourceCardId}:${state.stateVersion}` ||
    choice.sourceCardInstanceId !== offer.sourceCardId ||
    choice.sourceCardDefinitionId !== offer.sourceDefinitionId ||
    choice.options.length !== 2 ||
    choice.options[0]?.metadata?.tagAmount !== offer.tagAmount ||
    choice.options[0]?.metadata?.creditAmount !== offer.creditAmount ||
    selected.length !== 1 ||
    !["take_tags", "decline"].includes(selected[0]!) ||
    !choice.options.some(
      (o) => o.id === selected[0] && o.value === selected[0],
    ) ||
    !Number.isSafeInteger(state.turnSerial)
  )
    throw Error("successful_run_tag_credit_choice_binding_invalid");
  run.successfulRunTagCreditSources!.shift();
  delete state.pendingChoice;
  if (selected[0] === "decline") {
    resultPayload(action, offer, "declined");
    resume();
    return;
  }
  if (state.pendingAddTagContinuation)
    throw Error("successful_run_tag_credit_parent_pending");
  const tagSource = `${choice.choiceId}:tag`;
  state.pendingAddTagContinuation = {
    kind: "successful_run_tag_credit",
    runId: run.runId,
    turnSerial: state.turnSerial!,
    tagSource,
    ...offer,
  };
  resultPayload(action, offer, "pending");
  if (
    addRunnerTagsWithPrevention(
      state,
      action,
      offer.tagAmount,
      tagSource,
      "runner",
    ) ||
    state.winner
  )
    return;
  resumeSuccessfulRunTagCredits(state, action, resume);
}

export function resumeSuccessfulRunTagCredits(
  state: GameState,
  action: LegalAction,
  resume: () => void,
): void {
  const pending = state.pendingAddTagContinuation;
  if (
    !pending ||
    pending.kind !== "successful_run_tag_credit" ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.run?.runId !== pending.runId ||
    state.turnSerial !== pending.turnSerial ||
    !Number.isSafeInteger(pending.receivedTags) ||
    pending.receivedTags! < 0 ||
    pending.receivedTags! > pending.tagAmount
  )
    throw Error("successful_run_tag_credit_receipt_missing_or_stale");
  delete state.pendingAddTagContinuation;
  const received = pending.receivedTags!;
  const gain = gainTagReceiptCredits(state, pending, received);
  resultPayload(
    action,
    pending,
    received === pending.tagAmount ? "received" : "avoided",
  );
  action.payload = {
    ...action.payload,
    ...(gain ? creditGainPublicPayload(gain) : {}),
    tagCreditReceivedTags: received,
    tagCreditGainedCredits: gain?.creditedAmount ?? 0,
    runnerTagsAfter: state.runner.tags,
    runnerCreditsAfter: state.runner.credits,
  };
  if (!state.winner) resume();
}

/** Shared receipt-dependent payout for execution and count-only planning. */
export function gainTagReceiptCredits(
  state: GameState,
  offer: Pick<
    Offer,
    "tagAmount" | "creditAmount" | "sourceCardId" | "sourceDefinitionId"
  >,
  received: number,
) {
  return received === offer.tagAmount && !state.winner
    ? credits(state, "runner", offer.creditAmount, {
        kind: "card_effect",
        sourceDefinitionId: offer.sourceDefinitionId,
        sourceCardId: offer.sourceCardId,
        gainOrdinal: 1,
        reason: "successful_run_received_tags",
      })
    : undefined;
}
