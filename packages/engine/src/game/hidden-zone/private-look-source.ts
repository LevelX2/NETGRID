import {
  readChoiceBindings,
  type CardInstanceId,
  type CardDefinitionId,
  type ChoiceRequest,
  type GameState,
  type LegalAction,
  type RunnerPrivateLookOrigin,
} from "@netgrid/shared";
import { dueVirusLook } from "../turn/runner-start-virus-look";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { publicInstallationOf } from "../state/public-installation";

/** Bind only an authority actually established by the native producer. */
export function bindRunnerPrivateLookOrigin(
  state: GameState,
  sourceCardId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  reason: "ability" | "successful_run" | "post_access" | "access_replacement",
  action?: LegalAction,
): RunnerPrivateLookOrigin {
  const card = state.cardInstances[sourceCardId];
  if (
    !card ||
    card.definitionId !== sourceDefinitionId ||
    card.owner !== "runner" ||
    card.controller !== "runner"
  )
    throw Error("private_look_origin_invalid");
  const runId = reason !== "ability" ? state.run?.runId : undefined;
  if (reason !== "ability" && runId === undefined)
    throw Error("private_look_run_origin_missing");
  const common = {
    openedAtStateVersion: state.stateVersion + 1,
    sourceCardId,
    sourceDefinitionId,
    ...(runId !== undefined ? { runId } : {}),
  };
  if (
    runnerInstalledCardIds(state).includes(sourceCardId) &&
    card.zone.zone === "rig"
  )
    return {
      ...common,
      kind: "installed",
      installation: publicInstallationOf(state, sourceCardId),
    };
  const payment = action?.payload;
  if (
    reason === "ability" &&
    action?.type === "activated_card_ability" &&
    action.side === "runner" &&
    action.abilityRef?.sourceCardInstanceId === sourceCardId &&
    payment?.cardImplementationTrashSourceCost === true &&
    payment.sourceTrashed === true &&
    payment.trashedCardDefinitionId === sourceDefinitionId &&
    card.zone.zone === "heap" &&
    state.runner.heap.includes(sourceCardId)
  )
    return {
      ...common,
      kind: "paid_source_trash",
      paidByActionId: action.actionId,
      sourceAbilityId: action.abilityRef.sourceAbilityId,
    };
  throw Error("private_look_origin_not_authorized");
}

/** Resolves from the persisted choice alone, including after snapshot restore. */
export function validateRunnerPrivateLookOrigin(
  state: GameState,
  choice: ChoiceRequest,
  action: LegalAction,
): void {
  const origin = choice.runnerPrivateLookOrigin;
  const binding = readChoiceBindings(choice.source, "p3_33.private_look");
  if (
    !origin ||
    !binding ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    origin.openedAtStateVersion !== binding.stateVersion ||
    (binding.reason !== "ability" &&
      (!origin.runId || state.run?.runId !== origin.runId)) ||
    (origin.runId !== undefined && state.run?.runId !== origin.runId)
  )
    throw Error("private_look_origin_binding_invalid");
  if (origin.kind === "definition") {
    const look = dueVirusLook(state, origin.sourceDefinitionId);
    const cards = choice.options
      .filter((option) => option.selectable === false)
      .map((option) => option.value);
    if (
      binding.reason !== "ability" ||
      state.activeSide !== "runner" ||
      String(origin.sourceDefinitionId) !== binding.originId ||
      !look ||
      look.zone !== binding.zone ||
      cards.length !== look.count ||
      new Set(cards).size !== cards.length ||
      cards.some(
        (id, index) =>
          typeof id !== "string" ||
          state.cardInstances[id]?.owner !== "corp" ||
          state.cardInstances[id]?.zone.zone !== look.zone ||
          (look.zone === "hq"
            ? !state.corp.hq.includes(id)
            : state.corp.rd[index] !== id),
      )
    )
      throw Error("private_look_definition_origin_invalid");
    return;
  }
  const card = state.cardInstances[origin.sourceCardId];
  if (
    binding.originId !== origin.sourceCardId ||
    !card ||
    card.definitionId !== origin.sourceDefinitionId ||
    card.owner !== "runner" ||
    card.controller !== "runner"
  )
    throw Error("private_look_source_stale");
  switch (origin.kind) {
    case "installed":
      if (
        !runnerInstalledCardIds(state).includes(origin.sourceCardId) ||
        card.zone.zone !== "rig" ||
        card.publicInstallation !== origin.installation
      )
        throw Error("private_look_installed_source_stale");
      return;
    case "paid_source_trash":
      if (
        binding.reason !== "ability" ||
        !origin.paidByActionId ||
        !origin.sourceAbilityId ||
        card.zone.zone !== "heap" ||
        !state.runner.heap.includes(origin.sourceCardId)
      )
        throw Error("private_look_paid_source_stale");
      return;
    default:
      throw Error("private_look_origin_kind_invalid");
  }
}
