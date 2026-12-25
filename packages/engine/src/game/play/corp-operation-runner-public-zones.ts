import { bindChoiceSource } from "@netgrid/shared";
import { runnerCorpTrashProhibition } from "../install/runner-corp-trash-prohibition";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { CardCorpUtilityImplementation } from "../../ability-engine/definition-types";
import {
  createRunnerInstalledTrashImminentEvent,
  openRunnerInstalledTrashPreventionWindow,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-core";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { definitionFor } from "../state/card-server-lookup";
import { publicCardReferences } from "../view/public-card-references";
import {
  finishRunnerPublicZoneDisruption,
  RUNNER_PUBLIC_ZONE_RESOURCE_TRASH,
} from "../state/runner-public-zone-operation";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
type BuildOperationAction = (
  state: GameState,
  side: "corp",
  type: "play_operation",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

type Mode = "trash_resource" | "remove_heap";
type Rule = Extract<
  CardCorpUtilityImplementation,
  { kind: "trash_unique_resource_or_remove_heap_then_bad_publicity" | "trash_open_runner_resource_or_look_grip" }
>;
export function runnerPublicZoneDisruptionTargets(state: GameState, rule: Rule) {
  const result: { id: CardInstanceId; mode: Mode }[] = [];
  for (const id of state.runner.rig.resources) {
    const card = state.cardInstances[id];
    if (
      !card ||
      card.controller !== "runner" ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "rig" ||
      !card.faceup ||
      runnerCorpTrashProhibition(state, id, "corp")
    )
      continue;
    const spec = engineCardByDefinitionId(card.definitionId);
    if (
      spec?.cardType === "resource" &&
      (rule.kind === "trash_open_runner_resource_or_look_grip"
        ? rule.resourceSubtypes.some((subtype) => spec.engine.characteristics.subtypes.includes(subtype))
        : spec.engine.unique?.kind === "unique_by_title" &&
          !spec.engine.characteristics.subtypes.includes("hidden"))
    )
      result.push({ id, mode: "trash_resource" });
  }
  if (rule.kind === "trash_open_runner_resource_or_look_grip") return result;
  for (const id of state.runner.heap) {
    const card = state.cardInstances[id];
    if (
      card?.zone.side === "runner" &&
      card.zone.zone === "heap" &&
      card.faceup
    )
      result.push({ id, mode: "remove_heap" });
  }
  return result;
}

export function runnerPublicZoneDisruptionActions(
  state: GameState,
  build: BuildOperationAction,
  source: CardInstanceId,
  definition: CardDefinition,
  rule: Rule,
) {
  const credits = fixedPlayCostCredits(definition);
  if (state.corp.clicks < 1 || corpGeneralCreditAvailability(state) < credits)
    return [];
  const references = publicCardReferences(state, "corp");
  const actions = runnerPublicZoneDisruptionTargets(state, rule).map(({ id, mode }) => {
    const target = definitionFor(state, id);
    const a = build(
      state,
      "corp",
      "play_operation",
      `${definition.title}: ${target.title}`,
      source,
      [{ clicks: 1, credits }],
      {
        cardId: source,
        targetCardId: id,
        runnerPublicZoneMode: mode,
        runnerPublicZoneBadPublicityQuote: rule.kind === "trash_open_runner_resource_or_look_grip" ? 0 : rule.badPublicity,
        runnerPublicZoneTargetDefinitionId: target.id,
        corpUtilityAbility: rule.kind,
      },
    );
    // The base action key already uses current actor-visible references.
    // Keep the mode suffix in that same namespace, without changing the
    // authoritative native payload used for the actual zone transition.
    const targetRef = state.cardInstances[id]!.owner === "corp"
      ? id
      : references.get(id);
    if (!targetRef) throw new Error("runner_public_zone_target_reference_missing");
    a.actionId += `:${mode}:${targetRef}`;
    a.visibility = "private_to_actor";
    return a;
  });
  if (rule.kind === "trash_open_runner_resource_or_look_grip") {
    const look = build(state, "corp", "play_operation", "Runnerhand ansehen", source,
      [{ clicks: 1, credits }],
      { cardId: source, corpUtilityAbility: rule.kind, runnerPublicZoneMode: "look_grip" });
    look.actionId += ":look_grip";
    look.visibility = "private_to_actor";
    actions.push(look);
  }
  return actions;
}

function openCorpPrivateRunnerGripLook(state: GameState, action: LegalAction, definition: CardDefinition) {
  if (
    action.side !== "corp" || action.type !== "play_operation" ||
    action.payload?.targetCardId !== undefined ||
    state.cardInstances[action.source]?.definitionId !== definition.id ||
    !state.corp.archives.includes(action.source) || state.pendingChoice
  )
    throw Error("operation_private_grip_look_unbound");
  const sourceCardId = action.source;
  const count = state.runner.grip.length;
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_33_private_look",
    privateLookZone: "runner_grip",
    privateLookCount: count,
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
  };
  if (count === 0) return;
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `p3_33_private_look_runner_grip_${version}`,
    source: bindChoiceSource("p3_33.private_look", {
      reason: "corp_operation",
      originId: sourceCardId,
      zone: "runner_grip",
      stateVersion: version,
    }),
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: definition.id,
    stateVersion: version,
    side: "corp",
    kind: "select_cards",
    prompt: "Runnerhand ansehen",
    minSelections: 1,
    maxSelections: 1,
    options: [
      ...state.runner.grip.map((id) => ({
        id: `card_${id}`,
        value: id,
        label: definitionFor(state, id).title,
        publicLabel: "Verdeckte Runner-Karte",
        selectable: false,
      })),
      { id: "done", value: "done", label: "Fertig", publicLabel: "Fertig" },
    ],
    visibility: "hidden_info_barrier",
  };
}

export function resolveRunnerPublicZoneDisruption(
  state: GameState,
  action: LegalAction,
  definition: CardDefinition,
  rule: Rule,
) {
  if (rule.kind === "trash_open_runner_resource_or_look_grip" &&
      action.payload?.runnerPublicZoneMode === "look_grip") {
    openCorpPrivateRunnerGripLook(state, action, definition);
    return;
  }
  const target = runnerPublicZoneDisruptionTargets(state, rule).find(
    ({ id, mode }) =>
      id === action.payload?.targetCardId &&
      mode === action.payload?.runnerPublicZoneMode,
  );
  if (
    action.type !== "play_operation" ||
    action.side !== "corp" ||
    !target ||
    state.cardInstances[action.source]?.definitionId !== definition.id ||
    !state.corp.archives.includes(action.source) ||
    definitionFor(state, target.id).id !==
      action.payload?.runnerPublicZoneTargetDefinitionId
  )
    throw Error("operation_runner_public_zone_target_unbound");
  const id = target.id;
  const instance = state.cardInstances[id]!;
  if (target.mode === "remove_heap") {
    removeFromAllZones(state, id);
    const removed = ensureSpecialZones(state).removedFromGame;
    removed.push(id);
    removed.sort();
    state.cardInstances[id] = {
      ...instance,
      faceup: true,
      zone: {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      },
    };
    finishRunnerPublicZoneDisruption(
      state,
      action,
      action.source,
      instance.definitionId,
      "removed",
    );
    return;
  }
  action.payload = {
    ...action.payload,
    sourceDefinitionId: definition.id,
    runnerPublicZoneSourceDefinitionId: definition.id,
    runnerPublicZoneResult: "attempted",
  };
  if (
    openRunnerInstalledTrashPreventionWindow(
      state,
      action,
      [id],
      RUNNER_PUBLIC_ZONE_RESOURCE_TRASH,
    )
  )
    return;
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    [id],
    RUNNER_PUBLIC_ZONE_RESOURCE_TRASH,
    "sequential",
    action.source,
    definition.id,
  );
  resolveRunnerInstalledTrashImminentEvent(state, event, action, []);
}
