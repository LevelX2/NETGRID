import { hostedArchivesIce } from "../../mechanics/corp-archives-ice-host-state";
import { subroutineTextSource } from "./subroutine-text-source";
import { breakRestrictedByRunnerResources } from "../run/runner-trace-subroutine-restriction";
import {
  totalPublicRunnerIcebreakerCounters,
  visibleRunnerIcebreaker,
} from "../../ability-engine/public-runner-icebreaker-counters";
import { dieEndRunSuccessCount } from "../run/public-ice-run-derivation";
import { quoteStealthLossPerSource } from "../run/stealth-loss-per-source";
import { runnerIcebreakerCounterConditionMet } from "../../mechanics/encounter-icebreaker-counter";
import { lastIcePassageConditionQuote } from "../run/ice-passage-history";
import { printedDieRewardParameters } from "@netgrid/cards/engine";
import {
  installedCardEncounterProjection,
  preparedIceEncounterQuote,
} from "./installed-card-encounter-projection";
import type { RunEncounterStrengthEffect } from "@netgrid/shared";
import { conditionalIcebreakerStrengthQuote } from "./conditional-icebreaker-strength-quote";
import { runnerIceStrengthReductionsIgnored } from "../../ability-engine/encounter-ice-strength";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { faceupRunnerControlledProgramIds } from "../../mechanics/runner-program-targets";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type SubroutineDefinition,
  type TraceSuccessEffect,
  type VisibleCard,
  type VisibleConditionalEncounterEffect,
  type VisibleEffectiveIceRunQuote,
  type VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import { dynamicSubroutineAttributionFor } from "../../ability-engine/additional-subroutine-modifiers";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { quoteBreakSubroutineCostModifiers } from "../../ability-engine/break-subroutine-cost-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { iceEncounterGeometry } from "../run/ice-encounter-geometry";
import { isAccessPointIce } from "../run/trode-set";
import { effectiveIceRunSubroutines } from "../run/effective-ice-run-subroutines";
import { publicEncounterTemporaryTraceCreditsForIce } from "../run/public-ice-run-derivation";
import {
  visibleIceEncounterStrength,
  visibleConditionalEncounterIceStrength,
} from "./card-view";

export function visibleEffectiveIceRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  conditionalEncounterStrength?: number,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): VisibleEffectiveIceRunQuote | undefined {
  const definitionId = visibleIce.definitionId;
  if (
    !visibleIce.known ||
    !definitionId ||
    (visibleIce.rezzed !== true &&
      !isCurrentTemporaryIceEncounter(state, iceId))
  )
    return undefined;
  const definition = CARD_DEFINITIONS_BY_ID[definitionId];
  if (!definition || definition.type !== "ice") return undefined;
  const projection = installedCardEncounterProjection(state, iceId);
  if (!projection.complete) return undefined;
  const encounterState = projection.state;
  const snapshot =
    encounterState.run?.encounteredIceId === iceId
      ? encounterState.run.encounterInstalledCardSnapshot
      : undefined;
  const protectedRun =
    prospectiveRunEffect?.ignoreApSubroutinesAndNetCoreDamage === true ||
    (encounterState.run?.ignoreApSubroutinesAndNetCoreDamage === true &&
      (encounterState.run.encounteredIceId === iceId ||
        iceIsOnCurrentRunServer(encounterState, iceId)));

  const subroutines = effectiveIceRunSubroutines(
    encounterState,
    iceId,
    definition,
  )
    .filter(() => !protectedRun || !isAccessPointIce(definition))
    .map((subroutine, index) => {
      const additionalBreakCost =
        subroutine.type === "initiate_trace" ||
        encounterState.run?.paidBreakerTracePrevention?.iceId === iceId
          ? quoteBreakSubroutineCostModifiers(
              encounterState,
              iceId,
              1,
              undefined,
              [subroutine.type],
              [index],
            ).selectedSubroutineAdditionalCost
          : 0;
      return {
        ...visibleEffectiveSubroutine(subroutine, {
          definitionId,
          title: definition.title,
          state,
          iceId,
        }),
        ...(protectedRun &&
        (subroutine.type === "do_damage" ||
          subroutine.type === "random_damage") &&
        (subroutine.damageType ?? "net") !== "meat"
          ? { amount: 0 }
          : {}),
        ...(additionalBreakCost > 0 ? { additionalBreakCost } : {}),
        ...(subroutine.programTarget === "faceup_runner_controlled_programs"
          ? {
              programTarget: subroutine.programTarget,
              eligibleProgramTargetCount:
                faceupRunnerControlledProgramIds(state).length,
            }
          : {}),
      };
    });
  const breakCostQuote = quoteBreakSubroutineCostModifiers(
    state,
    iceId,
    1,
    undefined,
    [],
    [],
    iceIsOnCurrentRunServer(state, iceId),
  );
  const breakSubroutineAdditionalCostPerSubroutine =
    breakCostQuote.perSubroutineAdditionalCost;
  const encounterTemporaryTraceCredits =
    publicEncounterTemporaryTraceCreditsForIce(state, iceId);
  const conditionalEncounterEffects = visibleConditionalEncounterEffects(
    definitionId,
  ).filter(
    (effect) =>
      effect.kind !== "random_encounter_subtype" ||
      state.run?.phase !== "encounter_ice" ||
      state.run.encounteredIceId !== iceId,
  );
  const paidRoll =
    cardImplementationForDefinitionId(definitionId)?.iceEncounter;
  const paidReserve = state.cardInstances[iceId]?.variableIceState;
  if (
    paidRoll?.kind === "roll_paid_rez_value_dice_to_end_run" &&
    paidReserve?.family === "x_counters" &&
    paidReserve.value > 0 &&
    (state.run?.phase !== "encounter_ice" ||
      state.run.encounteredIceId !== iceId)
  )
    conditionalEncounterEffects.push({
      kind: "random_encounter_run_end",
      diceCount: paidReserve.value,
      dieFaces: paidRoll.dieFaces,
      endingFaceCount: paidRoll.runEndingResults.length,
    });
  const conditionalStrength = conditionalIcebreakerStrengthQuote(state, iceId);
  const preparedIceEncounter = preparedIceEncounterQuote(state, iceId);

  return {
    iceInstanceId: visibleIce.instanceId,
    iceDefinitionId: definitionId,
    ...(preparedIceEncounter ? { preparedIceEncounter } : {}),
    ...(snapshot
      ? {
          installedCardEncounter: {
            assumption: projection.current
              ? ("current_encounter" as const)
              : ("same_installed_cards_at_entry" as const),
            stateVersion: state.stateVersion,
            sourceCardInstanceId: iceId,
            sourceDefinitionId: definitionId,
            installedCount: snapshot.installedCount,
            value: snapshot.value,
          },
        }
      : {}),
    ...(conditionalStrength
      ? { conditionalIcebreakerStrength: conditionalStrength }
      : {}),
    ...(runnerIceStrengthReductionsIgnored(state, iceId)
      ? { runnerStrengthReductionsIgnored: true as const }
      : {}),
    ...(() => {
      const iceGeometry = iceEncounterGeometry(state, iceId);
      return iceGeometry ? { iceGeometry } : {};
    })(),
    effectiveStrength:
      conditionalEncounterStrength === undefined
        ? Math.floor(visibleIce.strength ?? 0)
        : visibleConditionalEncounterIceStrength(
            state,
            iceId,
            conditionalEncounterStrength,
            prospectiveRunEffect,
          ),
    ...(state.cardInstances[iceId]?.rezzed === true
      ? {
          encounterStrength:
            conditionalEncounterStrength === undefined
              ? visibleIceEncounterStrength(
                  encounterState,
                  iceId,
                  prospectiveRunEffect,
                )
              : visibleConditionalEncounterIceStrength(
                  encounterState,
                  iceId,
                  conditionalEncounterStrength,
                  prospectiveRunEffect,
                ),
        }
      : {}),
    subroutines,
    ...(breakSubroutineAdditionalCostPerSubroutine > 0
      ? { breakSubroutineAdditionalCostPerSubroutine }
      : {}),
    ...(breakCostQuote.modifiers.length > 0
      ? {
          breakSubroutineCostSourceDefinitionIds: breakCostQuote.modifiers.map(
            (modifier) => modifier.sourceDefinitionId,
          ),
          breakSubroutineCostSourceTitles: breakCostQuote.modifiers.map(
            (modifier) => modifier.sourceTitle,
          ),
          ...(breakCostQuote.modifiers.some((modifier) => modifier.runDuration)
            ? {
                breakSubroutineRunDurationSourceIndexes:
                  breakCostQuote.modifiers.flatMap((modifier, index) =>
                    modifier.runDuration ? [index] : [],
                  ),
              }
            : {}),
        }
      : {}),
    ...(encounterTemporaryTraceCredits
      ? {
          encounterTemporaryTraceCredits,
        }
      : {}),
    ...(conditionalEncounterEffects.length > 0
      ? { conditionalEncounterEffects }
      : {}),
  };
}

export function visibleEffectiveEncounteredIceRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
): VisibleEffectiveIceRunQuote | undefined {
  if (state.run?.encounteredIceId !== iceId || !visibleIce.known) {
    return undefined;
  }
  return visibleEffectiveIceRunQuote(state, iceId, visibleIce);
}

function visibleConditionalEncounterEffects(
  definitionId: VisibleCard["definitionId"],
): VisibleConditionalEncounterEffect[] {
  if (!definitionId) return [];
  const implementation = cardImplementationForDefinitionId(definitionId);
  if (!implementation) return [];
  const effects: VisibleConditionalEncounterEffect[] = [];
  for (const ability of implementation.abilities ?? []) {
    if (ability.kind !== "activated" || ability.timing !== "corp_encounter") {
      continue;
    }
    if (
      !ability.effects.some(
        (effect) =>
          effect.kind === "add_current_encounter_additional_subroutine" &&
          effect.subroutine.kind === "end_the_run" &&
          effect.visibility === "public",
      )
    ) {
      continue;
    }
    const creditCost = ability.costs.reduce(
      (sum, cost) =>
        sum +
        (cost.kind === "credit" ? Math.max(0, Math.floor(cost.amount)) : 0),
      0,
    );
    if (creditCost > 0) {
      effects.push({
        kind: "corp_paid_add_end_the_run_subroutine",
        creditCost,
      });
    }
  }
  const randomEncounter = implementation.iceEncounter;
  if (randomEncounter?.kind === "roll_die_set_ice_subtype") {
    effects.push({
      kind: "random_encounter_subtype",
      dieFaces: 6,
      subtypesByPair: randomEncounter.subtypesByPair,
    });
  }
  if (randomEncounter?.kind === "roll_die_strength_or_derez_auto_pass") {
    effects.push({
      kind: "random_strength_or_derez_auto_pass",
      dieFaces: randomEncounter.dieFaces,
      autoPassResult: randomEncounter.successValue,
      maxStrengthBonus: Math.max(0, randomEncounter.successValue - 1),
    });
  }
  return effects;
}

function iceIsOnCurrentRunServer(
  state: GameState,
  iceId: CardInstanceId,
): boolean {
  const run = state.run;
  const zone = state.cardInstances[iceId]?.zone;
  return (
    Boolean(run) &&
    zone?.side === "corp" &&
    zone.zone === "serverIce" &&
    zone.serverId === run?.attackedServerId
  );
}

function visibleEffectiveSubroutine(
  subroutine: SubroutineDefinition,
  source: {
    definitionId: CardDefinitionId;
    title: string;
    state: GameState;
    iceId: CardInstanceId;
  },
): VisibleEffectiveSubroutine {
  const dynamic = dynamicSubroutineAttributionFor(subroutine);
  const unbrokenRunEffect = visibleUnbrokenRunEffectForSubroutine(
    subroutine,
    source.state,
    source.iceId,
  );
  const sourceDefinitionId = dynamic?.sourceDefinitionId ?? source.definitionId;
  const sourceTitle = dynamic?.sourceTitle ?? source.title;
  const textSource = subroutineTextSource(source.state, subroutine);
  return {
    id: subroutine.id,
    type: subroutine.type,
    ...(textSource ? { textSource } : {}),
    ...(subroutine.type === "corp_burn_hosted_ice_trash_program"
      ? { publicHostedIceForProgramTrash: hostedArchivesIce(source.state, source.iceId).length }
      : {}),
    ...(subroutine.type === "first_encounter_outermost_rewind"
      ? { firstOutermostRewindAvailable: source.state.run?.encounteredIceId === source.iceId
        ? source.state.run.firstOutermostRewindCurrentSourceId === source.iceId && !source.state.run.firstOutermostRewindChoice
        : !source.state.run?.firstOutermostRewindEncounteredIds?.includes(source.iceId) }
      : {}),
    ...(subroutine.runnerSelectedTrashTargetType
      ? { runnerSelectedTrashTargetType: subroutine.runnerSelectedTrashTargetType }
      : {}),
    ...(breakRestrictedByRunnerResources(source.state, subroutine) ? { runnerBreakProhibited: true as const } : {}),
    ...(subroutine.type === "roll_below_runner_icebreaker_counter_to_end_run"
      ? { randomEndRunSuccesses: dieEndRunSuccessCount(subroutine) }
      : {}),
    ...(subroutine.type === "end_the_run_if_runner_icebreaker_counter" ||
    subroutine.type === "add_icebreaker_counter_if_runner_icebreaker_counter"
      ? {
          runnerIcebreakerCounterConditionMet:
            runnerIcebreakerCounterConditionMet(source.state, subroutine),
        }
      : {}),
    ...(subroutine.type === "end_the_run_if_last_passage_resolved"
      ? {
          lastPassageCondition: lastIcePassageConditionQuote(
            source.state,
            source.iceId,
          ),
        }
      : {}),
    ...(subroutine.type === "roll_die_credit_or_optional_draw"
      ? { dieReward: printedDieRewardParameters(subroutine) }
      : {}),
    ...(subroutine.modes
      ? {
          modes: subroutine.modes.map((mode) => ({
            id: mode.id,
            costs: structuredClone(mode.costs),
            subroutine: visibleEffectiveSubroutine(mode.subroutine, source),
          })),
        }
      : {}),
    ...(subroutine.type === "runner_lose_stealth_credits_from_each_source"
      ? {
          amount: quoteStealthLossPerSource(
            source.state,
            subroutine.amount,
          ).reduce((sum, loss) => sum + loss.amount, 0),
        }
      : subroutine.jackOutCostPerRunnerIcebreakerCounter === "rip"
        ? {
            amount:
              (subroutine.amount ?? 0) *
              totalPublicRunnerIcebreakerCounters(source.state, "rip"),
          }
        : subroutine.amount !== undefined
          ? { amount: subroutine.amount }
          : {}),
    ...(subroutine.damageType !== undefined
      ? { damageType: subroutine.damageType }
      : {}),
    ...(subroutine.endRunAfterDamage === true
      ? { endRunAfterDamage: true as const }
      : {}),
    ...(subroutine.preventable !== undefined
      ? { preventable: subroutine.preventable }
      : {}),
    ...(subroutine.traceLimit !== undefined
      ? { traceLimit: subroutine.traceLimit }
      : {}),
    ...(subroutine.traceLimit !== undefined
      ? { traceLimit: subroutine.traceLimit }
      : {}),
    ...(subroutine.runFutureStrengthCancelPaymentAmount !== undefined
      ? {
          runFutureStrengthCancelPaymentAmount:
            subroutine.runFutureStrengthCancelPaymentAmount,
        }
      : {}),
    ...(subroutine.traceSuccessEffect
      ? { traceSuccessEffect: subroutine.traceSuccessEffect }
      : {}),
    ...(subroutine.deflectorTarget
      ? { deflectorTarget: subroutine.deflectorTarget }
      : {}),
    ...(subroutine.deflectorCost !== undefined
      ? { deflectorCost: subroutine.deflectorCost }
      : {}),
    ...(subroutine.deflectorAutoBreakIfNoTarget !== undefined
      ? {
          deflectorAutoBreakIfNoTarget: subroutine.deflectorAutoBreakIfNoTarget,
        }
      : {}),
    ...(subroutine.breakTags
      ? { breakTags: subroutine.breakTags.slice() }
      : {}),
    sourceDefinitionId,
    sourceTitle,
    ...(dynamic
      ? {
          dynamicSourceKind:
            dynamic.runDuration === true
              ? "run_duration_additional_subroutine"
              : "additional_subroutine",
        }
      : {}),
    ...(unbrokenRunEffect ? { unbrokenRunEffect } : {}),
  };
}

function visibleUnbrokenRunEffectForSubroutine(
  subroutine: SubroutineDefinition,
  state: GameState,
  iceId: CardInstanceId,
): VisibleEffectiveSubroutine["unbrokenRunEffect"] | undefined {
  const amount = Math.max(0, Math.floor(subroutine.amount ?? 0));
  const traceSuccessEffect =
    subroutine.type === "initiate_trace"
      ? visibleUnbrokenRunEffectForTraceSuccess(subroutine.traceSuccessEffect)
      : undefined;
  if (traceSuccessEffect) return traceSuccessEffect;
  switch (subroutine.type) {
    case "set_run_future_end_the_run_subroutine":
      return { addsFutureEndTheRunSubroutines: 1 };
    case "set_run_unbroken_subroutine_damage":
      return amount > 0 ? { causesDamageOrProgramTrash: true } : undefined;
    case "set_run_rip_break_subroutine_cost_modifier": {
      // A breaker already used on this ICE will be marked when it passes,
      // even if the surcharge is not active yet. No hidden rig data is read.
      const willMark =
        state.run?.encounteredIceId === iceId &&
        (state.run.usedIcebreakerIdsThisEncounter ?? []).some((id) =>
          visibleRunnerIcebreaker(state, id),
        );
      return amount > 0 &&
        (willMark || totalPublicRunnerIcebreakerCounters(state, "rip") > 0)
        ? { increasesFutureBreakCostPerSubroutine: amount }
        : undefined;
    }
    case "set_run_break_subroutine_cost_modifier":
      return amount > 0
        ? { increasesFutureBreakCostPerSubroutine: amount }
        : undefined;
    case "set_run_future_strength_bonus":
      return amount > 0 ? { increasesFutureIceStrength: amount } : undefined;
    case "set_next_encounter_no_break_subroutines":
      return { preventsFutureBreaking: true };
    case "set_run_encounter_tax":
      return amount > 0 ? { addsFutureEncounterCost: amount } : undefined;
    case "set_run_jack_out_lock":
      return { preventsJackOut: true };
    case "set_next_encounter_lock":
      return { preventsFutureBreaking: true, preventsJackOut: true };
    case "runner_select_installed_trash":
      return subroutine.runnerSelectedTrashTargetType === "program"
        ? { causesDamageOrProgramTrash: true }
        : undefined;
    case "do_damage":
    case "trash_installed_program":
      return subroutine.amount === 0
        ? undefined
        : { causesDamageOrProgramTrash: true };
    case "set_next_encounter_unless_fully_break_damage":
    case "set_run_pass_rezzed_ice_program_trash":
    case "set_run_active_ice_program_trash":
      return { causesDamageOrProgramTrash: true };
    case "set_runner_run_lock_actions":
      return { createsRunLockOrActionTax: Math.max(1, amount) };
    case "set_runner_forgo_next_action":
    case "end_the_run_and_runner_forgoes_next_action":
      return { createsRunLockOrActionTax: 1 };
    default:
      return undefined;
  }
}
function visibleUnbrokenRunEffectForTraceSuccess(
  effect: TraceSuccessEffect | undefined,
): VisibleEffectiveSubroutine["unbrokenRunEffect"] | undefined {
  if (!effect || effect.type === "none") return undefined;
  switch (effect.type) {
    case "end_run_and_run_lock":
    case "end_run_trash_program_and_run_lock":
      return { createsRunLockOrActionTax: Math.max(1, effect.amount) };
    default:
      return undefined;
  }
}
