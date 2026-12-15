import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";

export const RUNNER_DRAW_INSTALL_SOURCE =
  "runner.draw_then_optional_grip_install";

export function runnerDrawInstallBinding(state: GameState) {
  const pending = state.pendingRunnerDrawInstall;
  const source = pending && state.cardInstances[pending.sourceCardId];
  const engine =
    source && engineCardByDefinitionId(source.definitionId)?.engine;
  const search = pending?.searchResult;
  const effect =
    search &&
    source &&
    cardImplementationForDefinitionId(source.definitionId)
      ?.abilities?.flatMap((a) => a.effects ?? [])
      .find(
        (e) =>
          e.kind === "search_stack_to_grip" &&
          e.installFoundCard === true &&
          e.filter === search.filter,
      );
  const rule = search
    ? effect && {
        kind: "draw_then_optional_grip_install" as const,
        installPayment: "normal" as const,
        drawCount: 0,
        allowedTypes: ["program", "hardware"] as const,
      }
    : engine?.runnerEventLongtail;
  if (
    !pending ||
    !source ||
    source.definitionId !== pending.sourceDefinitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    (!search && !state.runner.heap.includes(source.instanceId)) ||
    (search &&
      (!search.targetCardIds.length ||
        new Set(search.targetCardIds).size !== search.targetCardIds.length ||
        search.targetCardIds.some((id) => !state.cardInstances[id]) ||
        effect?.kind !== "search_stack_to_grip" ||
        search.targetCardIds.length > (effect.distinctTitleLimit ?? 1))) ||
    pending.turnSerial !== state.turnSerial ||
    rule?.kind !== "draw_then_optional_grip_install" ||
    rule.installPayment !== "normal" ||
    !Number.isSafeInteger(rule.drawCount) ||
    rule.drawCount < (search ? 0 : 1) ||
    !rule.allowedTypes.length ||
    rule.allowedTypes.some((t) => t !== "program" && t !== "hardware")
  )
    throw Error("runner_draw_install_source_binding_invalid");
  return { pending, source, rule };
}

/** Search, reveal, hand movement and shuffle have already completed at this boundary. */
export function queueFoundGripInstall(
  state: GameState,
  action: LegalAction,
  sourceCardId: import("@netgrid/shared").CardInstanceId,
  targetCardIds: import("@netgrid/shared").CardInstanceId[],
  filter: import("@netgrid/shared").CardToGripSearchFilter,
): void {
  if (
    state.pendingRunnerDrawInstall ||
    state.turnSerial === undefined ||
    targetCardIds.some((id) => !state.runner.grip.includes(id))
  )
    throw Error("search_found_install_binding_invalid");
  state.pendingRunnerDrawInstall = {
    sourceCardId,
    sourceDefinitionId: state.cardInstances[sourceCardId]!.definitionId,
    originActionId: action.actionId,
    turnSerial: state.turnSerial,
    stage: "drawing",
    drawnCount: 0,
    searchResult: { targetCardIds, filter },
  };
  runnerDrawInstallBinding(state);
}

/** Only an exact, already selected effect route waives the ordinary install action. */
export function isGrantedGripInstall(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.gripInstallOriginActionId === undefined) return false;
  const { pending, rule } = runnerDrawInstallBinding(state);
  const targetId = pending.installAction?.payload?.cardId;
  const target =
    typeof targetId === "string" ? state.cardInstances[targetId] : undefined;
  const type =
    target && engineCardByDefinitionId(target.definitionId)?.cardType;
  if (
    pending.stage !== "installing" ||
    !pending.installAction ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    action.payload.gripInstallOriginActionId !== pending.originActionId ||
    action.payload.cardId !== targetId ||
    !target ||
    !state.runner.grip.includes(target.instanceId) ||
    (type !== "program" && type !== "hardware") ||
    !rule.allowedTypes.includes(type) ||
    (pending.searchResult &&
      !pending.searchResult.targetCardIds.includes(target.instanceId)) ||
    (action.type === "install_card" &&
      action.actionId !== pending.installAction.actionId)
  )
    throw Error("runner_draw_install_paid_route_unbound");
  return true;
}

export function reportRunnerDrawInstall(
  state: GameState,
  action: LegalAction,
  status: string,
): void {
  const { pending } = runnerDrawInstallBinding(state);
  action.payload = {
    ...action.payload,
    drawInstallSourceDefinitionId: pending.sourceDefinitionId,
    drawInstallStatus: status,
    drawInstallDrawnCount: pending.drawnCount,
    ...(pending.searchResult ? { drawInstallFromSearch: true } : {}),
  };
}

export function finishGrantedGripInstall(
  state: GameState,
  action: LegalAction,
): void {
  const pending = state.pendingRunnerDrawInstall;
  if (!pending?.installAction)
    throw Error("runner_draw_install_completion_unbound");
  const credits = action.payload?.installCostPaid;
  if (
    typeof credits !== "number" ||
    !Number.isSafeInteger(credits) ||
    credits < 0
  )
    throw Error("runner_draw_install_actual_payment_missing");
  reportRunnerDrawInstall(state, action, "installed");
  action.targetRequirements = structuredClone(
    pending.installAction.targetRequirements,
  );
  action.payload = {
    ...action.payload,
    drawInstallTargetDefinitionId:
      state.cardInstances[String(pending.installAction.payload?.cardId)]!
        .definitionId,
    drawInstallCredits: credits,
  };
  delete state.pendingRunnerDrawInstall;
}
