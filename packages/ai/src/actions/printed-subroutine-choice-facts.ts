import {
  isCardDefinitionId,
  isRunId,
  type AiDecisionInput,
  type ChoiceOption,
  type LegalAction,
  type SubroutineDefinition,
} from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { traceCorpBaseStrength } from "@netgrid/engine";
import { sanitizeVisibleEffectiveSubroutine } from "./visible-effective-ice-run-quote";
import { sanitizePrintedModeOutcomeQuote } from "./printed-subroutine-mode-outcome-facts";
import { printedModeFollowupMatchesView } from "./printed-mode-followup-binding";
import { printedModeTraceResponsesMatchView } from "./printed-mode-trace-response-binding";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../runtime/plan-bound-choice-contract";

type Quote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
const allowed = new Set([
  "schemaVersion",
  "choiceId",
  "optionId",
  "stateVersion",
  "runId",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "subroutineIndex",
  "costs",
  "subroutine",
  "runnerCanPay",
  "encounterRemainingSubroutineIds",
  "fixedTagsOnAutomaticSuccess",
  "runnerHasTraceStartFailureResponse",
  "outcomeQuote",
]);
const natural = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Positive DTO boundary: only the Engine's small public option fact is retained. */
export function sanitizeSubroutineModeQuote(value: unknown): Quote | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const q = value as Record<string, unknown>;
  const effect = sanitizeVisibleEffectiveSubroutine(q.subroutine, 1);
  const outcomeQuote =
    q.outcomeQuote === undefined
      ? undefined
      : sanitizePrintedModeOutcomeQuote(q.outcomeQuote);
  if (
    Object.keys(q).some((key) => !allowed.has(key)) ||
    q.schemaVersion !== 1 ||
    ![q.choiceId, q.optionId, q.sourceCardInstanceId].every(
      (value) => typeof value === "string" && value.length > 0,
    ) ||
    !natural(q.stateVersion) ||
    !natural(q.subroutineIndex) ||
    !isRunId(q.runId) ||
    !isCardDefinitionId(q.sourceDefinitionId) ||
    !Array.isArray(q.costs) ||
    q.costs.length > 1 ||
    !q.costs.every(
      (cost) =>
        cost &&
        typeof cost === "object" &&
        Object.keys(cost).length === 2 &&
        cost.kind === "enter_maintenance" &&
        cost.amount === 1,
    ) ||
    !effect ||
    ![
      "runner_lose_credits",
      "runner_lose_actions",
      "end_the_run",
      "initiate_trace",
      "end_the_run_unless_runner_pays",
    ].includes(effect.type) ||
    (q.runnerCanPay !== undefined && typeof q.runnerCanPay !== "boolean") ||
    (q.encounterRemainingSubroutineIds !== undefined &&
      (!Array.isArray(q.encounterRemainingSubroutineIds) ||
        q.encounterRemainingSubroutineIds.some(
          (id) => typeof id !== "string" || id.length === 0,
        ) ||
        new Set(q.encounterRemainingSubroutineIds).size !==
          q.encounterRemainingSubroutineIds.length)) ||
    (q.fixedTagsOnAutomaticSuccess !== undefined &&
      (!natural(q.fixedTagsOnAutomaticSuccess) ||
        q.fixedTagsOnAutomaticSuccess === 0)) ||
    (q.runnerHasTraceStartFailureResponse !== undefined &&
      typeof q.runnerHasTraceStartFailureResponse !== "boolean") ||
    (q.outcomeQuote !== undefined && outcomeQuote === undefined)
  )
    return undefined;
  if (
    outcomeQuote &&
    (effect.type === "runner_lose_actions"
      ? !natural(outcomeQuote.runnerActionsLost)
      : outcomeQuote.runnerActionsLost !== undefined)
  )
    return undefined;
  if (
    outcomeQuote?.trace &&
    (effect.type !== "initiate_trace" ||
      outcomeQuote.trace.corpBaseStrength !==
        traceCorpBaseStrength({
          traceLimit: effect.traceLimit!,
          traceRulesProfile: outcomeQuote.trace.profile,
        }) ||
      (outcomeQuote.trace.guaranteedSuccessBid !== undefined &&
        q.runnerHasTraceStartFailureResponse !== false))
  )
    return undefined;
  if (
    outcomeQuote?.trace &&
    (outcomeQuote.trace.automaticSuccess !==
      (q.fixedTagsOnAutomaticSuccess !== undefined) ||
      (outcomeQuote.trace.automaticSuccess &&
        effect.traceSuccessEffect?.type === "add_tags_and_lose_credits" &&
        effect.traceSuccessEffect.tagAmount +
          outcomeQuote.trace.automaticAdditionalTags !==
          q.fixedTagsOnAutomaticSuccess))
  )
    return undefined;
  return {
    schemaVersion: 1,
    choiceId: q.choiceId as string,
    optionId: q.optionId as string,
    stateVersion: q.stateVersion,
    runId: q.runId,
    sourceCardInstanceId: q.sourceCardInstanceId as string,
    sourceDefinitionId: q.sourceDefinitionId,
    subroutineIndex: q.subroutineIndex,
    costs: q.costs.map(() => ({ kind: "enter_maintenance", amount: 1 })),
    subroutine: effect,
    ...(outcomeQuote ? { outcomeQuote } : {}),
    ...(typeof q.runnerCanPay === "boolean"
      ? { runnerCanPay: q.runnerCanPay }
      : {}),
    ...(Array.isArray(q.encounterRemainingSubroutineIds)
      ? {
          encounterRemainingSubroutineIds: [
            ...q.encounterRemainingSubroutineIds,
          ] as string[],
        }
      : {}),
    ...(typeof q.fixedTagsOnAutomaticSuccess === "number"
      ? { fixedTagsOnAutomaticSuccess: q.fixedTagsOnAutomaticSuccess }
      : {}),
    ...(typeof q.runnerHasTraceStartFailureResponse === "boolean"
      ? {
          runnerHasTraceStartFailureResponse:
            q.runnerHasTraceStartFailureResponse,
        }
      : {}),
  };
}

function effectKey(
  effect: Pick<
    SubroutineDefinition,
    "id" | "type" | "amount" | "traceLimit" | "traceSuccessEffect"
  >,
) {
  return JSON.stringify([
    effect.id,
    effect.type,
    effect.amount,
    effect.traceLimit,
    effect.traceSuccessEffect,
  ]);
}

/** Validates bindings and native facts; it does not select or value a mode. */
export function printedSubroutineChoiceFacts(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
) {
  const phase =
    choice.source === "printed_subroutine.mode"
      ? "mode"
      : choice.source === "printed_subroutine.payment"
        ? "payment"
        : undefined;
  const run = input.playerView.run;
  const fail = (reason: string): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      `Resolve the current printed-subroutine choice from its Engine binding: ${reason}`,
    );
  };
  if (
    !phase ||
    choice.side !== input.side ||
    input.playerView.activeSide !== input.side ||
    input.side !== (phase === "mode" ? "corp" : "runner") ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !run ||
    run.phase !== "encounter_ice"
  )
    fail("side, timing, cardinality or LegalAction");
  const options = choice.options.flatMap((option) => {
    if (
      phase === "payment" &&
      option.id === "end_run" &&
      option.value === false &&
      option.selectable !== false &&
      !option.subroutineModeQuote
    )
      return [];
    const q = sanitizeSubroutineModeQuote(option.subroutineModeQuote);
    if (
      !q ||
      q.choiceId !== choice.choiceId ||
      q.optionId !== option.id ||
      q.stateVersion !== input.playerView.stateVersion ||
      q.runId !== run!.runId ||
      q.sourceCardInstanceId !== run!.encounteredIce?.instanceId ||
      q.sourceCardInstanceId !== choice.sourceCardInstanceId ||
      q.sourceDefinitionId !== choice.sourceCardDefinitionId
    )
      fail("quote id, source or version");
    return [{ option, quote: q! }];
  });
  const first = options[0]?.quote;
  if (
    !first ||
    options.some(
      ({ quote }) =>
        quote.sourceCardInstanceId !== first.sourceCardInstanceId ||
        quote.sourceDefinitionId !== first.sourceDefinitionId ||
        quote.subroutineIndex !== first.subroutineIndex,
    )
  )
    fail("unique subroutine origin");
  const locations = input.playerView.servers.flatMap((server) =>
    server.ice
      .filter((ice) => ice.instanceId === first!.sourceCardInstanceId)
      .map((ice) => ({ serverId: server.id, ice })),
  );
  const source = locations.length === 1 ? locations[0] : undefined;
  if (
    !source ||
    source.serverId !== run!.attackedServerId ||
    source.ice.known !== true ||
    source.ice.type !== "ice" ||
    source.ice.definitionId !== first!.sourceDefinitionId ||
    source.ice.controller !== "corp"
  )
    fail("known installed encounter source");
  if (phase === "mode") {
    const sub =
      source!.ice.effectiveRunQuote?.subroutines[first!.subroutineIndex];
    const modes = sub?.type === "choose_mode" ? sub.modes : undefined;
    if (
      source!.ice.rezzed !== true ||
      source!.ice.maintenance === true ||
      !modes ||
      modes.length !== options.length ||
      options.some(({ option, quote }) => {
        const mode = modes.find((mode) => mode.id === option.id);
        return (
          !mode ||
          quote.encounterRemainingSubroutineIds !== undefined ||
          option.value !== option.id ||
          option.selectable === false ||
          !quote.outcomeQuote ||
          !printedModeFollowupMatchesView(input, quote) ||
          !printedModeTraceResponsesMatchView(input, quote) ||
          (quote.outcomeQuote.trace !== undefined &&
            quote.outcomeQuote.trace.profile !==
              input.playerView.traceRulesProfile) ||
          quote.outcomeQuote.sourceMaintenance !== (quote.costs.length === 1) ||
          (quote.subroutine.type === "initiate_trace") !==
            !!quote.outcomeQuote.trace ||
          JSON.stringify(
            quote.outcomeQuote.followingIce.map((ice) => ice.instanceId),
          ) !==
            JSON.stringify(
              input.playerView.servers
                .find((server) => server.id === source!.serverId)!
                .ice.slice(
                  0,
                  input.playerView.servers
                    .find((server) => server.id === source!.serverId)!
                    .ice.findIndex(
                      (ice) => ice.instanceId === first!.sourceCardInstanceId,
                    ),
                )
                .filter((ice) => ice.rezzed && !ice.maintenance)
                .map((ice) => ice.instanceId),
            ) ||
          JSON.stringify(mode.costs) !== JSON.stringify(quote.costs) ||
          effectKey(mode.subroutine) !== effectKey(quote.subroutine)
        );
      })
    )
      fail("exact operational mode set");
  } else {
    const q = first!;
    const printed = planningCardFactsByDefinitionId(q.sourceDefinitionId)
      ?.subroutines?.[q.subroutineIndex];
    if (
      options.length !== 1 ||
      choice.options.length !== 2 ||
      options[0]!.option.id !== "pay" ||
      options[0]!.option.value !== true ||
      !choice.options.some(
        (option) =>
          option.id === "end_run" &&
          option.value === false &&
          option.selectable !== false,
      ) ||
      q.costs.length !== 0 ||
      q.subroutine.type !== "end_the_run_unless_runner_pays" ||
      !natural(q.subroutine.amount) ||
      q.subroutine.amount === 0 ||
      typeof q.runnerCanPay !== "boolean" ||
      !Array.isArray(q.encounterRemainingSubroutineIds) ||
      !source!.ice.effectiveRunQuote ||
      !run!.encounteredIce?.effectiveRunQuote ||
      q.encounterRemainingSubroutineIds.some(
        (id) =>
          !source!.ice.effectiveRunQuote!.subroutines.some(
            (subroutine) => subroutine.id === id,
          ) ||
          !run!.encounteredIce!.effectiveRunQuote!.subroutines.some(
            (subroutine) => subroutine.id === id,
          ),
      ) ||
      (options[0]!.option.selectable !== false) !== q.runnerCanPay ||
      options[0]!.option.metadata?.creditCost !== q.subroutine.amount ||
      printed?.type !== "choose_mode" ||
      !printed.modes?.some(
        (mode) => effectKey(mode.subroutine) === effectKey(q.subroutine),
      )
    )
      fail("committed exact pay-or-end effect");
  }
  return {
    phase: phase!,
    runId: first!.runId,
    sourceCardInstanceId: first!.sourceCardInstanceId,
    sourceDefinitionId: first!.sourceDefinitionId,
    subroutineIndex: first!.subroutineIndex,
    serverId: source!.serverId,
    options,
  };
}
