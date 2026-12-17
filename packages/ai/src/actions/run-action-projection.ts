import { visibleInstalledRunnerCreditAdvance } from "./installed-run-advance-facts";
import { validateRunEncounterProjectionQuote } from "./run-encounter-projection-facts";
import { boundMakeRunEffect } from "./bound-make-run-effect";
import {
  canonicalCapabilityId,
  isCorpRunRezSurchargeDefinition,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { runnerPrefersSuccessfulRunCredits } from "../run-analysis/successful-run-credit-payoff";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { isCardDefinitionId, isRemoteServerId } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../card-definition-id-input";
import { type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";
import { createAiHintsByCard, type AiCardHint } from "../ai-hints";
import type {
  EvaluateRunnerRunTargetsParams,
  RunActionProjection,
  RunnerRunActionSourceKind,
  RunnerRunActionStructure,
  RunnerRunTargetKind,
} from "../run-analysis/runner-run-target-types";

const AI_HINTS_BY_CARD = createAiHintsByCard();

/** Whether ordinary central access already covers the publicly counted stock. */
export function runnerBasicCentralAccessCoversStoredCards(
  view: AiDecisionInput["playerView"],
  server: "hq" | "rd",
): boolean {
  const count =
    server === "hq" ? view.opponent.handCount : view.opponent.deckCount;
  // R&D's ordinary single access already covers a pile of at most one.
  // This bound needs no forecast of later draws or unquoted R&D modifiers.
  const depth = server === "hq" ? 1 + (view.own.runnerHqAccessBonus ?? 0) : 1;
  return Number.isSafeInteger(count) && count >= 0 && count <= depth;
}

/** This is an opportunity to search, never knowledge of the hidden stack. */
export function hasHardwareSearchOpportunity(
  input: AiDecisionInput,
  projection: RunActionProjection,
) {
  const limit = projection.successfulRunHardwareInstallMaxCost;
  return (
    limit !== undefined &&
    Number.isSafeInteger(limit) &&
    limit >= 0 &&
    input.playerView.own.stackOrRdCount > 0
  );
}

export function runnerRunProjectionPreservesNormalAccess(
  input: AiDecisionInput,
  projection: RunActionProjection,
): boolean {
  if (projection.accessReplacement === "optional_runner_gain_credits") {
    const server = projection.targetServerId,
      amount = projection.successfulRunRunnerCreditGain;
    if (
      (server !== "hq" && server !== "rd") ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((a) => a.type),
        unresolvedActionIds: [projection.actionId],
        owner: "action_semantics",
        removalCondition:
          "The optional successful-run credit alternative requires its exact central target and positive canonical amount.",
      });
    return !runnerPrefersSuccessfulRunCredits(input, server, amount);
  }
  return (
    projection.accessReplacement === undefined ||
    (projection.accessReplacement === "corp_lose_credits" &&
      projection.accessReplacementRequiresCorpCredits === true &&
      input.playerView.opponent.credits <= 0)
  );
}

export function runnerCentralPileShuntDestination(
  input: AiDecisionInput,
  physicalServerId: string,
): "hq" | "rd" | undefined {
  for (const card of input.playerView.own.rig ?? []) {
    if (card.definitionId === undefined || !card.known || !card.rezzed || card.maintenance) continue;
    const shunt = planningCardByDefinitionId(card.definitionId)?.engine.runnerCentralPileShunt;
    if (shunt?.from === physicalServerId) return shunt.to;
  }
  return undefined;
}

export type InternalRunActionProjection = RunActionProjection & {
  action: LegalAction;
};

export function projectRunnerRunActions(
  params: EvaluateRunnerRunTargetsParams,
): RunActionProjection[] {
  return projectInternalRunnerRunActions(params).map((projection) =>
    publicRunActionProjection(projection),
  );
}

export function projectInternalRunnerRunActions(
  params: EvaluateRunnerRunTargetsParams,
): InternalRunActionProjection[] {
  const candidatesByActionId = new Map(
    (params.actionCandidates ?? []).map((candidate) => [
      candidate.actionId,
      candidate,
    ]),
  );
  const projections: InternalRunActionProjection[] = [];
  const currentInstalledAdvance = visibleInstalledRunnerCreditAdvance(
    params.input,
  );
  for (const action of params.input.legalActions) {
    if (
      action.side !== "runner" ||
      (action.type === "start_run" &&
        action.payload?.scoredRunStartTollForecastUnpayable === true)
    )
      continue;
    const candidate = candidatesByActionId.get(action.actionId);
    const sourceCardId = sourceCardIdForRunAction(
      params.input,
      action,
      candidate,
    );
    const hint = sourceCardId ? AI_HINTS_BY_CARD.get(sourceCardId) : undefined;
    const signals = runActionSignals(action, candidate, hint);
    if (!runActionRelevant(action, signals)) continue;
    const sourceKind = runActionSourceKind(
      params.input,
      action,
      candidate,
      sourceCardId,
      hint,
    );
    const structure = runActionStructure(action, signals);
    const targetServerIds = targetServerIdsForRunAction(
      params.input,
      action,
      candidate,
      signals,
    );
    const spendLimit = runSpendLimitForAction(action);
    const temporaryRunCredits =
      numberPayloadValue(action, ["runTemporaryCredits"]) ?? 0;
    const postRunSelfDamage =
      numberPayloadValue(action, ["afterRunUnpreventableCoreDamage"]) ?? 0;
    const runTraceLinkBonus = numberPayloadValue(action, ["runTraceLinkBonus"]);
    const runnerCreditGainOnCorpRez = numberPayloadValue(action, [
      "runnerCreditGainOnCorpRez",
    ]);
    const capabilityKey = stringPayloadValue(
      action,
      "cardImplementationAbilityKey",
    );
    const successfulRunCapability = capabilityKey
      ? hint?.actionCapabilitySemantics?.find(
          (entry) => entry.capabilityKey === capabilityKey,
        )
      : undefined;
    const successfulRunEffects = successfulRunCapability?.effects ?? [];
    const makeRun = boundMakeRunEffect(params.input, action, sourceCardId);
    const repayment = makeRun?.runnerCreditRepaymentAtRunEnd;
    const quotedAdvance = numberPayloadValue(action, ["gainCreditsAmount"]);
    const eventRepayment =
      repayment &&
      action.type === "play_event" &&
      Number.isSafeInteger(repayment.credits) &&
      repayment.credits > 0 &&
      Number.isSafeInteger(repayment.unpreventableMeatDamage) &&
      repayment.unpreventableMeatDamage >= 0 &&
      action.payload?.runnerRunRepaymentDue === repayment.credits &&
      action.payload.runnerRunRepaymentMeatDamage ===
        repayment.unpreventableMeatDamage &&
      quotedAdvance === repayment.credits
        ? {
            advance: quotedAdvance,
            due: repayment.credits,
            meatDamage: repayment.unpreventableMeatDamage,
          }
        : undefined;
    const installedAdvance =
      action.type === "start_run" || makeRun
        ? currentInstalledAdvance
        : undefined;
    const runRepayment =
      eventRepayment || installedAdvance
        ? {
            advance:
              (eventRepayment?.advance ?? 0) + (installedAdvance?.advance ?? 0),
            due: (eventRepayment?.due ?? 0) + (installedAdvance?.due ?? 0),
            meatDamage:
              (eventRepayment?.meatDamage ?? 0) +
              (installedAdvance?.meatDamage ?? 0),
          }
        : undefined;
    const crew =
      makeRun?.cyberpunkBreach && makeRun.target.kind === "central_server"
        ? {
            server: makeRun.target.server,
            extraAccess: countVisibleCyberpunkCrew(
              params.input,
              makeRun.cyberpunkBreach.accessSubtype,
            ),
            soloTrashes: countVisibleCyberpunkCrew(params.input, "solo"),
          }
        : undefined;
    const crewPayout = makeRun?.crewOccurrencePayout;
    const crewOccurrenceCredits =
      crewPayout &&
      Number.isSafeInteger(crewPayout.creditsPerResource) &&
      crewPayout.creditsPerResource > 0
        ? crewPayout.creditsPerResource *
          countVisibleCyberpunkCrew(
            params.input,
            crewPayout.eligibleResourceSubtypes,
          )
        : 0;
    const conditionalAccessBonus =
      conditionalRunAccessBonus(successfulRunEffects);
    const encounterIceBaseStrengthZeroSubtype =
      action.runEncounterProjectionQuote
        ?.encounterIceBaseStrengthZeroSubtype !== undefined
        ? validateRunEncounterProjectionQuote(action)
            ?.encounterIceBaseStrengthZeroSubtype
        : undefined;

    const encounterIceStrengthDelta = boundRunEncounterStrengthDelta(
      params.input,
      action,
      successfulRunEffects,
      sourceCardId,
    );

    const successfulRunSelfTags = makeRun?.successfulRunRunnerTagGain ??
      (makeRun?.successfulRunArchiveService && params.input.playerView.opponent.discardCount === 0
        ? makeRun.successfulRunArchiveService.runnerTagAmount : 0);
    const successfulRunRunnerCreditGain =
      makeRun?.successfulRunRunnerCreditGain;
    const successfulRunRunnerCreditGainRequiresOpponentCredits =
      successfulRunRunnerCreditGain !== undefined &&
      makeRun?.successfulRunRequiresCorpCredits === true;
    const damagePreventionPool = numberPayloadValue(action, [
      "damagePreventionPool",
    ]);
    const corpRezCostSurcharge = corpRezCostSurchargeForRunAction(action);
    const accessReplacement = sourceCardId && action.payload?.runnerAbility === "strength_marker_central_run" &&
      planningCardByDefinitionId(sourceCardId)?.engine.runnerUtilityLongtail?.kind === "central_run_strength_marker_access_ice_install"
      ? { accessReplacement: "accessed_ice_installation_no_steal_or_trash" }
      : runAccessReplacement(action, makeRun);
    const accessReplacementLookCount =
      makeRun?.successfulRunPrivateLookCount ??
      numberPayloadValue(action, ["successfulRunPrivateLookCount"]);
    const storedAccessTrashRun = sourceCardId !== undefined &&
      action.payload?.runnerAbility === "spend_stored_access_trash_run" &&
      planningCardByDefinitionId(sourceCardId)?.engine.runnerUtilityLongtail?.kind === "central_stored_access_trash_and_grip_redraw";
    const storedAccessTrashAvailable = storedAccessTrashRun && action.payload?.storedAccessTrashPermittedAtStart === true;
    const nativeAccessSignals = accessPayoffSignalsForRunAction(action, candidate, hint, signals);
    const baseProjection = {
      action,
      actionId: action.actionId,
      actionType: action.type,
      sourceKind,
      ...(sourceCardId ? { sourceCardId } : {}),
      structure,
      accessPayoffSignals: uniqueStrings([
        ...(storedAccessTrashRun && !storedAccessTrashAvailable
          ? nativeAccessSignals.filter(signal=>!/free[^a-z]*trash|access[^a-z]*trash/i.test(signal))
          : nativeAccessSignals),
        ...(storedAccessTrashAvailable && (action.payload?.serverId==="hq" || action.payload?.serverId==="rd")
          ? [`free_trash:${action.payload.serverId}:current_stored_card`] : []),
        ...(makeRun?.successfulRunAccessReplacement ===
        "private_hq_operation_review"
          ? ["access.hq_info"]
          : []),
        ...(crew && crew.extraAccess > 0
          ? [`multiaccess:${crew.server}:live_cyberpunk_crew`]
          : []),
        ...(crew && crew.soloTrashes > 0
          ? [`free_trash:${crew.server}:live_cyberpunk_crew`]
          : []),
      ]),
      ...accessReplacement,
      ...(makeRun?.accessCount !== undefined || (crew?.extraAccess ?? 0) > 0
        ? {
            baseAccessDepth:
              (makeRun?.accessCount ?? 1) + (crew?.extraAccess ?? 0),
          }
        : {}),
      ...(crew ? { cyberpunkBreachProjection: crew } : {}),
      ...(crewOccurrenceCredits > 0 ? { crewOccurrenceCredits } : {}),
      ...(accessReplacementLookCount !== undefined
        ? { accessReplacementLookCount }
        : {}),
      constraintSignals: constraintSignalsForRunAction(action, candidate),
      riskSignals: riskSignalsForRunAction(
        candidate,
        hint,
        successfulRunSelfTags,
      ),
      ...(successfulRunSelfTags > 0 ? { successfulRunSelfTags } : {}),
      ...(temporaryRunCredits > 0 ? { temporaryRunCredits } : {}),
      ...(postRunSelfDamage > 0 ? { postRunSelfDamage } : {}),
      ...(runRepayment ? { runRepayment } : {}),
      ...(eventRepayment ? { runRepaymentFromOfferedEvent: true } : {}),
      ...(runTraceLinkBonus !== undefined ? { runTraceLinkBonus } : {}),
      ...(corpRezCostSurcharge ? { corpRezCostSurcharge } : {}),
      ...(runnerCreditGainOnCorpRez !== undefined
        ? { runnerCreditGainOnCorpRez }
        : {}),
      ...(makeRun?.successfulRunHardwareInstallMaxCost !== undefined
        ? {
            successfulRunHardwareInstallMaxCost:
              makeRun.successfulRunHardwareInstallMaxCost,
          }
        : {}),
      ...(makeRun?.successfulRunArchiveService
        ? { successfulRunArchiveService:makeRun.successfulRunArchiveService }
        : {}),
      ...(makeRun?.successfulRunBeforeAccessCreditGain !== undefined
        ? {
            successfulRunBeforeAccessCreditGain:
              makeRun.successfulRunBeforeAccessCreditGain,
          }
        : {}),
      ...(successfulRunRunnerCreditGain !== undefined
        ? {
            successfulRunRunnerCreditGain,
            successfulRunRunnerCreditGainRequiresOpponentCredits,
          }
        : {}),
      ...(encounterIceStrengthDelta !== undefined
        ? { encounterIceStrengthDelta }
        : {}),
      ...(encounterIceBaseStrengthZeroSubtype
        ? { encounterIceBaseStrengthZeroSubtype }
        : {}),
      ...(encounterIceStrengthDelta !== undefined &&
      action.runEncounterProjectionQuote?.ignoreApSubroutinesAndNetCoreDamage
        ? { ignoreApSubroutinesAndNetCoreDamage: true as const }
        : {}),
      ...(damagePreventionPool !== undefined ? { damagePreventionPool } : {}),
      ...(conditionalAccessBonus ? { conditionalAccessBonus } : {}),
      ...(booleanPayloadValue(action, "eventApproachIceExposeBeforeRez")
        ? { eventApproachIceExposeBeforeRez: true }
        : {}),
      ...(spendLimit !== undefined ? { spendLimit } : {}),
      noNoisyBreakers: noNoisyBreakersForRunAction(action),
      bypassFirstIce: bypassFirstIceForRunAction(action),
      ...(makeRun?.lockChosenIceRezForRun === true &&
      typeof action.payload?.runRezLockTargetPosition === "number" &&
      Number.isSafeInteger(action.payload.runRezLockTargetPosition) &&
      action.payload.runRezLockTargetPosition >= 1 &&
      action.executionParameters?.targetIceIndex ===
        action.payload.runRezLockTargetPosition - 1
        ? { rezLockTargetPosition: action.payload.runRezLockTargetPosition }
        : {}),
    } satisfies Omit<
      InternalRunActionProjection,
      "targetServerId" | "targetKind" | "projectionStatus" | "evidence"
    >;
    const baseEvidence = runActionProjectionEvidence(baseProjection);
    if (targetServerIds.length === 0) {
      projections.push({
        ...baseProjection,
        projectionStatus: "missing_target_options",
        evidence: [
          ...baseEvidence,
          "run_action_projection_missing_target_options:true",
        ],
      });
      continue;
    }
    for (const targetServerId of targetServerIds) {
      const targetKind = targetKindForServerId(targetServerId);
      if (!targetKind) continue;
      const printedAccessServer = accessServerIdForRunAction(action, signals, targetServerId);
      const accessServerId = printedAccessServer ??
        (action.type === "start_run" && action.source === "basic_action" && !action.abilityRef
          ? runnerCentralPileShuntDestination(params.input, targetServerId)
          : undefined);
      const accessKind = accessServerId
        ? targetKindForServerId(accessServerId)
        : undefined;
      const accessOverride =
        accessServerId !== undefined &&
        accessKind !== undefined &&
        accessServerId !== targetServerId
          ? { serverId: accessServerId, kind: accessKind }
          : undefined;
      projections.push({
        ...baseProjection,
        targetServerId,
        targetKind,
        ...(accessOverride ? { accessServerId: accessOverride.serverId } : {}),
        projectionStatus: "concrete_target",
        evidence: [
          ...baseEvidence,
          `run_action_projection_target:${targetServerId}`,
          `run_action_projection_target_kind:${targetKind}`,
          ...(accessOverride
            ? [
                `run_action_projection_access_server:${accessOverride.serverId}`,
                `run_action_projection_access_target_kind:${accessOverride.kind}`,
              ]
            : []),
        ],
      });
    }
  }
  return dedupeRunActionProjections(projections);
}

export function publicRunActionProjection(
  projection: InternalRunActionProjection,
): RunActionProjection {
  const { action: _action, ...publicProjection } = projection;
  return publicProjection;
}

function dedupeRunActionProjections(
  projections: readonly InternalRunActionProjection[],
): InternalRunActionProjection[] {
  const byKey = new Map<string, InternalRunActionProjection>();
  for (const projection of projections) {
    const key = [
      projection.actionId,
      projection.targetServerId ?? "missing",
      projection.accessServerId ?? projection.targetServerId ?? "missing",
    ].join(":");
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, projection);
      continue;
    }
    byKey.set(key, {
      ...existing,
      evidence: uniqueStrings([...existing.evidence, ...projection.evidence]),
      accessPayoffSignals: uniqueStrings([
        ...existing.accessPayoffSignals,
        ...projection.accessPayoffSignals,
      ]),
      constraintSignals: uniqueStrings([
        ...existing.constraintSignals,
        ...projection.constraintSignals,
      ]),
      riskSignals: uniqueStrings([
        ...existing.riskSignals,
        ...projection.riskSignals,
      ]),
    });
  }
  return [...byKey.values()];
}

function runActionProjectionEvidence(
  projection: Omit<
    InternalRunActionProjection,
    "targetServerId" | "targetKind" | "projectionStatus" | "evidence"
  >,
): string[] {
  return [
    "run_action_projection:side_safe",
    `run_action_projection_action_type:${projection.actionType}`,
    `run_action_projection_source_kind:${projection.sourceKind}`,
    `run_action_projection_structure:${projection.structure}`,
    ...(projection.encounterIceStrengthDelta !== undefined
      ? [
          `run_action_projection_encounter_strength_delta:${projection.encounterIceStrengthDelta}`,
        ]
      : []),
    ...(projection.sourceCardId
      ? [`run_action_projection_source_card:${projection.sourceCardId}`]
      : []),
    ...(projection.spendLimit !== undefined
      ? [`run_action_projection_spend_limit:${projection.spendLimit}`]
      : []),
    ...(projection.accessReplacement
      ? [
          `run_action_projection_access_replacement:${projection.accessReplacement}`,
        ]
      : []),
    ...(projection.accessReplacementLookCount !== undefined
      ? [
          `run_action_projection_access_replacement_look_count:${projection.accessReplacementLookCount}`,
        ]
      : []),
    `run_action_projection_no_noisy_breakers:${projection.noNoisyBreakers}`,
    `run_action_projection_bypass_first_ice:${projection.bypassFirstIce}`,
    ...(projection.temporaryRunCredits !== undefined
      ? [
          `run_action_projection_temporary_run_credits:${projection.temporaryRunCredits}`,
        ]
      : []),
    ...(projection.postRunSelfDamage !== undefined
      ? [
          `run_action_projection_post_run_self_damage:${projection.postRunSelfDamage}`,
        ]
      : []),
    ...(projection.runTraceLinkBonus !== undefined
      ? [
          `run_action_projection_trace_link_bonus:${projection.runTraceLinkBonus}`,
        ]
      : []),
    ...(projection.corpRezCostSurcharge
      ? [
          `run_action_projection_corp_rez_surcharge:${projection.corpRezCostSurcharge.kind}`,
        ]
      : []),
    ...(projection.runnerCreditGainOnCorpRez !== undefined
      ? [
          `run_action_projection_runner_credit_gain_on_corp_rez:${projection.runnerCreditGainOnCorpRez}`,
        ]
      : []),
    ...(projection.successfulRunRunnerCreditGain !== undefined
      ? [
          `run_action_projection_successful_run_runner_credit_gain:${projection.successfulRunRunnerCreditGain}`,
          `run_action_projection_successful_run_runner_credit_gain_requires_opponent_credits:${projection.successfulRunRunnerCreditGainRequiresOpponentCredits === true}`,
        ]
      : []),
    ...(projection.damagePreventionPool !== undefined
      ? [
          `run_action_projection_damage_prevention_pool:${projection.damagePreventionPool}`,
        ]
      : []),
    ...(projection.conditionalAccessBonus
      ? [
          `run_action_projection_conditional_access_bonus:${projection.conditionalAccessBonus.kind}:${projection.conditionalAccessBonus.amount}`,
        ]
      : []),
    ...(projection.eventApproachIceExposeBeforeRez
      ? ["run_action_projection_approach_ice_expose_before_rez:true"]
      : []),
    ...projection.accessPayoffSignals
      .slice(0, 8)
      .map((signal) => `run_action_projection_access_signal:${signal}`),
    ...projection.constraintSignals
      .slice(0, 6)
      .map((signal) => `run_action_projection_constraint:${signal}`),
    ...projection.riskSignals
      .slice(0, 4)
      .map((signal) => `run_action_projection_risk:${signal}`),
  ];
}

function runActionRelevant(
  action: LegalAction,
  signals: readonly string[],
): boolean {
  // These native reactions expose or finish viewing the current approached
  // ICE. Card-wide make-run hints describe the event's original play only.
  if (
    action.payload?.approachIceExposeDecision !== undefined ||
    action.payload?.approachIceExposeViewDecision !== undefined
  ) {
    return false;
  }
  if (action.payload?.successfulRunExtraRunDecision === "decline") {
    return false;
  }
  if (action.type === "start_run") return true;
  if (
    action.type === "play_event" &&
    concretePayloadServerId(action) &&
    booleanPayloadValue(action, "runnerEventRun")
  ) {
    return true;
  }
  if (
    action.type !== "play_event" &&
    action.type !== "activated_card_ability" &&
    action.type !== "trigger_ability" &&
    action.type !== "resolve_choice"
  ) {
    return false;
  }
  if (runActionHasStructuredSignal(signals, ["path blocked", "path_blocked"]))
    return false;
  const explicitRunSignals = runActionHasStructuredSignal(signals, [
    "start_run",
    "make_run",
    "make a run",
    "bonus_run",
    "followup_run",
    "follow-up run",
    "multi_run_sequence",
    "run_event",
    "run_action",
    "extra_run",
    "gain_run_only_action",
    "server_specific_hq",
    "server_specific_rnd",
    "server_specific_rd",
    "server_specific_archives",
    "server_specific_remote",
    "future_run_effect",
    "effect:future_run_effect",
    "run.make_run",
    "hq_run",
  ]);
  if (concretePayloadServerId(action) && explicitRunSignals) return true;
  if (
    action.type === "play_event" &&
    concretePayloadServerId(action) &&
    runActionHasStructuredSignal(signals, ["effect:access_replacement"]) &&
    runActionHasStructuredSignal(signals, ["timing:successful_run"])
  ) {
    return true;
  }
  if (explicitRunSignals) return true;
  if (
    runActionHasStructuredSignal(signals, ["run"]) &&
    runActionHasStructuredSignal(signals, [
      "scope:archives",
      "scope:hq",
      "scope:rd",
      "scope:rnd",
      "scope:remote",
      "target:hq_via_archives",
    ])
  ) {
    return true;
  }
  return (
    runActionHasStructuredSignal(signals, ["run_pressure"]) &&
    runActionHasBoundedSignalTerm(signals, [
      "multiaccess",
      "access_replacement",
    ])
  );
}

function runActionHasStructuredSignal(
  signals: readonly string[],
  needles: readonly string[],
): boolean {
  const normalizedNeedles = new Set(
    needles.map((needle) => needle.toLocaleLowerCase("en-US")),
  );
  return signals.some((signal) =>
    normalizedNeedles.has(signal.toLocaleLowerCase("en-US")),
  );
}

function runActionHasBoundedSignalTerm(
  signals: readonly string[],
  terms: readonly string[],
): boolean {
  return signals.some((signal) =>
    terms.some((term) => runActionSignalHasTerm(signal, term)),
  );
}

function runActionSignalHasTerm(signal: string, term: string): boolean {
  const normalizedTerm = term.toLocaleLowerCase("en-US");
  const tokens = signal
    .toLocaleLowerCase("en-US")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const termTokens = normalizedTerm.split(/[^a-z0-9]+/).filter(Boolean);
  if (termTokens.length <= 1) {
    const tokenSet = new Set(tokens);
    return tokenSet.has(normalizedTerm);
  }
  return tokens.some(
    (token, index) =>
      token === termTokens[0] &&
      termTokens.every(
        (termToken, offset) => tokens[index + offset] === termToken,
      ),
  );
}

function runActionSignals(
  action: LegalAction,
  candidate: ActionSemanticCandidate | undefined,
  hint: AiCardHint | undefined,
): string[] {
  const payloadSignals = payloadStringArray(action, [
    "tacticSignals",
    "actionTacticSignals",
    "cardContextSignals",
    "runActionSignals",
    "runSignals",
    "accessPayoffSignals",
    "cardImplementationEffectKind",
    "runActionKind",
  ]);
  const effectSignals = (hint?.effects ?? []).flatMap((effect) => {
    const target = effectTarget(effect);
    return uniqueStrings([
      `effect:${effect.kind}`,
      ...(effect.scope ? [`scope:${effect.scope}`] : []),
      ...(effect.timing ? [`timing:${effect.timing}`] : []),
      ...(target ? [`target:${target}`] : []),
      ...accessSignalsForHintEffect(effect),
    ]);
  });
  return uniqueStrings([
    action.type,
    action.source ?? "",
    ...payloadSignals,
    ...(candidate?.cardContextSignals ?? []),
    ...(candidate?.actionTacticSignals ?? []),
    candidate?.semanticActionType ?? "",
    ...(hint?.roles ?? []),
    ...(hint?.planRoles ?? []),
    ...(hint?.functionSignals ?? []),
    ...(hint?.tacticSignals ?? []),
    ...effectSignals,
  ]).filter((signal) => signal.length > 0);
}

type RunCapabilityEffects = NonNullable<
  NonNullable<AiCardHint["actionCapabilitySemantics"]>[number]["effects"]
>;

function isConditionalRunAccessBonus(
  effect: NonNullable<AiCardHint["effects"]>[number],
): boolean {
  return (
    effect.kind === "multiaccess" &&
    effect.target ===
      "run.additional_access_if_runner_overloaded_before_success"
  );
}

function conditionalRunAccessBonus(
  effects: RunCapabilityEffects,
): RunActionProjection["conditionalAccessBonus"] {
  const bonuses = effects.filter(isConditionalRunAccessBonus);
  if (bonuses.length === 0) return undefined;
  const amount = bonuses[0]!.amount;
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    bonuses.some((effect) => effect.amount !== amount)
  )
    throw new Error("conditional_run_access_bonus_missing_or_ambiguous");
  return { kind: "runner_overloaded_before_success", amount };
}

function effectTarget(
  effect: NonNullable<AiCardHint["effects"]>[number],
): string | undefined {
  const target = (effect as Record<string, unknown>).target;
  return typeof target === "string" ? target : undefined;
}

function runActionSourceKind(
  input: AiDecisionInput,
  action: LegalAction,
  candidate: ActionSemanticCandidate | undefined,
  sourceCardId: number | undefined,
  hint: AiCardHint | undefined,
): RunnerRunActionSourceKind {
  if (action.type === "start_run" && action.source === "basic_action") {
    return "basic_action";
  }
  const actionType = action.type as string;
  if (action.type === "play_event") return "event";
  if (action.type === "resolve_choice") return "choice";
  if (actionType === "extra_action") return "extra_action";
  const sourceType = sourceCardType(input, sourceCardId, candidate, hint);
  if (sourceType === "resource") return "resource_ability";
  if (sourceType === "program") return "program_ability";
  if (sourceType === "hardware") return "hardware_ability";
  if (sourceType === "identity") return "identity_ability";
  if (candidate?.sourceKind === "card") return "card_ability";
  if (action.type === "trigger_ability") return "card_ability";
  return "unknown";
}

function runActionStructure(
  action: LegalAction,
  signals: readonly string[],
): RunnerRunActionStructure {
  if (
    action.type === "start_run" &&
    booleanPayloadValue(action, "bonusRunNoClick")
  )
    return "bonus_run";
  if (action.type === "start_run" || action.runnerPrepaidRunQuote)
    return "direct_start_run";
  if (runActionHasStructuredSignal(signals, ["multi_run_sequence"]))
    return "multi_run_sequence";
  if (
    runActionHasStructuredSignal(signals, ["followup_run", "follow-up run"])
  ) {
    return "followup_run";
  }
  if (
    booleanPayloadValue(action, "bonusRunNoClick") ||
    runActionHasStructuredSignal(signals, ["bonus_run"])
  ) {
    return "bonus_run";
  }
  if (
    runActionHasStructuredSignal(signals, [
      "gain_run_only_action",
      "extra_run",
      "extra action",
    ])
  ) {
    return "extra_run";
  }
  if (action.type === "play_event") return "event_run";
  if (action.type === "resolve_choice") return "target_choice";
  return "run_enabler";
}

function targetServerIdsForRunAction(
  input: AiDecisionInput,
  action: LegalAction,
  candidate: ActionSemanticCandidate | undefined,
  signals: readonly string[],
): string[] {
  const directTargets = [
    candidate?.runProjectionSummary?.serverId,
    concretePayloadServerId(action),
    ...payloadStringValues(action, [
      "targetServerId",
      "runServerId",
      "attackedServerId",
      "selectedServerId",
      "server",
    ]),
    ...candidateServerTargets(candidate),
  ];
  const targetIds = directTargets
    .map((targetId) => normalizeServerId(targetId))
    .filter((targetId): targetId is string => targetId !== undefined);
  const signalTargets = targetServerIdsFromSignals(input, signals);
  let resolvedTargets =
    targetIds.length > 0 ? uniqueStrings(targetIds) : signalTargets;
  if (
    targetIds.length === 0 &&
    resolvedTargets.includes("archives") &&
    runActionHasStructuredSignal(signals, [
      "target:hq_via_archives",
      "access.hq_via_archives",
      "hq_via_archives",
    ])
  ) {
    resolvedTargets = resolvedTargets.filter((targetId) => targetId !== "hq");
  }
  return resolvedTargets.filter(
    (targetId) => targetKindForServerId(targetId) !== undefined,
  );
}

function accessServerIdForRunAction(
  action: LegalAction,
  signals: readonly string[],
  targetServerId: string,
): string | undefined {
  const direct = payloadStringValues(action, [
    "accessServerId",
    "accessServerOverride",
    "effectiveAccessServerId",
    "breachServerId",
  ])
    .map((value) => normalizeServerId(value))
    .find((value): value is string => value !== undefined);
  if (direct) return direct;

  if (
    targetServerId === "archives" &&
    runActionHasStructuredSignal(signals, [
      "target:hq_via_archives",
      "access.hq_via_archives",
      "hq_via_archives",
    ])
  ) {
    return "hq";
  }
  if (
    targetServerId === "hq" &&
    runActionHasStructuredSignal(signals, [
      "target:rd_via_hq",
      "access.rd_via_hq",
      "rd_via_hq",
      "target:hq_to_rnd_conversion",
      "access.hq_to_rnd_conversion",
      "hq_to_rnd_conversion",
    ])
  ) {
    return "rd";
  }
  return undefined;
}

function concretePayloadServerId(action: LegalAction): string | undefined {
  return normalizeServerId(actionServerId(action));
}

function targetKindForServerId(
  serverId: string,
): RunnerRunTargetKind | undefined {
  if (serverId === "hq") return "hq";
  if (serverId === "rd") return "rd";
  if (serverId === "archives") return "archives";
  if (isRemoteServerId(serverId)) return "remote";
  return undefined;
}

function actionServerId(action: LegalAction): string | undefined {
  const value = action.payload?.serverId;
  return typeof value === "string" ? value : undefined;
}

function candidateServerTargets(
  candidate: ActionSemanticCandidate | undefined,
): string[] {
  if (!candidate?.targetContext) return [];
  const selectedTargets = candidate.targetContext.selectedTargets
    .filter((target) => target.targetKind === "server")
    .map((target) => target.targetId);
  const availableTargets = (candidate.targetContext.availableTargets ?? [])
    .filter((target) => target.targetKind === "server")
    .map((target) => target.targetId);
  return [...selectedTargets, ...availableTargets];
}

function targetServerIdsFromSignals(
  input: AiDecisionInput,
  signals: readonly string[],
): string[] {
  const tokens = signals.map((signal) => signal.toLowerCase());
  const tokenSet = new Set(tokens);
  const targetIds: string[] = [];
  if (
    signalTokensInclude(tokens, "server_specific_hq") ||
    tokenSet.has("scope:hq")
  ) {
    targetIds.push("hq");
  }
  if (
    signalTokensInclude(tokens, "server_specific_rnd") ||
    signalTokensInclude(tokens, "server_specific_rd") ||
    tokenSet.has("scope:rnd") ||
    tokenSet.has("scope:rd")
  ) {
    targetIds.push("rd");
  }
  if (
    signalTokensInclude(tokens, "server_specific_archives") ||
    tokenSet.has("scope:archives")
  ) {
    targetIds.push("archives");
  }
  if (
    signalTokensInclude(tokens, "server_specific_remote") ||
    tokenSet.has("scope:remote")
  ) {
    const remoteServers = input.playerView.servers.filter((server) =>
      isRemoteServerId(server.id),
    );
    const remoteServer = remoteServers[0];
    if (remoteServers.length === 1 && remoteServer) {
      targetIds.push(remoteServer.id);
    }
  }
  return uniqueStrings(targetIds);
}

function signalTokensInclude(
  tokens: readonly string[],
  value: string,
): boolean {
  return tokens.some(
    (token) =>
      token === value ||
      token === `target:${value}` ||
      token === `run.${value}`,
  );
}

function normalizeServerId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value
    .trim()
    .toLowerCase()
    .replace(/^server[:.]/, "");
  if (trimmed === "hq") return "hq";
  if (trimmed === "rd") return "rd";
  if (trimmed === "archives") return "archives";
  if (isRemoteServerId(trimmed)) return trimmed;
  return undefined;
}

function sourceCardIdForRunAction(
  input: AiDecisionInput,
  action: LegalAction,
  candidate: ActionSemanticCandidate | undefined,
): number | undefined {
  for (const key of [
    "sourceDefinitionId",
    "sourceCardDefinitionId",
    "cardDefinitionId",
    "definitionId",
  ] as const) {
    const id = cardDefinitionIdValue(action.payload?.[key]);
    if (id !== undefined && AI_HINTS_BY_CARD.has(id)) return id;
  }
  if (
    candidate?.sourceDefinitionId !== undefined &&
    AI_HINTS_BY_CARD.has(candidate.sourceDefinitionId)
  )
    return candidate.sourceDefinitionId;
  for (const id of payloadStringValues(action, [
    "sourceCardInstanceId",
    "sourceInstanceId",
    "cardInstanceId",
    "instanceId",
    "sourceCardId",
    "cardId",
  ])) {
    const card = visibleOwnCardById(input, id);
    if (card?.definitionId) return card.definitionId;
  }
  if (candidate?.sourceCardId) {
    const card = visibleOwnCardById(input, candidate.sourceCardId);
    if (card?.definitionId) return card.definitionId;
  }
  return visibleOwnCardById(input, action.source)?.definitionId;
}

function visibleOwnCardById(
  input: AiDecisionInput,
  id: string | number,
): VisibleOwnCardLike | undefined {
  return visibleOwnCards(input).find((card) =>
    typeof id === "number" ? card.definitionId === id : card.instanceId === id,
  );
}

type VisibleOwnCardLike = {
  instanceId?: string;
  definitionId?: number;
  type?: string;
  known?: boolean;
};

function visibleOwnCards(input: AiDecisionInput): VisibleOwnCardLike[] {
  return [
    input.playerView.own.identity,
    ...(input.playerView.own.rig ?? []),
    ...(input.playerView.own.gripOrHq ?? []),
    ...(input.playerView.own.heapOrArchives ?? []),
    ...(input.playerView.own.scoreArea ?? []),
  ].filter((card) => card.known !== false);
}

function sourceCardType(
  input: AiDecisionInput,
  sourceCardId: number | undefined,
  candidate: ActionSemanticCandidate | undefined,
  hint: AiCardHint | undefined,
): string | undefined {
  if (hint?.cardType) return hint.cardType;
  if (!sourceCardId) return undefined;
  const visible = visibleOwnCardById(input, sourceCardId);
  if (visible?.type) return visible.type;
  return candidate?.sourceKind === "card" ? "card" : undefined;
}

function countVisibleCyberpunkCrew(
  input: AiDecisionInput,
  job: "cop" | "tech" | "solo" | readonly ("media" | "rockerboy")[],
) {
  const eligibleJobs = typeof job === "string" ? [job] : job;
  return (input.playerView.own.rig ?? []).filter((card) => {
    if (
      !card.known ||
      card.controller !== "runner" ||
      card.type !== "resource" ||
      card.rezzed !== true ||
      !card.definitionId
    )
      return false;
    const subtypes = planningCardByDefinitionId(card.definitionId)?.engine
      .characteristics.subtypes;
    return (
      subtypes?.includes("cyberpunk") &&
      eligibleJobs.some((job) => subtypes.includes(job))
    );
  }).length;
}

function accessPayoffSignalsForRunAction(
  action: LegalAction,
  candidate: ActionSemanticCandidate | undefined,
  hint: AiCardHint | undefined,
  signals: readonly string[],
): string[] {
  // Flattened card/candidate signals cannot distinguish a conditional bonus
  // from ordinary multiaccess. Rebuild that claim from the typed effects;
  // retain the exact conditional fact separately on the action projection.
  const hasConditionalBonus = (hint?.effects ?? []).some(
    isConditionalRunAccessBonus,
  );
  const guaranteedPayoffSignal = (signal: string) =>
    signalShowsRunAccessPayoff(signal) &&
    !(hasConditionalBonus && runActionSignalHasTerm(signal, "multiaccess"));
  const directSignals = payloadStringArray(action, [
    "accessPayoffSignals",
    "runPayoffSignals",
    "payoffSignals",
  ]);
  const accessReplacementSignals = structuredAccessReplacementSignals(action);
  const semanticSignals = signals.filter(guaranteedPayoffSignal);
  const candidateSignals = [
    ...(candidate?.cardContextSignals ?? []),
    ...(candidate?.actionTacticSignals ?? []),
  ].filter(guaranteedPayoffSignal);
  const effectSignals = (hint?.effects ?? [])
    .filter((effect) => !isConditionalRunAccessBonus(effect))
    .flatMap(accessSignalsForHintEffect);
  return uniqueStrings([
    ...directSignals,
    ...accessReplacementSignals,
    ...semanticSignals,
    ...candidateSignals,
    ...effectSignals,
  ]);
}

function structuredAccessReplacementSignals(action: LegalAction): string[] {
  const replacement = stringPayloadValue(
    action,
    "successfulRunAccessReplacement",
  );
  if (!replacement) return [];
  return uniqueStrings([
    "access.replacement",
    `access.replacement:${replacement}`,
    ...(replacement === "private_look_top_rd"
      ? ["access.rnd_topdeck_info"]
      : replacement === "private_hq_operation_review"
        ? ["access.hq_info"]
        : []),
  ]);
}

function runAccessReplacement(
  action: LegalAction,
  effect: ReturnType<typeof boundMakeRunEffect>,
): Pick<
  RunActionProjection,
  | "accessReplacement"
  | "accessReplacementCreditLoss"
  | "accessReplacementFortIceStrengthReduction"
  | "accessReplacementRequiresCorpCredits"
> {
  const payloadReplacement = stringPayloadValue(
    action,
    "successfulRunAccessReplacement",
  );
  const replacement = effect?.successfulRunAccessReplacement;
  if (replacement) {
    if (payloadReplacement && payloadReplacement !== replacement) {
      throw new Error("run_access_replacement_source_conflict");
    }
    if (replacement === "reduce_fort_ice_strength_for_turn") {
      const reduction = effect.successfulRunFortIceStrengthReduction;
      if (
        reduction?.serverId !== "rd" ||
        !Number.isSafeInteger(reduction.amount) ||
        reduction.amount <= 0
      )
        throw Error("run_access_replacement_fort_strength_binding_invalid");
      return {
        accessReplacement: replacement,
        accessReplacementFortIceStrengthReduction: reduction,
      };
    }
    if (replacement !== "corp_lose_credits") {
      return { accessReplacement: replacement };
    }
    const amount = effect.successfulRunCreditLoss;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
      throw new Error(
        "run_access_replacement_credit_loss_missing_or_ambiguous",
      );
    }
    return {
      accessReplacement: replacement,
      accessReplacementCreditLoss: amount,
      accessReplacementRequiresCorpCredits:
        effect.successfulRunRequiresCorpCredits === true,
    };
  }
  return payloadReplacement ? { accessReplacement: payloadReplacement } : {};
}

function accessSignalsForHintEffect(
  effect: NonNullable<AiCardHint["effects"]>[number],
): string[] {
  const target = effectTarget(effect);
  if (effect.kind === "multiaccess") {
    if (effect.scope === "hq") return ["access.hq_multiaccess"];
    if (effect.scope === "rnd") return ["access.rnd_multiaccess"];
    if (effect.scope === "archives") return ["access.archives_multiaccess"];
    if (effect.scope === "remote") return ["access.remote_multiaccess"];
    return ["access.multiaccess"];
  }
  if (effect.kind === "access_replacement") {
    if (target === "hq_via_archives") {
      return ["access.replacement", "access.hq_via_archives"];
    }
    if (target === "rd_via_hq") {
      return ["access.replacement", "access.rd_via_hq"];
    }
    if (target === "hq_to_rnd_conversion") {
      return ["access.replacement", "access.hq_to_rnd_conversion"];
    }
    return ["access.replacement"];
  }
  if (effect.kind === "hq_info") return ["access.hq_info"];
  if (effect.kind === "topdeck_info") return ["access.rnd_topdeck_info"];
  if (
    effect.kind === "persistent_counter_effect" &&
    (effect.timing === "on_access" || effect.timing === "successful_run") &&
    (target === "free_trash" ||
      target === "trash_untrashable" ||
      target === "access_trash_pressure")
  ) {
    return ["access.free_trash"];
  }
  if (effect.kind === "future_run_effect") return ["run.future_payoff"];
  return [];
}

function constraintSignalsForRunAction(
  action: LegalAction,
  candidate: ActionSemanticCandidate | undefined,
): string[] {
  return uniqueStrings([
    ...(runSpendLimitForAction(action) !== undefined ? ["spend_limit"] : []),
    ...(noNoisyBreakersForRunAction(action) ? ["no_noisy_breakers"] : []),
    ...(bypassFirstIceForRunAction(action) ? ["bypass_first_ice"] : []),
    ...(candidate?.constraints ?? []).map(
      (constraint) => `${constraint.kind}:${constraint.status}`,
    ),
  ]);
}

function signalShowsRunAccessPayoff(signal: string): boolean {
  const tokens = signalTokens(signal);
  return (
    tokensIncludeAny(tokens, [
      "access",
      "multiaccess",
      "topdeck",
      "trash",
      "bypass",
    ]) ||
    tokensIncludePhrase(tokens, ["hq", "info"]) ||
    tokensIncludePhrase(tokens, ["free", "trash"])
  );
}

function signalTokens(signal: string): string[] {
  return signal
    .toLocaleLowerCase("en-US")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function tokensIncludeAny(
  tokens: readonly string[],
  accepted: readonly string[],
): boolean {
  const acceptedSet = new Set(accepted);
  return tokens.some((token) => acceptedSet.has(token));
}

function tokensIncludePhrase(
  tokens: readonly string[],
  phrase: readonly string[],
): boolean {
  return tokens.some((token, index) =>
    phrase.every(
      (phraseToken, offset) => tokens[index + offset] === phraseToken,
    ),
  );
}

function riskSignalsForRunAction(
  candidate: ActionSemanticCandidate | undefined,
  hint: AiCardHint | undefined,
  successfulRunSelfTags: number,
): string[] {
  return uniqueStrings([
    ...(hint?.riskTags ?? []),
    ...(successfulRunSelfTags > 0 ? ["tag_self:successful_run"] : []),
    ...(candidate?.risks ?? []).map((risk) => `${risk.kind}:${risk.severity}`),
  ]);
}

function runSpendLimitForAction(action: LegalAction): number | undefined {
  return numberPayloadValue(action, [
    "runSpendingCap",
    "runSpendLimit",
    "spendingCap",
    "runCreditLimit",
  ]);
}

function noNoisyBreakersForRunAction(action: LegalAction): boolean {
  return booleanPayloadValue(action, "noNoisyBreakers");
}

function bypassFirstIceForRunAction(action: LegalAction): boolean {
  return booleanPayloadValue(action, "bypassFirstIce");
}
function payloadRecord(action: LegalAction): Record<string, unknown> {
  return action.payload ?? {};
}

function payloadStringValues(
  action: LegalAction,
  keys: readonly string[],
): string[] {
  const payload = payloadRecord(action);
  return keys.flatMap((key) => {
    const value = payload[key];
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) {
      return value.filter(
        (entry): entry is string => typeof entry === "string",
      );
    }
    return [];
  });
}

function payloadStringArray(
  action: LegalAction,
  keys: readonly string[],
): string[] {
  return payloadStringValues(action, keys).map((value) =>
    value.trim().toLowerCase(),
  );
}

function booleanPayloadValue(action: LegalAction, key: string): boolean {
  return payloadRecord(action)[key] === true;
}

function numberPayloadValue(
  action: LegalAction,
  keys: readonly string[],
): number | undefined {
  for (const key of keys) {
    const value = payloadRecord(action)[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return undefined;
}

function corpRezCostSurchargeForRunAction(
  action: LegalAction,
): RunActionProjection["corpRezCostSurcharge"] | undefined {
  const payload = payloadRecord(action);
  const kind = payload.corpRezCostSurchargeKind;
  if (kind === undefined) return undefined;
  const rule =
    kind === "fixed"
      ? { kind, amount: payload.corpRezCostSurchargeAmount }
      : kind === "per_other_fort_with_rezzed_ice"
        ? { kind, amountPerFort: payload.corpRezCostSurchargeAmountPerFort }
        : { kind };
  if (!isCorpRunRezSurchargeDefinition(rule))
    throw Error("run_action_rez_surcharge_quote_invalid");
  const sourceDefinitionId = payload.corpRezCostSurchargeSourceDefinitionId;
  if (
    sourceDefinitionId !== undefined &&
    !isCardDefinitionId(sourceDefinitionId)
  )
    throw Error("run_action_rez_surcharge_quote_invalid");
  return {
    ...rule,
    ...(sourceDefinitionId !== undefined ? { sourceDefinitionId } : {}),
  };
}

function stringPayloadValue(
  action: LegalAction,
  key: string,
): string | undefined {
  const value = payloadRecord(action)[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values.filter((value) => value.length > 0))];
}

function boundRunEncounterStrengthDelta(
  input: AiDecisionInput,
  action: LegalAction,
  effects: NonNullable<AiCardHint["effects"]>,
  sourceDefinitionId: number | undefined,
): number | undefined {
  const expected = effects.filter(
    (e) =>
      e.kind === "future_encounter_effect" &&
      e.scope === "ice" &&
      e.target === "run.encounter_ice_strength_delta",
  );
  const raw = action.payload?.cardImplementationRunEncounterIceStrengthDelta;
  if (expected.length === 0 && raw === undefined) return undefined;
  const card =
    sourceDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(sourceDefinitionId);
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind ===
        (action.type === "activated_card_ability" ? "activated" : "on_play") &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        action.abilityRef?.sourceAbilityId,
  );
  const canonical =
    card?.side === "runner" &&
    (ability?.kind === "on_play" || ability?.kind === "activated") &&
    ability.effects.length === 1 &&
    ability.effects[0]?.kind === "make_run" &&
    ability.effects[0].encounterIceStrengthDelta === raw &&
    action.payload?.cardImplementationAbilityId ===
      action.abilityRef?.sourceAbilityId;
  const quote = validateRunEncounterProjectionQuote(action);
  if (
    canonical &&
    quote &&
    quote.stateVersion === input.playerView.stateVersion &&
    input.playerView.run === undefined &&
    ((action.type === "play_event" &&
      action.payload?.runnerEventRun === true) ||
      action.type === "activated_card_ability") &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    expected.length === 1 &&
    typeof raw === "number" &&
    Number.isSafeInteger(raw) &&
    raw !== 0 &&
    (action.type === "activated_card_ability" || raw < 0) &&
    raw === expected[0]!.amount &&
    action.source === action.payload?.cardId &&
    action.abilityRef?.sourceCardInstanceId === action.source
  )
    return raw;
  throw new PlanResolutionFailure("missing_action_semantics", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    unresolvedActionIds: [action.actionId],
    owner: "action_semantics",
    removalCondition:
      "The current pure run event must retain its exact Engine-quoted encounter strength reduction and canonical source binding.",
  });
}
