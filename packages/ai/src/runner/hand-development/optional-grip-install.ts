import { actionCreditCost } from "../../runtime/action-cost";
import { finiteBreakerDemand, needsWorkshopMaterial } from "./hardware-demand";
import { currentRunnerReserveTradeSelection } from "../../actions/runner-reserve-trade-facts";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  runnerSearchToGripProfiles,
  runnerReserveTradeProfile,
} from "../../runner-canonical-hint-semantics";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { RunnerDevelopmentInstallServices } from "./development-services";
import type { RunnerHandDevelopmentEvaluation } from "./hand-development-evaluation";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

import { reserveRunFollowUp } from "./reserve-run-follow-up";

const source = "runner.draw_then_optional_grip_install";
const captureSource = "runner.trashed_program_reserve";

function captureFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "runner" || choice?.source !== captureSource) return;
  const action = exactCurrentChoiceAction(input, choice);
  const reserve = planningCardByDefinitionId(choice.sourceCardDefinitionId!)
    ?.engine.runnerReserveTrade;
  const sourceCard = input.playerView.own.rig?.find(
    (c) =>
      c.instanceId === choice.sourceCardInstanceId &&
      c.definitionId === choice.sourceCardDefinitionId,
  );
  if (
    !action ||
    !sourceCard?.known ||
    reserve?.timing !== "after_own_installed_program_trash" ||
    choice.side !== "runner" ||
    choice.visibility !== "public" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some((option) => option.id === "decline") ||
    choice.options.some(
      (option) =>
        option.id !== "decline" &&
        (!option.card?.known ||
          option.card.type !== "program" ||
          option.card.instanceId !== option.value ||
          option.id !== `store:${option.card.instanceId}` ||
          !input.playerView.own.heapOrArchives.some(
            (c) =>
              c.known &&
              c.instanceId === option.card!.instanceId &&
              c.definitionId === option.card!.definitionId,
          )),
    )
  )
    throw Error("trashed_program_reserve_choice_unbound");
  return { choice, action, sourceCard };
}

function captureDevelopment(input: AiDecisionInput) {
  const capture = captureFacts(input);
  if (!capture) return;
  const { choice, action, sourceCard } = capture;
  const options = choice.options
    .flatMap((option) => {
      if (option.id === "decline" || !option.card?.known) return [];
      const need = runnerPreparedCardNeed({ input }, option.card);
      return [
        {
          option,
          useful:
            need.currentNeed !== "none" &&
            need.developmentRole !== "duplicate_or_low_value",
          breaker: option.card.subtypes?.includes("icebreaker") === true,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.useful) - Number(a.useful) ||
        Number(b.breaker) - Number(a.breaker) ||
        a.option.id.localeCompare(b.option.id),
    );
  const top = options[0];
  const selected = top?.useful
    ? top.option
    : choice.options.find((o) => o.id === "decline")!;
  return {
    developmentId: `trashed-program-reserve:${choice.choiceId}`,
    targetKind: "capability",
    definitionId: sourceCard.definitionId!,
    phase: "resolve_event_install_choice",
    purposeCode: "resolve_current_reserve_trade",
    assignedDomainPlanIds: [],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    semanticActionTypes: ["choice.resolve"],
    actionIds: [action.actionId],
    priorityClass: "P3",
    value: 1000,
    evidenceCode:
      selected.id === "decline"
        ? "decline_low_value_program_reserve"
        : "store_useful_trashed_program",
    optionalGripInstallChoice: {
      choiceId: choice.choiceId,
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
      sourceCardId: sourceCard.instanceId!,
      selectedOptionIds: [selected.id],
      ...(selected.card?.known
        ? { targetCardInstanceId: selected.card.instanceId }
        : {}),
    },
  } satisfies RunnerDevelopmentSignal;
}

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    (choice?.source !== source &&
      choice?.source !== "runner_start.reserve_trade")
  )
    return;
  const trade = choice.source === "runner_start.reserve_trade";
  if (trade) {
    const profile = runnerReserveTradeProfile(
      AI_HINTS_BY_CARD.get(choice.sourceCardDefinitionId!),
    );
    const action = exactCurrentChoiceAction(input, choice);
    const sell = choice.options.find((o) => o.id === "sell");
    const back = choice.options.find(
      (o) => o.id === "keep" || o.id === "return",
    );
    const target = choice.options[0]?.value;
    const multiTarget =
      planningCardByDefinitionId(choice.sourceCardDefinitionId!)?.engine
        .runnerReserveTrade?.timing === "after_own_installed_program_trash";
    if (
      !profile ||
      !action ||
      (profile.saleCredits === null ? !!sell : !sell) ||
      (profile.decline === "none" ? !!back : back?.id !== profile.decline) ||
      !target ||
      choice.kind !== "select_option" ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1 ||
      !choice.sourceCardInstanceId ||
      choice.visibility !== "public" ||
      (sell &&
        (typeof sell.metadata?.creditAmount !== "number" ||
          sell.metadata.creditAmount < 0)) ||
      choice.options.some(
        (o) =>
          !o.card?.known ||
          !o.card.programReserve ||
          o.card.programReserve.sourceCardId !== choice.sourceCardInstanceId ||
          (!multiTarget && o.value !== target) ||
          o.card.instanceId !== o.value ||
          (o.id !== "sell" &&
            o.id !== back?.id &&
            (!o.runnerInstallAction ||
              o.runnerInstallAction.payload?.cardId !== o.value ||
              o.runnerInstallAction.expiresAtStateVersion !==
                input.playerView.stateVersion)),
      )
    )
      throw Error("reserve_trade_choice_engine_binding_invalid");
    return { choice, action, trade: true, required: false, respectDeferral: true, multiTarget };
  }
  const action = exactCurrentChoiceAction(input, choice);
  const rule =
    choice.sourceCardDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
          .runnerEventLongtail;
  const afterDraw = rule?.kind === "draw_then_optional_grip_install";
  const atStart =
    choice.sourceCardDefinitionId !== undefined &&
    planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
      .uniqueDirectLongtail?.kind === "runner_start_grip_install_then_overload";
  const required = rule?.kind === "install_grip_then_central_run";
  const bundle =
    choice.sourceCardDefinitionId !== undefined &&
    planningCardByDefinitionId(
      choice.sourceCardDefinitionId,
    )?.engine.abilities?.some(
      (ability) =>
        ability.kind === "on_play" &&
        ability.effects.some(
          (effect) => effect.kind === "start_runner_hardware_install_bundle",
        ),
    ) === true;
  if (
    bundle &&
    choice.options.some((option) => option.card?.type !== "hardware")
  )
    throw Error("runner_hardware_install_bundle_choice_invalid");
  if (
    !action ||
    (!afterDraw &&
      !atStart &&
      !required &&
      !bundle &&
      !runnerSearchToGripProfiles(
        AI_HINTS_BY_CARD.get(choice.sourceCardDefinitionId!)?.effects,
      ).some((p) => p.installFoundCard)) ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== (required ? 1 : 0) ||
    choice.maxSelections !== 1 ||
    choice.visibility !== "hidden_info_barrier" ||
    !choice.sourceCardInstanceId ||
    (!afterDraw && !choice.options.length) ||
    choice.options.some(
      (o) =>
        !o.card?.known ||
        !o.runnerInstallAction ||
        o.runnerInstallAction.payload?.cardId !== o.card.instanceId ||
        o.runnerInstallAction.expiresAtStateVersion !==
          input.playerView.stateVersion,
    )
  )
    throw Error("runner_optional_grip_install_engine_binding_invalid");
  return {
    choice,
    action,
    trade: false,
    multiTarget: false,
    required,
    respectDeferral: !afterDraw && !bundle && !required,
  };
}

/** Canonical current choice validation, shared with the memory binding. */
export function isMandatoryGripInstallChoice(input: AiDecisionInput): boolean {
  return facts(input)?.required === true;
}

/** Development re-evaluates the now visible hand, using only actual Engine routes.
 * Decline is an explicit decision when every route has nonpositive utility or
 * requires an unacceptable memory sacrifice. It is never error recovery. */
export function optionalGripInstallDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluateOption: (
    optionId: string,
    memory?: import("../../runtime/runner-program-install-trash-policy").RunnerProgramInstallTrashAssessment,
  ) => readonly RunnerHandDevelopmentEvaluation[],
  assess: RunnerDevelopmentInstallServices["assessCard"],
): RunnerDevelopmentSignal[] {
  const capture = captureDevelopment(input);
  if (capture) {
    if (
      !candidates.some(
        (c) =>
          c.actionId === capture.actionIds[0] &&
          c.semanticActionType === "choice.resolve",
      )
    )
      throw Error("trashed_program_reserve_choice_semantics_missing");
    return [capture];
  }
  const f = facts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("runner_optional_grip_install_semantics_missing");
  const ranked = f.choice.options
    .filter((o) => o.runnerInstallAction)
    .flatMap((option) => {
      const quote = option.runnerInstallAction!;
      if (
        !f.trade &&
        f.respectDeferral &&
        option.card?.subtypes?.includes("chip") &&
        needsWorkshopMaterial(input, 0, option.card.instanceId)
      )
        return [];
      const memory = quote.payload?.runnerProgramTrashBeforeInstall === true;
      const assessment = memory ? assess(input, option.card!) : undefined;
      const provenMemory =
        assessment?.canFreeRequiredMemory &&
        assessment.selectedCandidates.length > 0 &&
        assessment.selectedCandidates.every((c) => c.acceptable) &&
        assessment.memoryFreedBySelectedCandidates >=
          assessment.requiredMemoryToFree
          ? assessment
          : undefined;
      if (memory && !provenMemory && !f.required) return [];
      // A mandatory choice owns the exact current Engine install offer even
      // when no strategically acceptable sacrifice can be projected. Do not
      // claim that capacity has already been freed: the Engine opens the
      // actual memory choice and the existing continuation validates the bound
      // sacrifice against its current options.
      const evaluation = evaluateOption(option.id, provenMemory).find(
        (e) => e.cardInstanceId === option.value,
      );
      if (!evaluation)
        throw Error("runner_optional_grip_install_hand_evaluation_missing");
      if (!evaluation.persistentInstallEvaluation)
        throw Error(
          "runner_optional_grip_install_persistent_evaluation_missing",
        );
      const fit = evaluation.persistentInstallEvaluation.finalInstallFit;
      // Reserved cards and the exact search result can wait. A post-draw
      // offer is evaluated for the current hand at this choice only.
      const followUp =
        f.trade && !memory ? reserveRunFollowUp(input, option.id) : undefined;
      const enablesRun = followUp !== undefined;
      if (
        !enablesRun &&
        !f.required &&
        (fit <= 0 || (f.respectDeferral && evaluation.deferReason !== "none"))
      )
        return [];
      return [
        {
          option,
          enablesRun,
          // One immediate install among several finds. Prioritize a funded
          // breaker pool that can pay for a known path this turn.
          usefulPool:
            !f.trade &&
            f.respectDeferral &&
            option.card?.definitionId &&
            typeof option.metadata?.installPoolCreditCost === "number"
              ? (finiteBreakerDemand(
                  input,
                  option.card.definitionId,
                  option.metadata.installPoolCreditCost,
                )?.useful ?? 0)
              : 0,
          followUp,
          fit,
          cost: actionCreditCost(quote),
          memory,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.enablesRun) - Number(a.enablesRun) ||
        b.usefulPool - a.usefulPool ||
        b.fit - a.fit ||
        Number(a.memory) - Number(b.memory) ||
        a.cost - b.cost ||
        a.option.id.localeCompare(b.option.id),
    );
  let selected = ranked[0]?.option;
  if (f.required && !selected)
    throw Error("required_grip_install_has_no_executable_route");
  if (f.trade) {
    const target = selected?.card ?? f.choice.options[0]!.card!;
    const need = runnerPreparedCardNeed({ input }, target);
    const redundant =
      need.currentNeed === "none" ||
      need.developmentRole === "duplicate_or_low_value";
    const sale = f.choice.options.find((o) => o.id === "sell");
    const decline = f.choice.options.find(
      (o) => o.id === "return" || o.id === "keep",
    );
    // A compulsory trade must settle now. A productive installation beats
    // selling a needed card. Only optional trades can defer that investment.
    if (!selected || (!f.multiTarget && redundant && !ranked[0]?.enablesRun)) {
      if (sale && (!decline || (redundant && sale.metadata!.creditAmount! > 0)))
        selected = sale;
      else if (decline) selected = decline;
      else throw Error("reserve_trade_settlement_missing");
    }
  }
  return [
    {
      developmentId: `optional-grip-install:${f.choice.choiceId}`,
      targetKind: "capability",
      definitionId: f.choice.sourceCardDefinitionId!,
      phase: "resolve_event_install_choice",
      purposeCode: f.trade
        ? "resolve_current_reserve_trade"
        : "resolve_current_optional_grip_install",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [f.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode: f.trade
        ? (ranked[0]?.followUp ?? `reserve_trade_${selected!.id}`)
        : selected
          ? "postdraw_current_hand_install"
          : "postdraw_no_productive_install",
      optionalGripInstallChoice: {
        choiceId: f.choice.choiceId,
        actionId: f.action.actionId,
        stateVersion: input.playerView.stateVersion,
        sourceCardId: f.choice.sourceCardInstanceId!,
        selectedOptionIds: selected ? [selected.id] : [],
        ...(selected
          ? { targetCardInstanceId: selected.card!.instanceId }
          : {}),
      },
    },
  ];
}

/** Prices the already selected Development option; makes no new choice. */
export function boundOptionalGripInstallProjection(
  input: AiDecisionInput,
  action: LegalAction,
  state: unknown,
) {
  const choice = input.playerView.pendingChoice;
  if (
    choice?.source !== "runner_start.reserve_trade" &&
    choice?.source !== source &&
    choice?.source !== captureSource
  )
    return;
  const development = state as DevelopmentState | undefined;
  const binding = development?.signal?.optionalGripInstallChoice;
  if (
    development?.kind !== "development" ||
    !binding ||
    binding.actionId !== action.actionId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.choiceId !== choice.choiceId
  )
    throw Error("reserve_trade_projection_development_binding_missing");
  if (choice.source === captureSource) {
    if (
      !captureFacts(input) ||
      binding.selectedOptionIds.length !== 1 ||
      !choice.options.some((o) => o.id === binding.selectedOptionIds[0])
    )
      throw Error("trashed_program_reserve_projection_unbound");
    return {
      liquidCreditCost: 0,
      runnerCreditGain: 0,
      boundaryKind: "engine_continuation" as const,
      immediateOutcomeCodes: [
        binding.selectedOptionIds[0] === "decline"
          ? "trashed_program_reserve_declined"
          : "trashed_program_reserve_selected",
      ],
    };
  }
  if (choice.source === source) {
    if (binding.selectedOptionIds.length > 1)
      throw Error("optional_install_projection_multiple_targets");
    const option = binding.selectedOptionIds.length
      ? choice.options.find((o) => o.id === binding.selectedOptionIds[0])
      : undefined;
    if (
      binding.selectedOptionIds.length &&
      (!option?.runnerInstallAction ||
        option.card?.instanceId !== binding.targetCardInstanceId ||
        !Number.isSafeInteger(option.metadata?.installPoolCreditCost) ||
        option.metadata!.installPoolCreditCost! < 0)
    )
      throw Error("optional_install_projection_quote_missing");
    return {
      liquidCreditCost: option ? option.metadata!.installPoolCreditCost! : 0,
      runnerCreditGain: 0,
      boundaryKind: "engine_continuation" as const,
      immediateOutcomeCodes: [
        option
          ? "optional_grip_install_selected"
          : "optional_grip_install_declined",
      ],
    };
  }
  const selection = currentRunnerReserveTradeSelection(
    input,
    action,
    binding.selectedOptionIds,
  )!;
  return {
    liquidCreditCost: selection.poolCost,
    runnerCreditGain: selection.gain,
    handCountDelta: selection.kind === "return" ? 1 : 0,
    boundaryKind: "engine_continuation" as const,
    immediateOutcomeCodes: [`reserve_trade_${selection.kind}`],
  };
}

export function selectedOptionalGripInstall(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input) ?? captureFacts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.optionalGripInstallChoice;
  if (
    !f ||
    current?.kind !== "development" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceCardId !== f.choice.sourceCardInstanceId ||
    !current.signal.actionIds.includes(action.actionId) ||
    binding.selectedOptionIds.length > 1 ||
    (binding.selectedOptionIds.length < f.choice.minSelections) ||
    binding.selectedOptionIds.some(
      (id) => !f.choice.options.some((o) => o.id === id),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current optional install to the Development executor and its exact post-draw Engine choice.",
    );
  return binding.selectedOptionIds;
}
