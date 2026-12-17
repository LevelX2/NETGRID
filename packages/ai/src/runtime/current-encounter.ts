import { visibleBugPreventsRez } from "./visible-bug-rez-lock";
import { uniqueBy } from "./collection";
import { currentRunBypassesIce } from "../run-analysis/current-run-bypass";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import {
  isVisibleHardEndRunSubroutine,
  visibleCorpPaidRunSubroutineCanResolve,
} from "../run-analysis/visible-subroutine-semantics";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { printedSubroutineChoiceFacts } from "../actions/printed-subroutine-choice-facts";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";

export function currentEncounteredIceCard(
  input: AiDecisionInput,
): VisibleCard | undefined {
  const run = input.playerView.run;
  if (!run) return undefined;
  if (run.encounteredIce?.effectiveRunQuote) return run.encounteredIce;
  if (run.position?.kind !== "ice") return run.encounteredIce;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  return server?.ice[run.position.iceIndex] ?? run.encounteredIce;
}

export function encounterHasImmediateUnbrokenThreat(
  input: AiDecisionInput,
): boolean {
  if (input.playerView.run?.phase !== "encounter_ice") return false;
  const quote = currentEncounteredIceCard(input)?.effectiveRunQuote;
  if (!quote) return false;
  if (currentEncounterRequiresFullBreak(input)) return true;
  const unbroken = currentEncounterUnbrokenSubroutineIndexes(input);
  return Boolean(
    quote.subroutines.some((subroutine, index) => {
      if (!unbroken.has(index)) return false;
      if (currentEncounterNextOnlySubroutineHasNoTarget(input, subroutine.type))
        return false;
      // This obligation belongs to the following encounter and is assessed
      // together with its complete, payable alternative by the path owner.
      if (subroutine.type === "set_next_encounter_unless_fully_break_damage")
        return false;
      const type = subroutine.type.toLowerCase();
      const damageTypeValue = (subroutine as { damageType?: unknown })
        .damageType;
      const damageType =
        typeof damageTypeValue === "string"
          ? damageTypeValue.toLowerCase()
          : undefined;
      return (
        isVisibleHardEndRunSubroutine(subroutine) ||
        visibleCorpPaidRunSubroutineCanResolve(
          subroutine,
          input.playerView.opponent.credits -
            (input.playerView.opponent.installRezOnlyCredits ?? 0),
        ) ||
        type === "end_the_run_unless_runner_pays" ||
        type === "do_damage" ||
        type === "random_damage" ||
        type === "brain_damage" ||
        type === "core_damage" ||
        type === "do_brain_damage" ||
        type === "do_core_damage" ||
        damageType === "brain" ||
        damageType === "core" ||
        type === "give_runner_tag" ||
        type === "initiate_trace" ||
        type === "trash_installed_program" ||
        subroutine.unbrokenRunEffect?.causesDamageOrProgramTrash === true ||
        subroutine.unbrokenRunEffect?.preventsJackOut === true ||
        (subroutine.unbrokenRunEffect?.createsRunLockOrActionTax ?? 0) > 0
      );
    }),
  );
}

export function currentEncounterNextOnlySubroutineHasNoTarget(
  input: AiDecisionInput,
  type: string | undefined,
): boolean {
  if (type === "runner_lose_stealth_credits_from_each_source") {
    const matches = currentEncounteredIceCard(
      input,
    )?.effectiveRunQuote?.subroutines.filter((s) => s.type === type);
    return (
      !currentEncounterRequiresFullBreak(input) &&
      !!matches?.length &&
      matches.every((s) => s.amount === 0)
    );
  }
  if (type === "set_run_future_strength_bonus") {
    const run = input.playerView.run;
    const source = currentEncounteredIceCard(input);
    const server = input.playerView.servers.find(
      (entry) => entry.id === run?.attackedServerId,
    );
    const subroutines = source?.effectiveRunQuote?.subroutines;
    // No target for a strength increase on a final continuation whose whole
    // packet resolves without a redirect, a choice, or another encounter.
    return (
      run?.phase === "encounter_ice" &&
      run.position?.kind === "ice" &&
      run.position.iceIndex === 0 &&
      server?.root.length === 0 &&
      !currentEncounterRequiresFullBreak(input) &&
      !!subroutines?.length &&
      subroutines.every(
        (s) =>
          s.type === type ||
          s.type === "runner_lose_stealth_credits_from_each_source",
      )
    );
  }
  if (type === "trash_installed_program") {
    const targets = currentEncounteredIceCard(
      input,
    )?.effectiveRunQuote?.subroutines.filter((s) => s.type === type);
    return (
      targets !== undefined &&
      targets.length > 0 &&
      targets.every(
        (s) =>
          s.programTarget === "faceup_runner_controlled_programs" &&
          (s.eligibleProgramTargetCount === 0 || s.amount === 0),
      )
    );
  }
  if (
    type !== "set_next_encounter_no_break_subroutines" &&
    type !== "set_next_encounter_lock" &&
    type !== "set_next_encounter_unless_fully_break_damage"
  )
    return false;
  if (currentEncounterRequiresFullBreak(input)) return false;
  const run = input.playerView.run;
  if (
    run?.phase !== "encounter_ice" ||
    run.position?.kind !== "ice" ||
    run.position.iceIndex !== 0
  )
    return false;
  const subroutines =
    currentEncounteredIceCard(input)?.effectiveRunQuote?.subroutines;
  return (
    Boolean(subroutines?.length) &&
    !subroutines!.some(
      (subroutine) =>
        subroutine.type === "deflect_run" ||
        subroutine.type === "rewind_run_to_rezzed_ice_by_die",
    )
  );
}

/** A positive aggregate alone never certifies a survivable partial break. */
export function currentUnbrokenNetDamageEach(input: AiDecisionInput) {
  const action = input.legalActions.find(
    (a) =>
      a.type === "continue_run" &&
      a.payload?.encounterContinue === true &&
      actionMatchesCurrentDecision(input, a),
  );
  const each = action?.payload?.encounterUnbrokenNetDamageEach;
  if (typeof each !== "number" || !Number.isSafeInteger(each) || each <= 0)
    return;
  const indexes = currentEncounterCompleteSubroutineIndexes(input);
  if (
    indexes?.size &&
    indexes.size === action?.payload?.unbrokenSubroutineCount &&
    each * indexes.size === action.payload.encounterFullBreakDamage
  )
    return each;
}

export function currentEncounterRequiresFullBreak(
  input: AiDecisionInput,
): boolean {
  return (
    input.playerView.run?.phase === "encounter_ice" &&
    input.legalActions.some(
      (action) =>
        actionMatchesCurrentDecision(input, action) &&
        action.type === "continue_run" &&
        action.payload?.encounterContinue === true &&
        typeof action.payload.encounterFullBreakDamage === "number" &&
        action.payload.encounterFullBreakDamage > 0,
    )
  );
}

export function currentEncounterUnbrokenSubroutineIndexes(
  input: AiDecisionInput,
): Set<number> {
  const action = input.legalActions.find(
    (candidate) =>
      candidate.type === "continue_run" &&
      candidate.payload?.encounterContinue === true,
  );
  const ids = action?.encounterSubroutineIds;
  const subroutines =
    currentEncounteredIceCard(input)?.effectiveRunQuote?.subroutines;
  if (
    !actionMatchesCurrentDecision(input, action) ||
    !subroutines ||
    !Array.isArray(ids) ||
    new Set(ids).size !== ids.length ||
    ids.length !== action?.payload?.unbrokenSubroutineCount ||
    ids.some((id) => !subroutines.some((subroutine) => subroutine.id === id))
  ) {
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((candidate) => candidate.type),
      unresolvedActionIds: action ? [action.actionId] : [],
      owner: "rules_contract",
      removalCondition:
        "Full-break continuation requires the Engine's exact remaining subroutine IDs and count.",
    });
  }
  const remaining = new Set(ids);
  return new Set(
    subroutines.flatMap((subroutine, index) =>
      remaining.has(subroutine.id) ? [index] : [],
    ),
  );
}

/** The next resolution group and the whole remaining encounter are different
 * scopes. A group containing every visible subroutine proves completeness by
 * itself; otherwise complete payment needs the Engine's remaining-scope fact.
 */
export function currentEncounterCompleteSubroutineIndexes(
  input: AiDecisionInput,
): Set<number> | undefined {
  const choice = input.playerView.pendingChoice;
  if (choice?.source === "printed_subroutine.payment") {
    const action = exactCurrentChoiceAction(input, choice);
    if (!action)
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((entry) => entry.type),
        unresolvedActionIds: [],
        owner: "rules_contract",
        removalCondition:
          "Committed subroutine payment requires its exact current choice action and remaining encounter packet.",
      });
    const facts = printedSubroutineChoiceFacts(input, action, choice);
    const remaining = new Set(
      facts.options[0]!.quote.encounterRemainingSubroutineIds!,
    );
    return new Set(
      currentEncounteredIceCard(input)!.effectiveRunQuote!.subroutines.flatMap(
        (subroutine, index) => (remaining.has(subroutine.id) ? [index] : []),
      ),
    );
  }
  const next = currentEncounterUnbrokenSubroutineIndexes(input);
  const action = input.legalActions.find(
    (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
  );
  const subroutines =
    currentEncounteredIceCard(input)!.effectiveRunQuote!.subroutines;
  const ids = action?.encounterRemainingSubroutineIds;
  const count = action?.payload?.encounterRemainingSubroutineCount;
  if (ids === undefined && count === undefined)
    return next.size === subroutines.length ? next : undefined;
  if (
    !Array.isArray(ids) ||
    !Number.isSafeInteger(count) ||
    count !== ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !subroutines.some((s) => s.id === id)) ||
    [...next].some((i) => !ids.includes(subroutines[i]!.id)) ||
    action?.expiresAtStateVersion !== input.playerView.stateVersion
  )
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: action ? [action.actionId] : [],
      owner: "rules_contract",
      removalCondition:
        "Complete encounter payment requires the Engine's exact current remaining subroutine IDs, count and next-group inclusion.",
    });
  const remaining = new Set(ids);
  return new Set(
    subroutines.flatMap((s, i) => (remaining.has(s.id) ? [i] : [])),
  );
}

export function currentRunRemainingIce(input: AiDecisionInput): VisibleCard[] {
  const run = input.playerView.run;
  if (!run || run.position?.kind !== "ice") return [];
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  const remainingIceCount =
    run.phase === "movement"
      ? run.position.iceIndex + 1
      : run.position.iceIndex;
  return (
    server?.ice
      .slice(0, Math.max(0, remainingIceCount))
      .filter(
        (ice) =>
          !currentRunBypassesIce(run, ice.instanceId) &&
          !visibleBugPreventsRez(ice) &&
          (ice.rezzed || ice.instanceId !== run.rezLockedVisibleIceId),
      ) ?? []
  );
}

export function currentRunHasPendingAutoPassIce(
  input: AiDecisionInput,
): boolean {
  const run = input.playerView.run;
  if (
    !run ||
    run.phase !== "movement" ||
    run.position?.kind !== "ice" ||
    (!run.pendingAutoPassIceId && !run.nextApproachBypassIceIds?.length)
  ) {
    return false;
  }
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  return currentRunBypassesIce(
    run,
    server?.ice[run.position.iceIndex]?.instanceId,
  );
}

export function currentRunHasFutureVisibleIce(input: AiDecisionInput): boolean {
  return currentRunRemainingIce(input).some(
    (ice) => ice.known && ice.rezzed === true,
  );
}

export function runnerReachedAccessMovement(input: AiDecisionInput): boolean {
  const run = input.playerView.run;
  return (
    input.playerView.timingPoint === "run.jack_out_window" &&
    run?.phase === "movement" &&
    run.position?.kind === "server"
  );
}

/** Price only the remaining current subroutines plus the future layers.
 * An interrupted choice has no current encounter continuation to spend on. */
export function currentRunOutstandingIce(
  input: AiDecisionInput,
): VisibleCard[] {
  const encounteredIce = currentEncounteredIceCard(input);
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    !encounteredIce?.known ||
    !encounteredIce.rezzed ||
    !encounteredIce.effectiveRunQuote ||
    !input.legalActions.some(
      (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
    )
  )
    return currentRunRemainingIce(input);
  const unbroken = currentEncounterUnbrokenSubroutineIndexes(input);
  const remainingEncounter = {
    ...encounteredIce,
    effectiveRunQuote: {
      ...encounteredIce.effectiveRunQuote,
      subroutines: encounteredIce.effectiveRunQuote.subroutines.filter(
        (_, index) => unbroken.has(index),
      ),
    },
  };
  return uniqueBy(
    [...currentRunRemainingIce(input), remainingEncounter],
    (ice) => ice.instanceId,
  );
}
