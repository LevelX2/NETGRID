import {
  maintenanceEntryRigBasis,
  maintenanceEntryIdentityBasis,
  type GameState,
  type MaintenanceEntryFacts,
  type VisibleCorpIcePostInstallFortIce,
} from "@netgrid/shared";
import { cardSpecImplementationDefinitionIds } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  visibleCorpCard,
  visibleRunnerRigCardForViewer,
  visibleOwnCardForViewer,
} from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { visibleBreakerEncounterQuote } from "./visible-breaker-encounter-quote";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { runnerRunStartLockReason } from "../run/run-start-lock";
import { runnerTraceCounterEffectDefinitions } from "../trace/runner-counter-effects";
import { projectInstalledCorpIceRezCost } from "../payment";
import { visibleCorpIcePostRezRunQuote } from "./visible-post-rez-run-quote";
import { certifyPostInstallRezComposition } from "./post-install-rez-composition";
import { cardCounter } from "../state/turn-flags-counters";

const required = new Set(cardSpecImplementationDefinitionIds());
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const fields = (v: object, keys: readonly string[]) =>
  Object.keys(v).every((k) => keys.includes(k));

/** Called only after the existing closed preparation/background/payment proof.
 * These are facts of its paid clone. No Run, future action or choice is made. */
export function maintenanceEntryFacts(
  state: GameState,
  serverId: string,
): MaintenanceEntryFacts {
  const unavailable = (
    reason: Extract<MaintenanceEntryFacts, { complete: false }>["reason"],
  ): MaintenanceEntryFacts => ({ complete: false, reason });
  if (hasUnprovenInstalledRunnerVisibility(state))
    return unavailable("unproven_runner_visibility");
  if (
    state.eventModificationHarness ||
    state.runnerPermanentMeatDamagePrevention ||
    state.temporaryIceStrengthModifiersUntilEndOfTurn?.length ||
    state.temporaryBreakerStrengthModifiersUntilEndOfTurn?.length ||
    runnerRunStartLockReason(state) ||
    runnerTraceCounterEffectDefinitions().some(
      (e) =>
        e.runStart &&
        cardCounter(state, state.runner.identity, e.counterType) > 0,
    )
  )
    return unavailable("unsupported_entry_mechanics");
  for (const id of [state.corp.identity, state.runner.identity]) {
    const c = state.cardInstances[id];
    if (!c) return unavailable("unsupported_entry_mechanics");
    const impl = cardImplementationForDefinitionId(c.definitionId);
    if (
      impl
        ? impl.cardDefinitionId !== c.definitionId ||
          !fields(impl, ["cardDefinitionId"])
        : required.has(c.definitionId)
    )
      return unavailable("unsupported_entry_mechanics");
  }
  const server = state.corp.servers.find((s) => s.id === serverId);
  const rig = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ].map((id) => visibleRunnerRigCardForViewer(state, id, "corp"));
  if (
    rig.some(
      (c) =>
        !c.known ||
        !c.definitionId ||
        c.owner !== "runner" ||
        c.controller !== "runner",
    )
  )
    return unavailable("unproven_runner_visibility");
  // Counter-dependent strength is outside this first fixed-pump domain.
  // In particular, do not replace a visible negative value with zero.
  if (
    rig.some(
      (c) => cardCounter(state, c.instanceId, "breaker_strength_penalty") > 0,
    )
  )
    return unavailable("unsupported_breaker_effect");
  if (
    rig.some((card) =>
      card.counterDisplays?.some(
        (d) =>
          d.creditPool?.requireSelfBreakerForIcebreakerUse ||
          d.creditPool?.refresh?.timing === "run_start",
      ),
    )
  )
    return unavailable("unsupported_entry_mechanics");
  const rigBasis = maintenanceEntryRigBasis(rig);
  if (
    rigBasis.some(
      (c) =>
        (c.strengthAfterEncounter !== null &&
          c.strengthAfterEncounter !== c.strength) ||
        c.pools.some(
          (p) =>
            p.requiresHostedBreaker ||
            p.requiresSelf ||
            p.uses.length !== 1 ||
            !["restricted_credit", "recurring_credit"].includes(p.kind),
        ),
    )
  )
    return unavailable("unsupported_entry_mechanics");
  const ice: Extract<MaintenanceEntryFacts, { complete: true }>["ice"] = [];
  const composition: VisibleCorpIcePostInstallFortIce[] = [];
  if (
    (server?.ice ?? []).filter((id) => state.cardInstances[id]?.rezzed !== true)
      .length > 1
  )
    return unavailable("multiple_unrezzed_ice");
  for (const id of [...(server?.ice ?? [])].reverse()) {
    const card = visibleCorpCard(state, id, "corp", "ice");
    const currentRezzed = state.cardInstances[id]?.rezzed === true;
    const cost = currentRezzed
      ? undefined
      : projectInstalledCorpIceRezCost(state, id);
    const post = currentRezzed
      ? undefined
      : visibleCorpIcePostRezRunQuote(state, id, card);
    let fixedRez: (typeof ice)[number]["fixedRez"] = null;
    if (!currentRezzed) {
      if (
        !cost?.complete ||
        cost.context !== "installed" ||
        cost.costKind !== "fixed" ||
        cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
        !post?.complete ||
        !fields(post, [
          "context",
          "cardId",
          "iceDefinitionId",
          "targetServerId",
          "projectedServerId",
          "expiresAtStateVersion",
          "complete",
          "effectiveRunQuote",
        ])
      )
        return unavailable("unsupported_entry_mechanics");
      fixedRez = { costQuote: cost, postRezQuote: post };
    }
    const runQuote = currentRezzed
      ? visibleEffectiveIceRunQuote(state, id, card)
      : fixedRez?.postRezQuote.effectiveRunQuote;
    const impl =
      card.definitionId && cardImplementationForDefinitionId(card.definitionId);
    // Encounter/pass/lifecycle/random or dynamic card families are outside this
    // static domain even when a scalar strength happens to be visible.
    if (
      !card.known ||
      !card.definitionId ||
      !Array.isArray(card.subtypes) ||
      !runQuote ||
      (impl &&
        (impl.cardDefinitionId !== card.definitionId ||
          !fields(impl, ["cardDefinitionId"]))) ||
      (!impl && required.has(card.definitionId))
    )
      return unavailable("unsupported_entry_mechanics");
    if (
      !fields(runQuote, [
        "iceInstanceId",
        "iceDefinitionId",
        "effectiveStrength",
        "encounterStrength",
        "iceGeometry",
        "subroutines",
      ]) ||
      runQuote.effectiveStrength !== runQuote.encounterStrength ||
      !runQuote.subroutines.every((s) => {
        if (
          !fields(s, [
            "id",
            "type",
            "amount",
            "damageType",
            "preventable",
            "sourceDefinitionId",
            "sourceTitle",
            "textSource",
            "unbrokenRunEffect",
          ]) ||
          (s.preventable !== undefined &&
            (s.type !== "do_damage" || typeof s.preventable !== "boolean")) ||
          (s.unbrokenRunEffect !== undefined &&
            !(
              (s.type === "do_damage" &&
                fields(s.unbrokenRunEffect, ["causesDamageOrProgramTrash"]) &&
                s.unbrokenRunEffect.causesDamageOrProgramTrash === true) ||
              (s.type === "set_next_encounter_no_break_subroutines" &&
                fields(s.unbrokenRunEffect, ["preventsFutureBreaking"]) &&
                s.unbrokenRunEffect.preventsFutureBreaking === true)
            ))
        )
          return false;
        return s.type === "set_next_encounter_no_break_subroutines"
          ? s.amount === undefined &&
              s.damageType === undefined &&
              s.unbrokenRunEffect?.preventsFutureBreaking === true
          : s.type === "end_the_run"
            ? s.amount === undefined && s.damageType === undefined
            : s.type === "do_damage"
              ? integer(s.amount) &&
                ["net", "core"].includes(s.damageType ?? "")
              : s.type === "end_the_run_unless_runner_pays" &&
                integer(s.amount) &&
                s.damageType === undefined;
      })
    )
      return unavailable("unsupported_entry_mechanics");
    if (runQuote.subroutines.length > 10)
      return unavailable("entry_domain_limit");
    const breakers: (typeof ice)[number]["breakers"] = [];
    for (const runner of rig) {
      const runnerImpl = cardImplementationForDefinitionId(
        runner.definitionId!,
      );
      if (!runnerImpl?.icebreakerAbilities?.length) continue;
      if (runnerImpl.icebreakerCreditSourceRestriction)
        return unavailable("unsupported_breaker_effect");
      if (!integer(runner.strength))
        return unavailable("unsupported_breaker_effect");
      const q = visibleBreakerEncounterQuote({
        breakerDefinitionId: runner.definitionId!,
        breakerInstanceId: runner.instanceId,
        breakerStrength: runner.strength,
        iceDefinitionId: card.definitionId,
        iceGeometry: runQuote.iceGeometry,
        iceInstanceId: id,
        iceSubtypes: card.subtypes,
        subroutines: runQuote.subroutines,
      });
      if (
        !q ||
        q.fullBreakSourceStrain !== undefined ||
        q.randomRunStrength ||
        q.stateChangesAfterUse.length ||
        q.coverageStatus === "requires_selection" ||
        q.breakOptions.some((o) => o.consequences.length > 0) ||
        q.pumpOptions.some(
          (p) =>
            p.duration !== "current_encounter" ||
            p.consequences.some(
              (c) =>
                c.kind !== "increase_breaker_strength" ||
                c.duration !== "current_encounter" ||
                c.amount !== p.strengthGain,
            ),
        )
      )
        return unavailable("unsupported_breaker_effect");
      breakers.push({
        instanceId: runner.instanceId,
        definitionId: runner.definitionId!,
        effectiveStrength: q.effectiveStrength,
        subtypes: [...(runner.subtypes ?? [])],
        pumps: q.pumpOptions.map((p) => ({
          creditCost: p.creditCost,
          strengthGain: p.strengthGain,
        })),
        breaks: q.breakOptions.map((b) => ({
          indexes: [...b.breakableSubroutineIndexes],
          creditCost: b.creditCost,
          maximumSubroutinesPerUse: b.maximumSubroutinesPerUse,
        })),
      });
    }
    ice.push({
      instanceId: id,
      definitionId: card.definitionId,
      subtypes: [...(card.subtypes ?? [])],
      runQuote,
      breakers,
      currentRezzed,
      fixedRez,
    });
    const base = {
      ...card,
      known: true as const,
      definitionId: card.definitionId,
      type: "ice" as const,
    };
    composition.push(
      fixedRez
        ? {
            ...base,
            rezzed: false,
            effectiveRezCostQuote: fixedRez.costQuote,
            effectivePostRezRunQuote: fixedRez.postRezQuote,
          }
        : { ...base, rezzed: true, effectiveRunQuote: runQuote },
    );
  }
  const conditional = ice.find((i) => !i.currentRezzed);
  const rezComposition = conditional
    ? certifyPostInstallRezComposition(state, composition)
    : null;
  if (rezComposition?.status === "not_certified")
    return unavailable("uncertified_rez_composition");
  return {
    complete: true,
    domain: "static_fixed_rez_profiles_etr_damage_paystop_next_lock_v2",
    rezComposition,
    profiles: [
      { kind: "current", rezIceInstanceId: null, additionalRezCredits: 0 },
      ...(conditional
        ? [
            {
              kind: "fixed_rez" as const,
              rezIceInstanceId: conditional.instanceId,
              additionalRezCredits:
                conditional.fixedRez!.costQuote.finalCredits,
            },
          ]
        : []),
    ],
    condition: "same_prepared_board_rig_and_cash_no_intervening_actions",
    runnerHandCount: state.runner.grip.length,
    badPublicityCredits: state.corp.badPublicity,
    identities: {
      corp: maintenanceEntryIdentityBasis(
        visibleOwnCardForViewer(state, state.corp.identity, "corp"),
      ),
      runner: maintenanceEntryIdentityBasis(
        visibleOwnCardForViewer(state, state.runner.identity, "corp"),
      ),
    },
    preparedRootOrder: [...(server?.root ?? [])],
    rig: rigBasis,
    ice,
  };
}
