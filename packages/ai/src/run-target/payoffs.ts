import { archiveServiceDevelopmentValue } from "./archive-service-payoff";
import { visibleCounterSabotagePayoff } from "../runner/run-window/counter-sabotage";
import { assessRdFortStrengthSetup } from "../run-analysis/rd-fort-strength-setup";
import { visibleRunCrewPayoutEstimate } from "../actions/visible-run-crew-payout";
import { createAiHintsByCard, type AiCardHint } from "../ai-hints";
import type { KnownRezzedIcePathAssessment } from "../visible-run-analysis";
import {
  type AiDecisionInput,
  type LegalAction,
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
} from "@netgrid/shared";
import {
  hasHardwareSearchOpportunity,
  type InternalRunActionProjection,
  runnerBasicCentralAccessCoversStoredCards,
  runnerRunProjectionPreservesNormalAccess,
} from "../actions/run-action-projection";
import type {
  RunActionProjection,
  RunnerRunTargetKind,
  RunnerInstalledRunPayoff,
  RunnerAccessPayoff,
  RunnerKnownAccessState,
  EvaluateRunnerRunTargetsParams,
  RunnerEconomyPosture,
  RunnerFortIceTrashObjective,
  RunnerRunTargetEvaluation,
} from "../run-analysis/runner-run-target-types";
import { conditionalCorpTaxSetupValue } from "./facts";
import type { RunnerAccessFacts } from "../access/runner-access-facts";
import {
  type KnownRemoteAccessPayoff,
  evaluateKnownRemoteAccessPayoff,
} from "../known-remote-access-payoff";
import {
  evaluateKnownCentralAccessPayoff,
  type KnownCentralAccessPayoff,
} from "../known-central-access-payoff";
import { scoreForPayoff } from "../run-analysis/access-payoff-value";
import { archivesIsKnownWithoutAgenda } from "../runtime/visible-server-agenda-facts";
import { reconstructBeliefState } from "../belief-state";
import type { RankedKnownRemoteAccessCandidate } from "../access/access-target-ranking";
import type { AccessOutcomeMemoryStatus } from "../access/access-outcome-memory";
import {
  planningCardByDefinitionId,
  successfulRunVirusTriggerMatches,
} from "@netgrid/cards/planning";

export const INSTALLED_RUN_PAYOFF_SCORE_CAP = 180;

/** Strategic installed-card payoff metadata; never used for run rules. */
const AI_HINTS_BY_CARD = createAiHintsByCard();

export function generalCreditsRemainingAfterRun(
  path: KnownRezzedIcePathAssessment,
  creditsAfterAction: number,
  temporaryRunCredits: number,
): number {
  if (path.creditBudgetAfterPath) {
    const eligible = path.creditBudgetAfterPath.traceEligibleCredits;
    if (eligible === undefined)
      throw new Error(
        "runner_completed_path_missing_trace_eligible_credit_ledger",
      );
    return eligible;
  }
  if (path.canReachAccess)
    throw new Error("runner_completed_path_missing_credit_ledger");
  // A blocked prefix has no completed ledger. Preserve its funding deficit;
  // this value never certifies an affordable completed route.
  const routeCreditsAfter = path.creditsAfterPath;
  const availableDuringRun = creditsAfterAction + temporaryRunCredits;
  const spentDuringRun = Math.max(0, availableDuringRun - routeCreditsAfter);
  const generalCreditsSpent = Math.max(0, spentDuringRun - temporaryRunCredits);
  return creditsAfterAction - generalCreditsSpent;
}

export function runActionGripCardCost(
  input: AiDecisionInput,
  projection: InternalRunActionProjection,
): number {
  if (
    projection.action.type !== "play_event" ||
    projection.action.source === "basic_action" ||
    projection.action.source === "game_rule"
  ) {
    return 0;
  }
  return input.playerView.own.gripOrHq.some(
    (card) => card.instanceId === projection.action.source,
  )
    ? 1
    : 0;
}

export function runActionPayoffForTarget(
  input: AiDecisionInput,
  projection: RunActionProjection,
  targetKind: RunnerRunTargetKind,
  bypassedFirstIce: boolean,
): RunnerInstalledRunPayoff {
  const values = emptyRunPayoffValues();
  const evidence = new Set<string>();
  if (projection.conditionalAccessBonus)
    evidence.add(
      `run_action_payoff:${targetKind}:conditional_access_bonus_requires_overload_before_success:${projection.conditionalAccessBonus.amount}`,
    );
  const serviceValue = archiveServiceDevelopmentValue(input, projection);
  if (serviceValue > 0) {
    values.futureSetupValue += serviceValue;
    evidence.add("run_action_payoff:archives:service_marker_development");
  }
  const surcharge = projection.corpRezCostSurcharge;
  const taxServer = input.playerView.servers.find(
    (s) => s.id === projection.targetServerId,
  );
  if (
    surcharge &&
    taxServer?.ice.some((ice) => ice.rezzed === false) &&
    (surcharge.kind === "matching_printed_rez_cost" ||
      (surcharge.kind === "fixed" && surcharge.amount > 0) ||
      (surcharge.kind === "per_other_fort_with_rezzed_ice" &&
        input.playerView.servers.some(
          (s) =>
            s.id !== taxServer.id && s.ice.some((ice) => ice.rezzed === true),
        )))
  ) {
    // The existing conditional Corp-tax development value expresses a current
    // purpose. No future rez, denied credits or successful access is asserted.
    values.futureSetupValue += conditionalCorpTaxSetupValue(targetKind);
    evidence.add(
      `run_action_payoff:${targetKind}:conditional_current_rez_tax_future_payment_unknown`,
    );
  }
  const crewIncome = visibleRunCrewPayoutEstimate(
    input.playerView,
    projection,
    bypassedFirstIce,
  );
  if (crewIncome > 0) {
    values.economyValue += Math.min(75, 12 * crewIncome);
    evidence.add(
      `run_action_payoff:${targetKind}:crew_occurrence_credits_conditional:${crewIncome}`,
    );
  }
  const expressedMultiaccess = projectionHasAccessSignal(
    projection,
    targetKind,
    "multiaccess",
  );
  const storedAccessCapped =
    (targetKind === "hq" || targetKind === "rd") &&
    runnerBasicCentralAccessCoversStoredCards(input.playerView, targetKind);
  const multiaccessAvailable = expressedMultiaccess && !storedAccessCapped;
  if (multiaccessAvailable) {
    values.immediateAccessValue += 90;
    evidence.add(`run_action_payoff:${targetKind}:multiaccess`);
  } else if (expressedMultiaccess) {
    evidence.add(
      targetKind === "hq"
        ? "run_action_payoff:hq:additional_access_capped_by_hand_count"
        : "run_action_payoff:rd:additional_access_capped_by_deck_count",
    );
  }
  if (projectionHasAccessSignal(projection, targetKind, "hq_info")) {
    values.immediateAccessValue += 60;
    evidence.add("run_action_payoff:hq:hq_info");
  }
  if (projectionHasAccessSignal(projection, targetKind, "topdeck_info")) {
    values.immediateAccessValue += 60;
    evidence.add("run_action_payoff:rd:topdeck_info");
  }
  if (projectionHasAccessSignal(projection, targetKind, "free_trash")) {
    values.immediateAccessValue += 70;
    evidence.add(`run_action_payoff:${targetKind}:access_trash`);
  }
  if (projection.structure === "multi_run_sequence") {
    values.futureSetupValue += 35;
    evidence.add(`run_action_payoff:${targetKind}:multi_run_sequence`);
  }
  if (hasHardwareSearchOpportunity(input, projection)) {
    values.futureSetupValue += 35;
    evidence.add(`run_action_payoff:${targetKind}:conditional_hardware_search`);
  }
  if ((projection.successfulRunBeforeAccessCreditGain ?? 0) > 0) {
    values.economyValue += 8 * projection.successfulRunBeforeAccessCreditGain!;
    evidence.add(
      `run_action_payoff:${targetKind}:before_access_credit_gain:${projection.successfulRunBeforeAccessCreditGain}`,
    );
  }
  if (
    (projection.successfulRunRunnerCreditGain ?? 0) > 0 &&
    (projection.accessReplacement !== "optional_runner_gain_credits" ||
      !runnerRunProjectionPreservesNormalAccess(input, projection))
  ) {
    const currentEligibility =
      projection.successfulRunRunnerCreditGainRequiresOpponentCredits !==
        true || input.playerView.opponent.credits > 0;
    if (currentEligibility) {
      values.economyValue +=
        8 * Math.max(0, projection.successfulRunRunnerCreditGain ?? 0);
      evidence.add(
        `run_action_payoff:${targetKind}:successful_run_credit_gain:${projection.successfulRunRunnerCreditGain}`,
      );
      evidence.add(
        `run_action_payoff:${targetKind}:successful_run_credit_gain_currently_eligible:true`,
      );
    } else {
      evidence.add(
        `run_action_payoff:${targetKind}:successful_run_credit_gain_currently_eligible:false`,
      );
    }
  }
  if (projection.runRepayment) {
    values.riskPenalty += 105 * projection.runRepayment.meatDamage;
    evidence.add(
      `run_action_payoff:${targetKind}:mandatory_unpreventable_meat:${projection.runRepayment.meatDamage}`,
    );
  }
  if ((projection.postRunSelfDamage ?? 0) > 0) {
    values.riskPenalty += 120 * projection.postRunSelfDamage!;
    evidence.add(
      `run_action_payoff:${targetKind}:post_run_self_damage:${projection.postRunSelfDamage}`,
    );
  } else if (
    projection.riskSignals.some(
      (signal) =>
        projectionSignalHasToken(signal, "tag") ||
        projectionSignalHasToken(signal, "damage"),
    )
  ) {
    values.riskPenalty += 25;
    evidence.add(`run_action_payoff:${targetKind}:risk_penalty`);
  }
  return finalizeRunPayoff(values, multiaccessAvailable, [...evidence].sort());
}

function projectionHasAccessSignal(
  projection: RunActionProjection,
  targetKind: RunnerRunTargetKind,
  kind: "multiaccess" | "hq_info" | "topdeck_info" | "free_trash",
): boolean {
  const signals = projection.accessPayoffSignals.map((signal) =>
    signal.toLowerCase(),
  );
  if (kind === "multiaccess") {
    return signals.some((signal) => {
      if (!projectionSignalHasToken(signal, "multiaccess")) return false;
      if (
        projectionSignalHasToken(signal, "hq") ||
        projectionSignalHasToken(signal, "hand")
      ) {
        return targetKind === "hq";
      }
      if (
        projectionSignalHasToken(signal, "rnd") ||
        projectionSignalHasToken(signal, "rd") ||
        projectionSignalHasToken(signal, "topdeck")
      ) {
        return targetKind === "rd";
      }
      if (projectionSignalHasToken(signal, "archives"))
        return targetKind === "archives";
      if (projectionSignalHasToken(signal, "remote"))
        return targetKind === "remote";
      return true;
    });
  }
  if (kind === "hq_info") {
    return (
      targetKind === "hq" &&
      signals.some((signal) =>
        projectionSignalHasPhrase(signal, ["hq", "info"]),
      )
    );
  }
  if (kind === "topdeck_info") {
    return (
      targetKind === "rd" &&
      signals.some(
        (signal) =>
          projectionSignalHasToken(signal, "topdeck") ||
          projectionSignalHasPhrase(signal, ["rnd", "topdeck"]),
      )
    );
  }
  return signals.some(
    (signal) =>
      projectionSignalHasPhrase(signal, ["free", "trash"]) ||
      projectionSignalHasPhrase(signal, ["access", "trash"]),
  );
}

function projectionSignalHasToken(signal: string, token: string): boolean {
  const signalTokenSet = new Set(projectionSignalTokens(signal));
  return signalTokenSet.has(token);
}

function projectionSignalHasPhrase(
  signal: string,
  phrase: readonly string[],
): boolean {
  const tokens = projectionSignalTokens(signal);
  return tokens.some(
    (entry, index) =>
      entry === phrase[0] &&
      phrase.every(
        (phraseToken, offset) => tokens[index + offset] === phraseToken,
      ),
  );
}

function projectionSignalTokens(signal: string): string[] {
  return signal
    .toLocaleLowerCase("en-US")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function combineRunPayoffs(
  installedRunPayoff: RunnerInstalledRunPayoff,
  runActionPayoff: RunnerInstalledRunPayoff,
  normalAccessAvailable: boolean,
): RunnerInstalledRunPayoff {
  return finalizeRunPayoff(
    {
      immediateAccessValue: normalAccessAvailable
        ? installedRunPayoff.immediateAccessValue +
          runActionPayoff.immediateAccessValue
        : 0,
      futureSetupValue:
        installedRunPayoff.futureSetupValue + runActionPayoff.futureSetupValue,
      purgeTaxValue:
        installedRunPayoff.purgeTaxValue + runActionPayoff.purgeTaxValue,
      economyValue:
        installedRunPayoff.economyValue + runActionPayoff.economyValue,
      riskPenalty: installedRunPayoff.riskPenalty + runActionPayoff.riskPenalty,
    },
    normalAccessAvailable &&
      (installedRunPayoff.multiaccessAvailable ||
        runActionPayoff.multiaccessAvailable),
    uniqueStrings([
      ...installedRunPayoff.evidence,
      ...runActionPayoff.evidence,
    ]),
  );
}

function emptyRunPayoffValues(): Omit<
  RunnerInstalledRunPayoff,
  "scoreBonus" | "multiaccessAvailable" | "evidence"
> {
  return {
    immediateAccessValue: 0,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: 0,
    riskPenalty: 0,
  };
}

function finalizeRunPayoff(
  values: Omit<
    RunnerInstalledRunPayoff,
    "scoreBonus" | "multiaccessAvailable" | "evidence"
  >,
  multiaccessAvailable: boolean,
  evidence: string[],
): RunnerInstalledRunPayoff {
  const rawScore =
    values.immediateAccessValue +
    values.futureSetupValue +
    values.purgeTaxValue +
    values.economyValue -
    values.riskPenalty;
  return {
    ...values,
    scoreBonus: Math.max(0, Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, rawScore)),
    multiaccessAvailable,
    evidence: uniqueStrings(evidence).sort(),
  };
}

function payloadRecord(action: LegalAction): Record<string, unknown> {
  return (action.payload ?? {}) as Record<string, unknown>;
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
    if (
      value &&
      typeof value === "object" &&
      typeof (value as { serverId?: unknown }).serverId === "string"
    ) {
      return [(value as { serverId: string }).serverId];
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

function payloadSearchText(action: LegalAction): string {
  const payload = payloadRecord(action);
  return Object.entries(payload)
    .flatMap(([key, value]) => {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        return [`${key}:${value}`];
      }
      if (Array.isArray(value)) {
        return value
          .filter(
            (entry): entry is string | number | boolean =>
              typeof entry === "string" ||
              typeof entry === "number" ||
              typeof entry === "boolean",
          )
          .map((entry) => `${key}:${entry}`);
      }
      return [key];
    })
    .join(" ");
}

function booleanPayloadValue(action: LegalAction, key: string): boolean {
  return payloadRecord(action)[key] === true;
}

export function numberPayloadValue(
  action: LegalAction,
  keys: readonly string[],
): number | undefined {
  for (const key of keys) {
    const value = payloadRecord(action)[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) return numeric;
    }
  }
  return undefined;
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values.filter((value) => value.length > 0))];
}

export function accessPayoffWithInstalledRunPayoff(params: {
  basePayoff: RunnerAccessPayoff;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  installedRunPayoff: RunnerInstalledRunPayoff;
  scoreThreat: boolean;
}): RunnerAccessPayoff {
  if (params.knownAccessState === "known_no_current_payoff") {
    return params.basePayoff;
  }
  if (params.scoreThreat && params.basePayoff === "unknown") {
    return "score_threat";
  }
  if (
    params.basePayoff === "unknown" &&
    params.installedRunPayoff.immediateAccessValue *
      params.accessNoveltyRatio >=
      50
  ) {
    return "access_bonus";
  }
  return params.basePayoff;
}

export function payoffForTarget(
  params: EvaluateRunnerRunTargetsParams,
  targetServerId: string,
  targetKind: RunnerRunTargetKind,
  economyPosture: RunnerEconomyPosture,
  hqBudget?: import("../known-central-access-payoff").HqAccessBudget,
): {
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  fortIceTrashObjective?: RunnerFortIceTrashObjective;
  accessPayoffContestable?: boolean;
  knownAccessDamage?: KnownRemoteAccessPayoff["observedAccessDamage"];
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  hqAccess?: RunnerRunTargetEvaluation["hqAccess"];
  scoreAdjustment: number;
  evidence: string[];
} {
  if (targetKind === "remote") {
    return remotePayoffToRunTarget(
      evaluateKnownRemoteAccessPayoff(
        params.input,
        targetServerId,
        params.beliefState,
        economyPosture,
      ),
    );
  }
  if (
    targetServerId === "hq" ||
    targetServerId === "rd" ||
    targetServerId === "archives"
  ) {
    return centralPayoffToRunTarget(
      evaluateKnownCentralAccessPayoff(
        params.input,
        targetServerId,
        params.beliefState,
        hqBudget,
      ),
    );
  }
  return {
    accessPayoff: "unknown",
    accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
    knownAccessState: "unknown",
    accessNoveltyRatio: 1,
    scoreAdjustment: 0,
    evidence: [`${targetKind}_payoff:unknown`],
  };
}

export function replacesAccessWithCreditDenial(
  input: AiDecisionInput,
  projection: RunActionProjection,
): boolean {
  return (
    projection.accessReplacement === "runner_spend_corp_lose_credits" ||
    (projection.accessReplacement === "corp_lose_credits" &&
      (!projection.accessReplacementRequiresCorpCredits ||
        input.playerView.opponent.credits > 0))
  );
}

export function accessReplacementPayoffForTarget(
  params: EvaluateRunnerRunTargetsParams,
  projection: InternalRunActionProjection,
  targetServerId: string,
  targetKind: RunnerRunTargetKind,
  economyPosture: RunnerEconomyPosture,
  creditsAfterRun: number,
  creditsAfterAction: number,
  knownIceLiquidSpend: number,
): ReturnType<typeof payoffForTarget> | undefined {
  if (
    targetKind === "remote" &&
    projection.action.payload?.runnerAbility === "resource_sacrifice_remote_run"
  ) {
    const base = payoffForTarget(params, targetServerId, targetKind, economyPosture);
    const banked = projection.action.payload.resourceSacrificeStoredGrant === true;
    const normallyReachable = params.input.legalActions.some((a) =>
      a.type === "start_run" && a.source === "basic_action" &&
      a.payload?.serverId === targetServerId,
    );
    if (base.accessPayoff === "agenda" && (banked || !normallyReachable))
      return { ...base, evidence: [...base.evidence, "runner_subsidiary_run_keeps_real_agenda_steal"] };
    const mustSpend = banked && !params.input.legalActions.some((a) => a.type === "end_turn");
    return {
      ...base,
      accessPayoff: mustSpend ? "access_bonus" : "known_low_value",
      accessFacts: { ...base.accessFacts, trashBudget: "not_applicable" },
      knownAccessState: mustSpend ? "known_payoff" : "known_no_current_payoff",
      scoreAdjustment: mustSpend ? Math.min(1, base.scoreAdjustment) : -650,
      evidence: [...base.evidence, "runner_subsidiary_sacrifice_requires_actual_steal_payoff"],
    };
  }
  if (projection.accessReplacement === "accessed_ice_installation_no_steal_or_trash") {
    const view = params.input.playerView;
    const banked = projection.action.payload?.strengthMarkerStoredGrant === true;
    const breaker = view.own.rig?.find((card) => card.known && card.instanceId === projection.action.payload?.targetCardId);
    const idleArchives = view.servers.some((fort) => fort.id === "archives" && fort.ice.length === 0 && fort.root.length === 0);
    const knownIceToMove = targetServerId === "rd" && view.own.runnerRdPreview?.[0]?.type === "ice" &&
      view.servers.some((fort) => fort.id === "rd" && fort.ice.length === 0) &&
      (banked || (typeof breaker?.strength === "number" && breaker.strength > 1)) && idleArchives;
    const mustSpend = banked && !params.input.legalActions.some((a) => a.type === "end_turn");
    // Access does happen, but may not score or trash. Value only known safe
    // clearance of an ICE from the R&D top, never the next hidden card. A paid
    // restricted action that may not be declined should favor a safe legal run.
    return {
      accessPayoff: knownIceToMove || mustSpend ? "access_bonus" : "known_low_value",
      accessFacts: { knownTargetDefinitionIds: [], trashBudget: "not_applicable" },
      knownAccessState: knownIceToMove || mustSpend ? "known_payoff" : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: knownIceToMove ? 75 : mustSpend ? 1 : -650,
      evidence: ["accessed_ice_run_no_steal_or_trash", ...(knownIceToMove ? ["runner_can_clear_known_ice_from_rd_top"] : []), ...(mustSpend ? ["runner_must_spend_banked_central_run_action"] : [])],
    };
  }
  if (projection.accessReplacement === "successful_run_counter_sabotage") {
    const value = visibleCounterSabotagePayoff(
      params.input.playerView,
      targetServerId,
      creditsAfterRun,
    );
    return {
      accessPayoff: value > 0 ? "access_bonus" : "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: value > 0 ? "known_payoff" : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: value > 0 ? Math.min(350, 130 + value * 30) : -650,
      evidence: [
        "no_normal_access_counter_sabotage",
        `counter_sabotage_public_payoff:${value}`,
      ],
    };
  }
  if (
    projection.accessReplacement === "reduce_fort_ice_strength_for_turn" &&
    targetServerId === "hq" &&
    targetKind === "hq"
  ) {
    const reduction = projection.accessReplacementFortIceStrengthReduction;
    const setup =
      reduction &&
      assessRdFortStrengthSetup(
        params.input,
        reduction.amount,
        creditsAfterRun,
      );
    // The HQ run never gains a normal HQ access or speculative agenda.
    return {
      accessPayoff: setup ? "access_bonus" : "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: setup ? "known_payoff" : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: setup
        ? setup.opensAccess
          ? 260
          : Math.min(240, 100 + 35 * setup.savings)
        : -650,
      evidence: [
        "hq_access_replaced_by_same_turn_rd_ice_strength_reduction",
        setup
          ? `rd_setup_visible_followup:opens_access_${setup.opensAccess}:net_liquid_savings_${setup.savings}`
          : "rd_setup_no_visible_useful_followup",
      ],
    };
  }
  if (
    projection.accessReplacement === "private_hq_operation_review" &&
    targetServerId === "hq" &&
    targetKind === "hq"
  ) {
    const view = params.input.playerView;
    const belief = params.beliefState ?? reconstructBeliefState(params.input);
    const memory = belief.runnerOpponentModel?.hqHandMemory;
    const unknown = Math.max(
      0,
      view.opponent.handCount - (memory?.knownCount ?? 0),
    );
    const leavesMatchpointSteal =
      view.own.agendaPoints >= view.agendaPointsToWin - 2;
    const accessIsWorthGivingUp =
      !leavesMatchpointSteal &&
      unknown >= 2 &&
      (creditsAfterRun >= 1 || unknown >= 4);
    return {
      accessPayoff: accessIsWorthGivingUp ? "access_bonus" : "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: accessIsWorthGivingUp
        ? "known_payoff"
        : "known_no_current_payoff",
      accessNoveltyRatio: accessIsWorthGivingUp
        ? unknown / Math.max(1, view.opponent.handCount)
        : 0,
      scoreAdjustment: accessIsWorthGivingUp
        ? Math.min(260, unknown * 60)
        : -650,
      evidence: [
        "central_access_replacement:private_hq_operation_review",
        `central_access_replacement_unknown_hq_count:${unknown}`,
        `central_access_replacement_preserve_potential_matchpoint:${leavesMatchpointSteal}`,
        "central_access_replacement_normal_access:false",
      ],
    };
  }
  if (
    projection.accessReplacement === "optional_runner_gain_credits" &&
    !runnerRunProjectionPreservesNormalAccess(params.input, projection)
  ) {
    return {
      accessPayoff: "access_bonus",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: "known_payoff",
      accessNoveltyRatio: 0,
      // The exact successful-run income is valued once by runActionPayoff.
      scoreAdjustment: -scoreForPayoff("access_bonus"),
      evidence: [
        "run_access_replacement:optional_runner_gain_credits",
        "run_access_replacement_normal_access:false",
      ],
    };
  }
  if (
    projection.accessReplacement === "trash_rezzed_ice_on_fort_and_tag_runner"
  ) {
    const payload = projection.action.payload;
    const input = params.input;
    const fort = input.playerView.servers.find(
      (server) => server.id === projection.targetServerId,
    );
    const offeredFort = input.playerView.servers.find(
      (server) => server.id === payload?.serverId,
    );
    const sourceCard = input.playerView.own.gripOrHq.find(
      (card) =>
        card.instanceId === projection.action.source &&
        card.definitionId === projection.sourceCardId,
    );
    const rezzedIceCount = payload?.runnerFortIceTrashRezzedIceCount;
    const tags = payload?.runnerFortIceTrashTagsAdded;
    const visibleRezzedCount = offeredFort?.ice.filter(
      (ice) => ice.rezzed === true,
    ).length;
    if (
      !fort ||
      !offeredFort ||
      fort.id !== targetServerId ||
      !sourceCard?.definitionId ||
      projection.action.expiresAtStateVersion !==
        input.playerView.stateVersion ||
      payload?.runnerFortIceTrashQuoteSchemaVersion !==
        RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION ||
      payload.runnerFortIceTrashQuoteStateVersion !==
        input.playerView.stateVersion ||
      payload.runnerFortIceTrashServerId !== offeredFort.id ||
      typeof rezzedIceCount !== "number" ||
      !Number.isSafeInteger(rezzedIceCount) ||
      rezzedIceCount < 0 ||
      visibleRezzedCount === undefined ||
      rezzedIceCount > visibleRezzedCount ||
      typeof tags !== "number" ||
      tags !== projection.successfulRunSelfTags
    )
      throw new Error("runner_fort_ice_trash_replacement_quote_invalid");
    // A redirect preserves the replacement and its tags, not the original
    // fort's trash quote. Only the Engine can quote the eventual target.
    if (offeredFort.id !== fort.id) {
      return {
        accessPayoff: "unknown",
        accessFacts: {
          knownTargetDefinitionIds: [],
          trashBudget: "not_applicable",
        },
        knownAccessState: "unknown",
        accessNoveltyRatio: 0,
        scoreAdjustment: -scoreForPayoff("unknown"),
        evidence: [
          "run_access_replacement:trash_rezzed_ice_on_fort_and_tag_runner",
          "run_access_replacement_normal_access:false",
          "fort_ice_trash_redirect_outcome_unquoted",
          `fort_ice_trash_tags:${tags}`,
        ],
      };
    }
    // The Engine quotes eligible targets, not all visible rezzed ICE.
    // A count without identities proves full clearance only when it covers
    // every currently rezzed ICE. For a strict subset the remaining path
    // is unquoted: do not claim a cost saving or remove the visible ICE.
    // An unrezzed ICE can also contribute to the projected route, so the
    // aggregate path spend cannot prove savings for the rezzed subset.
    // Compare the known ICE-path liquid spend, not unrelated run tolls,
    // with the event price and standard tag cleanup. Future rezzes are unknown.
    const oneRunSavings =
      rezzedIceCount > 0 &&
      rezzedIceCount === visibleRezzedCount &&
      fort.ice.length === visibleRezzedCount
        ? knownIceLiquidSpend
        : 0;
    const eventSpend = Math.max(
      0,
      input.playerView.own.credits - creditsAfterAction,
    );
    const cleanupCredits = tags * 2;
    const creditsAfterCleanup = creditsAfterRun - cleanupCredits;
    const netSavings = oneRunSavings - eventSpend - cleanupCredits - tags;
    // The ordinary payoff owner assesses only a follow-up on this same
    // fort. Unseen ICE and root contents stay unresolved; this is not
    // a guarantee of the follow-up access or any Agenda points.
    const hasFollowupAccess =
      targetKind === "archives"
        ? !archivesIsKnownWithoutAgenda(input)
        : fort.root.length > 0 ||
          (targetKind === "rd" && input.playerView.opponent.deckCount > 0) ||
          (targetKind === "hq" && input.playerView.opponent.handCount > 0);
    const followupPayoff =
      hasFollowupAccess &&
      netSavings > 0 &&
      creditsAfterCleanup >= economyPosture.minimumCreditFloor
        ? payoffForTarget(
            {
              ...params,
              input: {
                ...input,
                playerView: {
                  ...input.playerView,
                  own: {
                    ...input.playerView.own,
                    credits: creditsAfterCleanup,
                  },
                  servers: input.playerView.servers.map((server) =>
                    server.id === fort.id
                      ? {
                          ...server,
                          ice: server.ice.filter((ice) => ice.rezzed !== true),
                        }
                      : server,
                  ),
                },
              },
            },
            targetServerId,
            targetKind,
            economyPosture,
          )
        : undefined;
    const usefulFollowup =
      followupPayoff !== undefined &&
      followupPayoff.knownAccessState !== "known_no_current_payoff" &&
      followupPayoff.accessPayoffContestable !== false &&
      followupPayoff.accessPayoff !== "trash_unaffordable";
    return {
      accessPayoff: usefulFollowup ? "access_bonus" : "known_low_value",
      ...(usefulFollowup
        ? {
            fortIceTrashObjective: {
              kind: projection.accessReplacement,
              actionId: projection.actionId,
              sourceCardInstanceId: sourceCard.instanceId,
              serverId: fort.id,
              observedAtStateVersion: input.playerView.stateVersion,
              tagsAdded: tags,
              followupPayoff: followupPayoff.accessPayoff,
            },
          }
        : {}),
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: usefulFollowup
        ? "known_payoff"
        : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: usefulFollowup
        ? Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, netSavings * 8) -
          scoreForPayoff("access_bonus")
        : 0,
      evidence: [
        "run_access_replacement:trash_rezzed_ice_on_fort_and_tag_runner",
        "run_access_replacement_normal_access:false",
        `fort_ice_trash_rezzed_targets:${rezzedIceCount}`,
        `fort_ice_trash_one_run_liquid_savings:${oneRunSavings}`,
        `fort_ice_trash_event_spend:${eventSpend}`,
        `fort_ice_trash_tags:${tags}`,
        `fort_ice_trash_basic_cleanup_credits:${cleanupCredits}`,
        `fort_ice_trash_basic_cleanup_clicks:${tags}`,
        `fort_ice_trash_credits_after_cleanup:${creditsAfterCleanup}`,
        `fort_ice_trash_useful_followup:${usefulFollowup}`,
        ...(followupPayoff
          ? [`fort_ice_trash_followup_payoff:${followupPayoff.accessPayoff}`]
          : []),
      ],
    };
  }
  if (replacesAccessWithCreditDenial(params.input, projection)) {
    // This run never accesses HQ. Its visible upper-bound payload must fit
    // both pools after known path costs; future Corp rez can only reduce it.
    const ownSpend =
      projection.accessReplacement === "runner_spend_corp_lose_credits";
    if (!ownSpend && projection.accessReplacementCreditLoss === undefined) {
      throw new Error("run_access_replacement_credit_loss_missing");
    }
    const denial = Math.max(
      0,
      Math.min(
        params.input.playerView.opponent.credits,
        ownSpend ? creditsAfterRun : projection.accessReplacementCreditLoss!,
      ),
    );
    return {
      accessPayoff: denial > 0 ? "access_bonus" : "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: denial > 0 ? "known_payoff" : "known_no_current_payoff",
      accessNoveltyRatio: 0,
      // Use the same bounded per-credit scale as successful-run economy,
      // rather than assigning every positive payload a full access bonus.
      scoreAdjustment:
        denial > 0
          ? Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, denial * 8) -
            scoreForPayoff("access_bonus") -
            8 *
              Math.max(0, params.input.playerView.own.credits - creditsAfterRun)
          : -640,
      evidence: [
        `central_access_replacement:${projection.accessReplacement}`,
        `central_access_replacement_visible_denial_upper_bound:${denial}`,
        `central_access_replacement_known_general_credit_cost:${Math.max(0, params.input.playerView.own.credits - creditsAfterRun)}`,
        "central_access_replacement_normal_access:false",
      ],
    };
  }
  if (
    projection.accessReplacement !== "private_look_top_rd" ||
    targetServerId !== "rd" ||
    targetKind !== "rd"
  ) {
    return undefined;
  }
  const beliefState =
    params.beliefState ?? reconstructBeliefState(params.input);
  const knownSequence =
    beliefState.runnerOpponentModel?.rndTopFreshness
      ?.knownSequenceDefinitionIds ?? [];
  const requestedLookCount = Math.max(
    1,
    Math.floor(projection.accessReplacementLookCount ?? 1),
  );
  const visibleRdCount = Math.max(
    0,
    Math.floor(params.input.playerView.opponent.deckCount),
  );
  const effectiveLookCount = Math.min(requestedLookCount, visibleRdCount);
  const addsNewInformation = knownSequence.length < effectiveLookCount;
  const evidence = [
    "central_target:rd",
    "central_access_replacement:private_look_top_rd",
    `central_access_replacement_look_count:${requestedLookCount}`,
    `central_access_replacement_effective_count:${effectiveLookCount}`,
    `central_access_replacement_known_sequence_count:${knownSequence.length}`,
    `central_access_replacement_adds_information:${addsNewInformation}`,
  ];
  if (!addsNewInformation) {
    return {
      accessPayoff: "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: "known_no_current_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: -640,
      evidence: [...evidence, "central_access_replacement_redundant:true"],
    };
  }
  return {
    accessPayoff: "access_bonus",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    knownAccessState: "known_payoff",
    accessNoveltyRatio: 1,
    scoreAdjustment: 0,
    evidence: [
      ...evidence,
      "central_access_replacement_information_payoff:true",
    ],
  };
}

export function rankedAccessTargetForServer(
  rankedAccessTargets: readonly RankedKnownRemoteAccessCandidate[] | undefined,
  serverId: string,
): RankedKnownRemoteAccessCandidate | undefined {
  return rankedAccessTargets?.find(
    (candidate) => candidate.commitment.serverId === serverId,
  );
}

export function accessOutcomeMemoryEvaluationEvidence(
  status: AccessOutcomeMemoryStatus | undefined,
): string[] {
  if (!status) return [];
  return [
    `run_target_access_memory_applies:${status.applies}`,
    `run_target_access_memory_suppresses_plan_bonus:${status.suppressesPlanBonus}`,
    ...(status.invalidationReason
      ? [`run_target_access_memory_invalidation:${status.invalidationReason}`]
      : []),
    ...status.evidence.slice(0, 20),
  ];
}

export function rankedAccessTargetEvaluationEvidence(
  candidate: RankedKnownRemoteAccessCandidate | undefined,
): string[] {
  if (!candidate) return [];
  return [
    `run_target_ranked_access_position:${candidate.positionKey}`,
    `run_target_ranked_access_kind:${candidate.targetKind}`,
    `run_target_ranked_access_intent:${candidate.commitment.intendedAccessAction}`,
    `run_target_ranked_access_reason:${candidate.commitment.reason}`,
    `run_target_ranked_access_score:${candidate.rankScore}`,
    ...candidate.rankEvidence.slice(0, 6),
  ];
}

function remotePayoffToRunTarget(payoff: KnownRemoteAccessPayoff): {
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  accessPayoffContestable: boolean;
  knownAccessDamage?: KnownRemoteAccessPayoff["observedAccessDamage"];
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  scoreAdjustment: number;
  evidence: string[];
} {
  return {
    accessPayoff: payoff.payoff === "changed" ? "unknown" : payoff.payoff,
    accessPayoffContestable: payoff.contestable,
    ...(payoff.observedAccessDamage
      ? { knownAccessDamage: payoff.observedAccessDamage }
      : {}),
    knownAccessState: payoff.knownNoCurrentPayoff
      ? "known_no_current_payoff"
      : payoff.payoff === "changed"
        ? "changed"
        : payoff.payoff === "unknown"
          ? "unknown"
          : "known_payoff",
    accessNoveltyRatio: 1,
    scoreAdjustment: -payoff.penalty,
    evidence: payoff.evidence,
    accessFacts: payoff.accessFacts,
  };
}

function centralPayoffToRunTarget(payoff: KnownCentralAccessPayoff): {
  accessPayoff: RunnerAccessPayoff;
  accessFacts: RunnerAccessFacts;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  hqAccess?: RunnerRunTargetEvaluation["hqAccess"];
  scoreAdjustment: number;
  evidence: string[];
} {
  return {
    accessPayoff: payoff.payoff,
    knownAccessState: payoff.knownNoCurrentPayoff
      ? "known_no_current_payoff"
      : payoff.payoff === "fresh"
        ? "fresh"
        : payoff.payoff === "unknown"
          ? "unknown"
          : "known_payoff",
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    ...(payoff.hqAccess ? { hqAccess: payoff.hqAccess } : {}),
    scoreAdjustment: (payoff.bonus ?? 0) - payoff.penalty,
    evidence: payoff.evidence,
    accessFacts: payoff.accessFacts,
  };
}

export function installedRunPayoffForTarget(
  input: AiDecisionInput,
  targetKind: RunnerRunTargetKind,
  creditsAfterKnownPath: number,
  hasPassedIceOnSuccess: boolean,
  receiptCreditPayoff = 0,
): RunnerInstalledRunPayoff {
  const values = {
    immediateAccessValue: 0,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: receiptCreditPayoff * 8,
    riskPenalty: 0,
  };
  let multiaccessAvailable = false;
  let opensPublicHqDiscardInformation = false;
  const evidence = new Set<string>(
    receiptCreditPayoff > 0
      ? [`run_tag_credit_receipt_net:${receiptCreditPayoff}`]
      : [],
  );
  const rig = input.playerView.own.rig ?? [];
  const quotedSharedReveals = new Set<string>();
  let centralRunCreditBankCredits = 0;
  for (const card of rig) {
    if (card.known === false || !card.definitionId) continue;
    if (targetKind === "hq" || targetKind === "rd" || targetKind === "archives") {
      const bank = !card.maintenance ? card.runnerCentralRunCreditBanks?.[targetKind] : undefined;
      if (bank) {
        centralRunCreditBankCredits += bank;
        values.economyValue += bank * 8;
        evidence.add("installed_run_payoff:central_success_credit_bank:" + targetKind + ":" + bank);
      }
    }
    const engine = planningCardByDefinitionId(card.definitionId)?.engine;
    const abilities = engine?.abilities;
    // A card whose only mechanics start their own activated runs grants no
    // passive payoff to this different route. Its own effect is evaluated
    // through that exact LegalAction's run projection instead.
    if (
      abilities &&
      abilities.length > 0 &&
      abilities.every(
        (ability) =>
          ability.kind === "activated" &&
          ability.effects.length > 0 &&
          ability.effects.every((effect) => effect.kind === "make_run"),
      )
    ) {
      continue;
    }
    const virus = engine?.virusCounter;
    const virusTrigger = virus?.addOnSuccessfulRun;
    const triggerMatches =
      virusTrigger === undefined ||
      successfulRunVirusTriggerMatches(virusTrigger, {
        targetKind,
        hasPassedIce: hasPassedIceOnSuccess,
      });
    if (
      virus?.continuousEffect?.kind ===
        "reveal_corp_hq_discards_at_threshold" &&
      virusTrigger?.counterScope.kind === "shared_corp_pool"
    ) {
      if (
        !triggerMatches ||
        card.maintenance ||
        quotedSharedReveals.has(virus.counterKind)
      )
        continue;
      quotedSharedReveals.add(virus.counterKind);
      const current =
        input.playerView.opponent.identity.counterDisplays?.find(
          (counter) => counter.counterType === virus.counterKind,
        )?.amount ?? 0;
      const threshold = virus.continuousEffect.threshold;
      if (current >= threshold) continue;
      const copies = rig.filter(
        (source) =>
          source.known &&
          !source.maintenance &&
          source.definitionId === card.definitionId,
      ).length;
      const gap = threshold - current;
      // This is public future discard information, not an HQ access or certainty
      // that the Corp will discard. A much smaller hand can grow without discards.
      const corp = input.playerView.opponent;
      const nearDiscard = corp.handCount >= Math.max(1, corp.maxHandSize - 1);
      const willReachThreshold = copies * virusTrigger.amount >= gap;
      if (willReachThreshold && nearDiscard) {
        values.futureSetupValue += 44;
        opensPublicHqDiscardInformation = true;
        evidence.add(
          `installed_run_payoff:${targetKind}:public_hq_discard_threshold`,
        );
      } else if (nearDiscard) {
        values.futureSetupValue += 8;
        evidence.add(
          `installed_run_payoff:${targetKind}:public_hq_discard_progress`,
        );
      }
      continue;
    }
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    const contribution = hint
      ? installedRunPayoffContributionForHint(
          hint,
          targetKind,
          creditsAfterKnownPath,
          triggerMatches,
        )
      : undefined;
    if (!contribution) continue;
    values.immediateAccessValue += contribution.immediateAccessValue;
    values.futureSetupValue += contribution.futureSetupValue;
    values.purgeTaxValue += contribution.purgeTaxValue;
    values.economyValue += contribution.economyValue;
    values.riskPenalty += contribution.riskPenalty;
    multiaccessAvailable ||= contribution.multiaccessAvailable;
    for (const fact of contribution.evidence) evidence.add(fact);
  }
  const rawScore =
    values.immediateAccessValue +
    values.futureSetupValue +
    values.purgeTaxValue +
    values.economyValue -
    values.riskPenalty;
  const scoreBonus = Math.max(
    0,
    Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, rawScore),
  );
  return {
    ...values,
    scoreBonus,
    multiaccessAvailable,
    ...(centralRunCreditBankCredits ? { centralRunCreditBankCredits } : {}),
    ...(opensPublicHqDiscardInformation
      ? { opensPublicHqDiscardInformation: true }
      : {}),
    evidence: [...evidence].sort(),
  };
}

function installedRunPayoffContributionForHint(
  hint: AiCardHint,
  targetKind: RunnerRunTargetKind,
  creditsAfterKnownPath: number,
  canonicalCounterTriggerMatches: boolean,
): RunnerInstalledRunPayoff {
  const effects = hint.effects ?? [];
  const contribution: RunnerInstalledRunPayoff = {
    immediateAccessValue: 0,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: 0,
    riskPenalty: 0,
    scoreBonus: 0,
    multiaccessAvailable: false,
    evidence: [],
  };
  const successfulRunTriggerMatches = effects.some(
    (effect) =>
      canonicalCounterTriggerMatches &&
      effect.kind === "persistent_counter_effect" &&
      effect.timing === "successful_run" &&
      effectScopeMatchesTarget(effect.scope, targetKind),
  );
  for (const effect of effects) {
    const target = effectTarget(effect);
    if (
      effect.kind === "multiaccess" &&
      effectScopeMatchesTarget(effect.scope, targetKind)
    ) {
      const activationCreditCost = minimumMultiaccessActivationCreditCost(
        hint,
        targetKind,
      );
      if (activationCreditCost <= creditsAfterKnownPath) {
        contribution.multiaccessAvailable = true;
        contribution.immediateAccessValue += 90;
        contribution.evidence.push(
          `installed_run_payoff:${targetKind}:multiaccess`,
          `installed_run_payoff:${targetKind}:multiaccess_activation_credit_cost:${activationCreditCost}`,
        );
      } else {
        contribution.futureSetupValue += 25;
        contribution.evidence.push(
          `installed_run_payoff:${targetKind}:multiaccess_unfunded`,
          `installed_run_payoff:${targetKind}:multiaccess_activation_credit_cost:${activationCreditCost}`,
        );
      }
      continue;
    }
    if (
      effect.kind === "hq_info" &&
      targetKind === "hq" &&
      effect.timing === "on_access"
    ) {
      contribution.immediateAccessValue += 60;
      contribution.evidence.push("installed_run_payoff:hq:hq_info");
      continue;
    }
    if (
      effect.kind === "topdeck_info" &&
      targetKind === "rd" &&
      (effect.timing === "on_access" || effect.timing === "successful_run")
    ) {
      contribution.immediateAccessValue += 60;
      contribution.evidence.push("installed_run_payoff:rd:topdeck_info");
      continue;
    }
    if (
      effect.kind === "access_replacement" &&
      effectScopeMatchesTarget(effect.scope, targetKind) &&
      (effect.timing === "on_access" || effect.timing === "successful_run")
    ) {
      contribution.immediateAccessValue += 45;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:access_replacement`,
      );
      continue;
    }
    if (
      effect.kind === "persistent_counter_effect" &&
      effect.timing === "on_access" &&
      effectScopeMatchesTarget(effect.scope, targetKind) &&
      (target === "free_trash" ||
        target === "trash_untrashable" ||
        target === "access_trash_pressure")
    ) {
      contribution.immediateAccessValue += 70;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:access_trash`,
      );
      continue;
    }
    if (
      effect.kind === "persistent_counter_effect" &&
      effect.timing === "successful_run" &&
      effectScopeMatchesTarget(effect.scope, targetKind) &&
      canonicalCounterTriggerMatches
    ) {
      contribution.futureSetupValue += 24;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:successful_run_counter`,
      );
      continue;
    }
    if (
      effect.kind === "topdeck_info" &&
      targetKind === "rd" &&
      effect.timing === "start_of_turn"
    ) {
      contribution.futureSetupValue += 35;
      contribution.evidence.push("installed_run_payoff:rd:future_topdeck_info");
      continue;
    }
    if (
      effect.kind === "hq_info" &&
      targetKind === "hq" &&
      effect.timing === "start_of_turn"
    ) {
      contribution.futureSetupValue += 35;
      contribution.evidence.push("installed_run_payoff:hq:future_hq_info");
      continue;
    }
    if (
      effect.kind === "remote_tax" &&
      effectScopeMatchesTarget(effect.scope, targetKind)
    ) {
      contribution.futureSetupValue += conditionalCorpTaxSetupValue(targetKind);
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:remote_tax`,
      );
      continue;
    }
    if (
      effect.kind === "global_modifier" &&
      effect.timing === "successful_run" &&
      effect.scope === "ice"
    ) {
      contribution.futureSetupValue += 24;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:break_cost_support`,
      );
      continue;
    }
    if (
      effect.kind === "recurring_economy" &&
      (effectScopeMatchesTarget(effect.scope, targetKind) ||
        successfulRunTriggerMatches)
    ) {
      contribution.economyValue += 28;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:economy_value`,
      );
      continue;
    }
    if (
      effect.kind === "delayed_penalty" &&
      target === "virus_purge" &&
      successfulRunTriggerMatches
    ) {
      contribution.purgeTaxValue += 10;
      contribution.evidence.push(
        `installed_run_payoff:${targetKind}:purge_tax`,
      );
      continue;
    }
    if (
      effect.kind === "run_tax" &&
      effect.scope === "runner" &&
      (effect.timing === "action" || effect.timing === "successful_run")
    ) {
      contribution.riskPenalty += 25;
      contribution.evidence.push(`installed_run_payoff:${targetKind}:risk_tax`);
    }
  }
  const rawScore =
    contribution.immediateAccessValue +
    contribution.futureSetupValue +
    contribution.purgeTaxValue +
    contribution.economyValue -
    contribution.riskPenalty;
  return {
    ...contribution,
    scoreBonus: Math.max(0, Math.min(INSTALLED_RUN_PAYOFF_SCORE_CAP, rawScore)),
  };
}

function minimumMultiaccessActivationCreditCost(
  hint: AiCardHint,
  targetKind: RunnerRunTargetKind,
): number {
  const matchingCosts = (hint.actionCapabilitySemantics ?? []).flatMap(
    (capability) =>
      capability.effects?.some(
        (effect) =>
          effect.kind === "multiaccess" &&
          effectScopeMatchesTarget(effect.scope, targetKind),
      )
        ? [Math.max(0, capability.costProfile?.credits ?? 0)]
        : [],
  );
  return matchingCosts.length === 0 ? 0 : Math.min(...matchingCosts);
}

function effectScopeMatchesTarget(
  scope: string | undefined,
  targetKind: RunnerRunTargetKind,
): boolean {
  if (!scope) return false;
  if (targetKind === "rd" && scope === "rnd") return true;
  if (
    scope === "central" &&
    (targetKind === "hq" || targetKind === "rd" || targetKind === "archives")
  )
    return true;
  if (scope === targetKind) return true;
  if (scope === "server") return true;
  if (targetKind === "remote" && scope === "remote") return true;
  return false;
}

function effectTarget(
  effect: NonNullable<AiCardHint["effects"]>[number],
): string | undefined {
  const target = (effect as Record<string, unknown>).target;
  return typeof target === "string" ? target : undefined;
}
