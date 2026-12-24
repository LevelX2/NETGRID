import { runnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import type {
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { definitionFor } from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  availableRunnerRunCreditsWithoutSupport,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";
import { SUCCESSFUL_RUN_HQ_OPERATION_REVIEW } from "@netgrid/shared";

type HqOperationReviewHost = {
  state: GameState;
  run: { finishRun(successful: boolean, action?: LegalAction): void };
  trash?: {
    trashCorpInstalledCardToArchives(
      id: CardInstanceId,
      action?: LegalAction,
    ): void;
  };
};

const replacement = "private_hq_operation_review" as const;
type ActiveRun = NonNullable<GameState["run"]>;

function sourceBinding(state: GameState, run: ActiveRun) {
  const sourceId = run.successfulRunSourceCardId;
  if (
    !sourceId ||
    run.attackedServerId !== "hq" ||
    run.successfulRunAccessReplacement !== replacement ||
    run.successfulRunEffectTargetServerId !== "hq" ||
    !isPlayedRunnerPrepSource(state, sourceId)
  )
    throw Error("hq_operation_review_source_unbound");
  const definition = definitionFor(state, sourceId);
  const binding = onPlayAbilityBindingForDefinition(definition);
  if (
    definition.id !== run.successfulRunSourceDefinitionId ||
    !binding?.ability.effects.some(
      (e) =>
        e.kind === "make_run" &&
        e.target.kind === "central_server" &&
        e.target.server === "hq" &&
        e.successfulRunAccessReplacement === replacement,
    )
  )
    throw Error("hq_operation_review_effect_unbound");
  return { sourceId, definition };
}
function optionsFor(
  state: GameState,
  hq: readonly CardInstanceId[],
  credits: number,
): ChoiceRequest["options"] {
  const mayTrash = runnerMayTrashCorpCards(state);
  return hq.map((id, index) => {
    const definition = definitionFor(state, id);
    const operation = definition.type === "operation";
    return {
      id: `hq_review_${index + 1}`,
      label: definition.title,
      publicLabel: "Handkarte",
      value: id,
      selectable: mayTrash && operation && credits > 0,
      ...(mayTrash && operation ? { metadata: { creditCost: 1 } } : {}),
    };
  });
}
function maxSelections(options: ChoiceRequest["options"], credits: number) {
  return Math.min(credits, options.filter((o) => o.selectable).length);
}

export function startSuccessfulRunHqOperationReview(
  host: HqOperationReviewHost,
  run: ActiveRun,
  action?: LegalAction,
) {
  const { state } = host;
  const { sourceId, definition } = sourceBinding(state, run);
  if (state.pendingChoice || run.breach || run.accessedCardId)
    throw Error("hq_operation_review_window_already_open");
  const hqIds = state.corp.hq.slice();
  const availableCredits = availableRunnerRunCreditsWithoutSupport(
    runDurationPaymentHost(state),
  );
  const options = optionsFor(state, hqIds, availableCredits);
  if (action)
    action.payload = {
      ...action.payload,
      hiddenZoneBarrier: true,
      sourceDefinitionId: definition.id,
      accessReplacement: replacement,
      serverId: "hq",
      hqOperationReviewSource: definition.id,
      hqOperationReviewCount: hqIds.length,
    };
  if (hqIds.length === 0) {
    host.run.finishRun(true, action);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: replacement,
      runFinished: true,
      stateChanged: true,
    };
  }
  state.run = { ...run, phase: "access", successful: true };
  state.timingPoint = "game.checkpoint";
  state.activeSide = "runner";
  state.pendingChoice = {
    choiceId: `hq_operation_review.${run.runId}.${state.stateVersion + 1}`,
    source: SUCCESSFUL_RUN_HQ_OPERATION_REVIEW,
    kind: "select_cards",
    side: "runner",
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definition.id,
    presentationKey: "private_hq_operation_review",
    prompt: "Sieh dir HQ an. Trashe beliebige Operationen für je einen Credit.",
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
    minSelections: 0,
    maxSelections: maxSelections(options, availableCredits),
    privateHqOperationReview: { runId: run.runId, hqIds, availableCredits },
    options,
  };
  return {
    handled: true,
    accessSkipped: true,
    replacementApplied: replacement,
    stateChanged: true,
  };
}

export function resolveSuccessfulRunHqOperationReview(
  host: HqOperationReviewHost,
  action: LegalAction,
  player: PlayerAction,
) {
  const { state } = host;
  const run = state.run;
  const choice = state.pendingChoice;
  const receipt = choice?.privateHqOperationReview;
  const submitted = selectedChoiceIds(player.selectedChoices);
  if (
    !run ||
    !run.successful ||
    run.breach ||
    run.accessedCardId ||
    !choice ||
    !receipt ||
    receipt.runId !== run.runId ||
    state.activeSide !== "runner" ||
    choice.source !== SUCCESSFUL_RUN_HQ_OPERATION_REVIEW ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.choiceId !==
      `hq_operation_review.${run.runId}.${state.stateVersion}` ||
    receipt.hqIds.length !== state.corp.hq.length ||
    receipt.hqIds.some((id, i) => id !== state.corp.hq[i]) ||
    new Set(submitted).size !== submitted.length ||
    !host.trash
  )
    throw Error("hq_operation_review_choice_unbound");
  const { sourceId, definition } = sourceBinding(state, run);
  const pool = runDurationPaymentHost(state);
  const credits = availableRunnerRunCreditsWithoutSupport(pool);
  const options = optionsFor(state, receipt.hqIds, credits);
  if (
    sourceId !== choice.sourceCardInstanceId ||
    definition.id !== choice.sourceCardDefinitionId ||
    credits !== receipt.availableCredits ||
    choice.minSelections !== 0 ||
    choice.maxSelections !== maxSelections(options, credits) ||
    options.length !== choice.options.length ||
    options.some(
      (o, i) =>
        o.id !== choice.options[i]?.id ||
        o.value !== choice.options[i]?.value ||
        o.selectable !== choice.options[i]?.selectable,
    ) ||
    submitted.length > choice.maxSelections
  )
    throw Error("hq_operation_review_terms_changed");
  const ids = submitted.map((id) => {
    const option = options.find((o) => o.id === id && o.selectable);
    if (typeof option?.value !== "string")
      throw Error("hq_operation_review_target_invalid");
    return option.value;
  });
  const payment = spendRunnerRunCredits(pool, ids.length);
  if (!payment.paid) throw Error("hq_operation_review_payment_unavailable");
  delete state.pendingChoice;
  for (const id of ids) host.trash.trashCorpInstalledCardToArchives(id, action);
  if (ids.some((id) => !state.corp.archives.includes(id)))
    throw Error("hq_operation_review_trash_unresolved");
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    sourceDefinitionId: definition.id,
    accessReplacement: replacement,
    serverId: "hq",
    hqOperationReviewSource: definition.id,
    hqOperationReviewTrashed: ids.length,
    hqOperationReviewPaid: ids.length,
  };
  host.run.finishRun(true, action);
}
