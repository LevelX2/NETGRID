import type {
  GameState,
  LegalAction,
  VisibleCorpEncounterStrengthPreparationQuote,
} from "@netgrid/shared";
import { cardSpecImplementationDefinitionIds } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { quoteCorpRootRezCost } from "../payment";
import { cloneGameStateForAction } from "../apply-action-state";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { visibleCurrentIceBreakExchange } from "./visible-rez-resource-exchange-quote";

const closed = (v: object, keys: readonly string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const requiredImplementations = new Set(cardSpecImplementationDefinitionIds());
const mechanics = (v: object) =>
  JSON.stringify(
    Object.fromEntries(Object.entries(v).filter(([key]) => key !== "label")),
  );

/** A bounded conditional potential, not a future action/legality or run result.
 * No run, future action ID or opponent choice is manufactured. Every actual
 * later rez/activation must be offered and requoted in its real window. */
export function visibleEncounterStrengthPreparationQuote(
  state: GameState,
  action: LegalAction,
): VisibleCorpEncounterStrengthPreparationQuote | undefined {
  if (
    action.side !== "corp" ||
    !["install_card", "rez_card"].includes(action.type)
  )
    return undefined;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  if (!definition || definition.type !== "upgrade") return undefined;
  const bindings = activatedAbilityBindingsForDefinition(definition).filter(
    ({ ability }) =>
      ability.effects.some(
        (e) => e.kind === "add_current_encounter_ice_strength",
      ),
  );
  if (bindings.length !== 1) return undefined;
  const { ability, capabilityKey } = bindings[0]!;
  const context: "install" | "rez" =
    action.type === "install_card" ? "install" : "rez";
  const sourceServerId =
    source.zone.side === "corp" && source.zone.zone === "serverRoot"
      ? source.zone.serverId
      : null;
  const target =
    context === "install" ? action.payload?.serverId : sourceServerId;
  if (typeof target !== "string")
    throw new Error(
      "Encounter strength preparation has no source/target fort.",
    );
  const server = state.corp.servers.find((s) => s.id === target);
  const binding = {
    schemaVersion: 1 as const,
    kind: "prepare_encounter_strength" as const,
    condition: "same_board_and_visible_runner_budget" as const,
    context,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: source.definitionId,
    sourceServerId,
    targetServerId:
      target as VisibleCorpEncounterStrengthPreparationQuote["targetServerId"],
    iceOrder: [...(server?.ice ?? [])],
    capabilityKey,
    sourceTrashed: ability.costs.some((cost) => cost.kind === "trash_source"),
    expires: "encounter_end" as const,
  };
  const incomplete = (
    reason: string,
  ): VisibleCorpEncounterStrengthPreparationQuote => ({
    ...binding,
    complete: false,
    reason,
  });
  // Visibility is checked before any opposing definition lookup or future fact.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return incomplete("installed_runner_visibility_unproven");
  if (
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.rezzed
  )
    return incomplete("source_or_action_binding_invalid");
  if (!server || server.ice.length !== 1)
    return incomplete("single_installed_ice_required");
  const iceId = server.ice[0]!,
    ice = state.cardInstances[iceId];
  const iceDefinition = ice && CARD_DEFINITIONS_BY_ID[ice.definitionId];
  if (
    !ice?.rezzed ||
    ice.zone.side !== "corp" ||
    ice.zone.zone !== "serverIce" ||
    ice.zone.serverId !== server.id ||
    !iceDefinition ||
    iceDefinition.type !== "ice"
  )
    return incomplete("rezzed_target_required");
  if (
    context === "install"
      ? state.run !== undefined ||
        state.timingPoint !== "corp_action.main" ||
        source.zone.zone !== "hq" ||
        !state.corp.hq.includes(action.source) ||
        action.payload?.cardId !== action.source ||
        action.payload?.placement !== "root" ||
        action.payload?.replacesRootAsset === true ||
        action.payload?.regionReplacementWarning === true
      : sourceServerId !== server.id ||
        !server.root.includes(action.source) ||
        state.timingPoint !== "run.approach_ice" ||
        state.run?.position.kind !== "ice" ||
        state.run.position.serverId !== server.id ||
        state.run.approachedIceId !== iceId ||
        state.run.position.iceIndex !== 0 ||
        state.run.bypassFirstIceRemaining === true ||
        state.run.nextEncounterNoBreakSubroutines === true ||
        state.run.secretSpendGuessRunAutoPassIceId === iceId
  )
    return incomplete("not_bound_install_or_current_approach");
  const implementation = cardImplementationForDefinitionId(source.definitionId),
    effect = ability.effects[0];
  if (
    !implementation ||
    implementation.cardDefinitionId !== source.definitionId ||
    !closed(implementation, ["cardDefinitionId", "unique", "abilities"]) ||
    implementation.abilities?.length !== 1 ||
    mechanics(implementation.abilities[0]!) !== mechanics(ability) ||
    (implementation.unique &&
      (!closed(implementation.unique, ["kind", "controller"]) ||
        implementation.unique.kind !== "unique_by_title" ||
        implementation.unique.controller !== "corp")) ||
    !closed(ability, [
      "capabilityKey",
      "addressability",
      "kind",
      "timing",
      "costs",
      "effects",
      "label",
    ]) ||
    ability.kind !== "activated" ||
    ability.timing !== "corp_encounter" ||
    ability.effects.length !== 1 ||
    effect?.kind !== "add_current_encounter_ice_strength" ||
    !closed(effect, ["kind", "target", "amount", "expires", "visibility"]) ||
    effect.target !== "encountered_ice_on_source_fort" ||
    effect.expires !== "encounter_end" ||
    effect.visibility !== "public" ||
    !integer(effect.amount) ||
    effect.amount === 0 ||
    ability.costs.filter((c) => c.kind === "trash_source" && c.amount === 1)
      .length !== 1 ||
    ability.costs.some(
      (c) =>
        !closed(c, ["kind", "amount"]) ||
        !["credit", "trash_source"].includes(c.kind) ||
        (c.kind === "trash_source" && c.amount !== 1) ||
        !integer(c.amount),
    ) ||
    Object.values(state.cardInstances).some((c) => c.hostedOn === action.source)
  )
    return incomplete("source_cost_or_lifecycle_projection_required");
  const iceImplementation = cardImplementationForDefinitionId(ice.definitionId);
  if (
    (requiredImplementations.has(ice.definitionId) && !iceImplementation) ||
    (iceImplementation && !closed(iceImplementation, ["cardDefinitionId"])) ||
    (iceImplementation &&
      iceImplementation.cardDefinitionId !== ice.definitionId) ||
    iceDefinition.strengthModel.kind !== "fixed" ||
    !closed(iceDefinition.strengthModel, ["kind", "value"]) ||
    !iceDefinition.subroutines?.length ||
    iceDefinition.subroutines.some(
      (s) => s.type !== "end_the_run" || !closed(s, ["id", "type"]),
    )
  )
    return incomplete("fixed_end_the_run_ice_required");
  if (!backgroundIsLocal(state, action.source, iceId))
    return incomplete("background_transition_projection_required");
  if (
    action.costs.some(
      (c) =>
        !closed(
          c,
          context === "install" ? ["credits", "clicks"] : ["credits"],
        ) ||
        (c.credits !== undefined && !integer(c.credits)) ||
        (c.clicks !== undefined && !integer(c.clicks)),
    )
  )
    return incomplete("additional_setup_cost_projection_required");
  const actionCredits = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
    actionClicks = action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0);
  const projected = cloneGameStateForAction(state);
  if (context === "install") {
    projected.corp.hq = projected.corp.hq.filter((id) => id !== action.source);
    projected.corp.servers
      .find((s) => s.id === server.id)!
      .root.push(action.source);
    projected.cardInstances[action.source]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: server.id,
    };
  }
  const rez = quoteCorpRootRezCost(projected, action.source);
  if (
    rez.costs.some((c) => !closed(c, ["credits"]) || !integer(c.credits)) ||
    !integer(rez.finalCredits) ||
    (context === "rez" && actionCredits !== rez.finalCredits)
  )
    return incomplete("additional_rez_cost_projection_required");
  const rezCredits = rez.finalCredits,
    activationCredits = ability.costs.reduce(
      (n, c) => n + (c.kind === "credit" ? c.amount : 0),
      0,
    );
  const afterCredits =
    state.corp.credits -
    (context === "install" ? actionCredits : 0) -
    rezCredits -
    activationCredits;
  if (afterCredits < 0 || state.corp.clicks < actionClicks)
    return incomplete("preparation_and_activation_not_funded");
  const visible = visibleCorpCard(state, iceId, "corp", "ice");
  const before = visibleEffectiveIceRunQuote(state, iceId, visible, 0);
  const after = visibleEffectiveIceRunQuote(
    state,
    iceId,
    visible,
    effect.amount,
  );
  if (
    !before ||
    !after ||
    before.encounterStrength === undefined ||
    after.encounterStrength === undefined
  )
    throw new Error(
      "Encounter strength preparation has no canonical conditional run quote.",
    );
  const remainingEndTheRunCount = before.subroutines.length;
  return {
    ...binding,
    complete: true,
    targetIceInstanceId: iceId,
    targetDefinitionId: ice.definitionId,
    actionCredits,
    actionClicks,
    rezCredits,
    activationCredits,
    corpCreditsAfterPreparationAndUse: afterCredits,
    remainingEndTheRunCount,
    before,
    after,
    beforeExchange: visibleCurrentIceBreakExchange(
      state,
      iceId,
      { ...visible, strength: before.encounterStrength },
      before,
      remainingEndTheRunCount,
    ),
    afterExchange: visibleCurrentIceBreakExchange(
      state,
      iceId,
      { ...visible, strength: after.encounterStrength },
      after,
      remainingEndTheRunCount,
    ),
  };
}

/** Positive transition scope: these sources have no install/rez/trash/entry
 * trigger or passive observer. Access-only tag rules and fixed breaker actions
 * remain local to their actual later access/action. Other families are open. */
function backgroundIsLocal(
  state: GameState,
  sourceId: string,
  targetId: string,
): boolean {
  const corpIds = [
    ...state.corp.servers.flatMap((s) => [...s.ice, ...s.root]),
    ...state.corp.scoreArea,
  ];
  for (const id of corpIds.filter((id) => id !== sourceId && id !== targetId)) {
    const card = state.cardInstances[id]!,
      impl = cardImplementationForDefinitionId(card.definitionId);
    if (!impl) {
      if (requiredImplementations.has(card.definitionId)) return false;
      continue;
    }
    if (
      !closed(impl, ["cardDefinitionId", "accessEffects"]) ||
      impl.accessEffects?.some(
        (a) =>
          !closed(a, [
            "capabilityKey",
            "addressability",
            "kind",
            "sourceZones",
            "revealIfAccessedFrom",
            "effects",
            "visibility",
          ]) ||
          a.kind !== "on_access" ||
          a.effects.some(
            (e) =>
              e.kind !== "add_tags" ||
              !closed(e, ["kind", "recipient", "amount", "visibility"]),
          ),
      )
    )
      return false;
  }
  for (const id of [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]) {
    const impl = cardImplementationForDefinitionId(
      state.cardInstances[id]!.definitionId,
    );
    if (
      !impl ||
      !closed(impl, ["cardDefinitionId", "icebreakerAbilities"]) ||
      !impl.icebreakerAbilities?.length ||
      impl.icebreakerAbilities.some(
        (a) =>
          !closed(a, [
            "capabilityKey",
            "addressability",
            "kind",
            "cost",
            "matches",
            "onSuccessfulBreak",
            "amount",
            "duration",
            "visibility",
          ]) ||
          !["increase_strength", "break_subroutine"].includes(a.kind) ||
          !closed(a.cost, ["kind", "amount"]) ||
          a.cost.kind !== "credit" ||
          !integer(a.cost.amount) ||
          ("matches" in a &&
            (a.matches.kind !== "ice_subtype" ||
              !closed(a.matches, ["kind", "subtype"]))) ||
          ("onSuccessfulBreak" in a &&
            a.onSuccessfulBreak?.some(
              (e) =>
                e.kind !== "lose_bits_from_stealth_sources" ||
                !closed(e, [
                  "kind",
                  "amount",
                  "sourceMode",
                  "optionalIfUnavailable",
                  "trigger",
                ]),
            )),
      )
    )
      return false;
  }
  return true;
}
