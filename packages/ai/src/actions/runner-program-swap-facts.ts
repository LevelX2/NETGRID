import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";

const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/** Binding facts only; Development decides whether the exchange is useful. */
export function validateRunnerProgramSwapQuote(action: LegalAction) {
  const q = action.runnerProgramSwapQuote;
  const kind = action.payload?.cardImplementationEffectKind;
  const reinstall = kind === "return_and_reinstall_same_program";
  if (
    q === undefined &&
    !reinstall &&
    kind !== "return_installed_program_then_install_grip_program"
  )
    return undefined;
  if (
    !q ||
    Object.keys(q).length !== (reinstall ? 12 : 11) ||
    (reinstall &&
      (action.type !== "play_event" ||
        q.installCredits !== 0 ||
        (q.reinstallGuaranteedTagAvoidance !== 0 &&
          q.reinstallGuaranteedTagAvoidance !== 1))) ||
    q.schemaVersion !== "runner-program-swap-v1" ||
    !text(q.actionId) ||
    q.actionId !== action.actionId ||
    !integer(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    action.side !== "runner" ||
    (action.type !== "play_event" &&
      action.type !== "activated_card_ability") ||
    !text(q.sourceCardId) ||
    q.sourceCardId !== action.source ||
    action.payload?.cardId !== q.sourceCardId ||
    !text(q.returnedProgramId) ||
    q.returnedProgramId !== action.payload?.targetCardId ||
    !text(q.programCardId) ||
    q.programCardId !== action.payload?.secondTargetCardId ||
    (q.returnedProgramId === q.programCardId) !== reinstall ||
    !text(q.normalInstallActionId) ||
    !Array.isArray(q.removedInstalledCardIds) ||
    q.removedInstalledCardIds.some((id) => !text(id)) ||
    new Set(q.removedInstalledCardIds).size !==
      q.removedInstalledCardIds.length ||
    !q.removedInstalledCardIds.includes(q.returnedProgramId) ||
    !integer(q.memoryUsedAfterReturn) ||
    !integer(q.memoryLimitAfterReturn) ||
    !integer(q.installCredits) ||
    action.costs.filter(
      (c) => c.returnProgramToGripCardId === q.returnedProgramId,
    ).length !== 1 ||
    action.costs[0]?.returnProgramToGripCardId !== q.returnedProgramId ||
    action.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0) !== 1 ||
    action.costs.slice(1).reduce((sum, c) => sum + (c.credits ?? 0), 0) !==
      q.installCredits ||
    action.costs.some(
      (c) =>
        Object.keys(c).some(
          (k) =>
            !["credits", "clicks", "returnProgramToGripCardId"].includes(k),
        ) ||
        (c.clicks !== undefined && !integer(c.clicks)) ||
        (c.credits !== undefined && !integer(c.credits)),
    )
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the exact current Engine receipt for the two prebound programs and complete play/install costs.",
    });
  return structuredClone(q);
}

export function currentRunnerProgramSwapFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerProgramSwapQuote(action);
  if (
    !q ||
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.timingPoint !== "runner_action.main" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return undefined;
  const sourceCards =
    action.type === "play_event"
      ? input.playerView.own.gripOrHq
      : input.playerView.own.rig;
  const source = sourceCards?.find((c) => c.instanceId === q.sourceCardId);
  const returned = input.playerView.own.rig?.find(
    (c) => c.instanceId === q.returnedProgramId,
  );
  const reinstall = q.reinstallGuaranteedTagAvoidance !== undefined;
  const target = reinstall
    ? returned
    : input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === q.programCardId,
      );
  const card =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId);
  const rule =
    action.type === "play_event"
      ? card?.engine.runnerEventTargetedEffect
      : card?.engine.runnerProgramSwap;
  if (
    !source?.known ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    (action.type === "play_event"
      ? source.type !== "event"
      : source.maintenance === true) ||
    !returned?.known ||
    returned.owner !== "runner" ||
    returned.controller !== "runner" ||
    returned.type !== "program" ||
    !target?.known ||
    target.owner !== "runner" ||
    target.controller !== "runner" ||
    target.type !== "program" ||
    target.definitionId === undefined ||
    !card ||
    (reinstall
      ? rule?.kind !== "return_and_reinstall_same_program"
      : rule?.kind !== "return_installed_program_then_install_grip_program") ||
    !rule ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(card.cardDefinitionId, rule.capabilityKey) ||
    action.payload?.cardImplementationAbilityId !==
      action.abilityRef.sourceAbilityId ||
    action.payload.cardImplementationAbilityKey !== rule.capabilityKey ||
    action.targetRequirements.find((t) => t.id === "returnProgram")
      ?.targetCardRef !== returned.instanceId ||
    action.targetRequirements.find((t) => t.id === "installProgram")
      ?.targetCardRef !== target.instanceId ||
    q.removedInstalledCardIds.some(
      (id) =>
        !input.playerView.own.rig?.some((c) => c.instanceId === id && c.known),
    )
  )
    return undefined;
  return {
    quote: q,
    reinstall,
    source,
    returned,
    target,
    targetCard: planningCardByDefinitionId(target.definitionId),
  };
}

/** Current side-safe install outcome; no preference, plan recommendation or future action. */
export function currentRunnerProgramSwapInstallProjection(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const f = currentRunnerProgramSwapFacts(input, action);
  const e = f?.targetCard?.engine;
  if (
    !f ||
    f.reinstall ||
    !e ||
    action.payload?.runnerProgramTrashBeforeInstall === true ||
    action.payload?.selectedSubtype !== undefined ||
    action.payload?.selectedCardId !== undefined ||
    Number(action.payload?.runnerInstallPaymentHostedCredits ?? 0) !== 0 ||
    e.lifecycle?.on_install?.length ||
    e.installCapabilities?.length ||
    e.virusCounter ||
    e.modifiers?.length ||
    f.quote.removedInstalledCardIds.some((id) => {
      const c = input.playerView.own.rig?.find((v) => v.instanceId === id);
      const r =
        c?.definitionId === undefined
          ? undefined
          : planningCardByDefinitionId(c.definitionId)?.engine;
      return !r || r.modifiers?.length || r.lifecycle?.on_leave_play?.length;
    })
  )
    return undefined;
  const cost = action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
  if (
    cost > input.playerView.own.credits ||
    (action.payload?.hostOnCardId === undefined &&
      f.quote.memoryUsedAfterReturn + (f.target.memoryCost ?? 0) >
        f.quote.memoryLimitAfterReturn)
  )
    return undefined;
  const installed: VisibleCard = {
    ...f.target,
    rezzed: true,
    ...(typeof action.payload?.hostOnCardId === "string"
      ? { hostedOn: action.payload.hostOnCardId }
      : {}),
  };
  return {
    ...f,
    installed,
    cost,
    rigAfter: [
      ...(input.playerView.own.rig ?? []).filter(
        (c) => !f.quote.removedInstalledCardIds.includes(c.instanceId),
      ),
      installed,
    ],
  };
}

export function hasCurrentDirectProgramInstallAlternative(
  input: AiDecisionInput,
  action: LegalAction,
  targetId: string,
  creditCost: number,
): boolean {
  return input.legalActions.some(
    (a) =>
      a.type === "install_card" &&
      actionMatchesCurrentDecision(input, a) &&
      a.payload?.cardId === targetId &&
      a.payload?.runnerProgramTrashBeforeInstall !== true &&
      a.payload?.hostOnCardId === action.payload?.hostOnCardId &&
      a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0) <= creditCost,
  );
}

export function applyRunnerProgramSwapSemantics(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateRunnerProgramSwapQuote(action);
  if (
    !q ||
    candidate.sourceCardInstanceId !== q.sourceCardId ||
    candidate.stateVersion !== q.stateVersion ||
    candidate.sourceDefinitionId === undefined
  )
    return candidate;
  const card = planningCardByDefinitionId(candidate.sourceDefinitionId);
  const rule =
    action.type === "play_event"
      ? card?.engine.runnerEventTargetedEffect
      : card?.engine.runnerProgramSwap;
  if (
    !card ||
    (q.reinstallGuaranteedTagAvoidance !== undefined
      ? rule?.kind !== "return_and_reinstall_same_program"
      : rule?.kind !== "return_installed_program_then_install_grip_program") ||
    !rule ||
    action.abilityRef?.sourceCardInstanceId !== q.sourceCardId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(card.cardDefinitionId, rule.capabilityKey)
  )
    return candidate;
  return {
    ...candidate,
    semanticActionType: "install.card",
    primaryProjectionStatus: "projected",
    confidence: "high",
    projectionIssues: candidate.projectionIssues.filter(
      (i) => i !== "ability_unresolved",
    ),
    evidence: [
      ...candidate.evidence,
      q.reinstallGuaranteedTagAvoidance !== undefined
        ? "Current Engine-bound reinstall reuses only the public returned program, then incurs a tag"
        : "Current Engine-bound exchange installs the exact other hand program after its paid return cost",
    ],
  };
}
