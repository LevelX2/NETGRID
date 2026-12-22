import { writeSearchInstallChronicle, type SearchInstallChronicleCursor } from "../hidden-zone/revealed-search-install-chronicle";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { activeRunnerStartGripInstallRule } from "./runner-start-grip-install";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";

export const RUNNER_DRAW_INSTALL_SOURCE =
  "runner.draw_then_optional_grip_install";

export function runnerDrawInstallBinding(state: GameState) {
  const pending = state.pendingRunnerDrawInstall;
  const source = pending && state.cardInstances[pending.sourceCardId];
  const engine =
    source && engineCardByDefinitionId(source.definitionId)?.engine;
  const startFlow = state.pendingRunnerStartGripInstall;
  const start =
    pending &&
    source &&
    startFlow?.stage === "installing" &&
    startFlow.sourceCardId === pending.sourceCardId &&
    startFlow.sourceDefinitionId === pending.sourceDefinitionId &&
    startFlow.turnSerial === pending.turnSerial
      ? activeRunnerStartGripInstallRule(state, source.instanceId)
      : undefined;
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
  const bundle = pending?.hardwareBundle;
  const bundleEffect =
    bundle &&
    source &&
    cardImplementationForDefinitionId(source.definitionId)
      ?.abilities?.flatMap((a) => a.effects ?? [])
      .find((e) => e.kind === "start_runner_hardware_install_bundle");
  if (
    bundle &&
    (!bundleEffect ||
      search ||
      !Number.isSafeInteger(bundle.remaining) ||
      bundle.remaining <= 0 ||
      bundle.remaining > bundleEffect.limit ||
      !Number.isSafeInteger(bundleEffect.singleInstallDiscount) ||
      bundleEffect.singleInstallDiscount <= 0 ||
      typeof bundle.discountAvailable !== "boolean" ||
      pending?.drawnCount !== 0)
  )
    throw Error("runner_hardware_install_bundle_binding_invalid");
  const rule = start
    ? {
        kind: "draw_then_optional_grip_install" as const,
        installPayment: "normal" as const,
        drawCount: 0,
        allowedTypes: ["program", "hardware"] as const,
      }
    : pending?.installThenRun
      ? engine?.runnerEventLongtail?.kind === "install_grip_then_central_run" && !search && !bundle && pending.drawnCount === 0 && {
        ...engine.runnerEventLongtail,
        kind: "draw_then_optional_grip_install" as const,
        drawCount: 0,
      }
      : bundle
      ? {
          kind: "draw_then_optional_grip_install" as const,
          drawCount: 0,
          installPayment: "normal" as const,
          allowedTypes: ["hardware"] as const,
        }
      : search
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
    (!start && !search && !state.runner.heap.includes(source.instanceId)) ||
    (search &&
      (!search.targetCardIds.length ||
        new Set(search.targetCardIds).size !== search.targetCardIds.length ||
        search.targetCardIds.some((id) => !state.cardInstances[id]) ||
        effect?.kind !== "search_stack_to_grip" ||
        search.targetCardIds.length > (effect.distinctTitleLimit ?? 1))) ||
    pending.turnSerial !== state.turnSerial ||
    !rule ||
    rule.kind !== "draw_then_optional_grip_install" ||
    rule.installPayment !== "normal" ||
    !Number.isSafeInteger(rule.drawCount) ||
    rule.drawCount < (bundle || search || start || pending.installThenRun ? 0 : 1) ||
    !rule.allowedTypes.length ||
    rule.allowedTypes.some((t) => t !== "program" && t !== "hardware")
  )
    throw Error("runner_draw_install_source_binding_invalid");
  const allowedTypes: readonly string[] = rule.allowedTypes;
  return { pending, source, rule: { ...rule, allowedTypes }, bundleEffect };
}

/** Revalidate the discount only on the exact selected paid route. */
export function grantedGripInstallDiscount(
  state: GameState,
  action: LegalAction,
): number {
  if (action.payload?.hardwareBundleUseDiscount !== true) return 0;
  if (!isGrantedGripInstall(state, action))
    throw Error("runner_hardware_install_bundle_discount_unbound");
  const { pending, bundleEffect } = runnerDrawInstallBinding(state);
  if (
    !pending.hardwareBundle?.discountAvailable ||
    !bundleEffect ||
    pending.installAction?.payload?.hardwareBundleUseDiscount !== true
  )
    throw Error("runner_hardware_install_bundle_discount_stale");
  return bundleEffect.singleInstallDiscount;
}

export function hardwareBundleDiscountOffer(state: GameState): number {
  if (!state.pendingRunnerDrawInstall?.hardwareBundle?.discountAvailable)
    return 0;
  return runnerDrawInstallBinding(state).bundleEffect!.singleInstallDiscount;
}

/** Search, reveal, hand movement and shuffle have already completed at this boundary. */
export function queueFoundGripInstall(
  state: GameState,
  action: LegalAction,
  sourceCardId: import("@netgrid/shared").CardInstanceId,
  targetCardIds: import("@netgrid/shared").CardInstanceId[],
  filter: import("@netgrid/shared").CardToGripSearchFilter,
  chronicle?: SearchInstallChronicleCursor,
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
    searchResult: { targetCardIds, filter, ...(chronicle ? { chronicle } : {}) },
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
    action.payload.hardwareBundleUseDiscount !==
      pending.installAction.payload?.hardwareBundleUseDiscount ||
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
  if (pending.hardwareBundle) {
    action.payload = {
      ...action.payload,
      hardwareInstallBundleStatus: status,
      hardwareInstallBundleSourceDefinitionId: pending.sourceDefinitionId,
      hardwareInstallBundleRemaining: pending.hardwareBundle.remaining,
      hardwareInstallBundleDiscountAvailable:
        pending.hardwareBundle.discountAvailable,
    };
    return;
  }
  const chronicle = pending.searchResult?.chronicle;
  if (chronicle) {
    const phase = status === "declined" ? "kept" : status;
    if (phase === "offered" || phase === "installing" || phase === "unavailable" || phase === "kept")
      writeSearchInstallChronicle(action, pending.sourceDefinitionId, chronicle, phase);
  }
  action.payload = {
    ...action.payload,
    drawInstallSourceDefinitionId: pending.sourceDefinitionId,
    drawInstallStatus: status,
    drawInstallDrawnCount: pending.drawnCount,
    ...(pending.searchResult ? { drawInstallFromSearch: true } : {}),
    ...(pending.installThenRun ? { drawInstallThenRun: true } : {}),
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
  const bundle = pending.hardwareBundle;
  const targetDefinitionId =
    state.cardInstances[String(pending.installAction.payload?.cardId)]!
      .definitionId;
  if (bundle) {
    const usedDiscount = action.payload?.hardwareBundleUseDiscount === true;
    if (usedDiscount) bundle.discountAvailable = false;
    bundle.remaining -= 1;
    // A final result is still public once the grant itself has expired.
    action.payload = {
      ...action.payload,
      hardwareInstallBundleStatus: "installed",
      hardwareInstallBundleSourceDefinitionId: pending.sourceDefinitionId,
      hardwareInstallBundleTargetDefinitionId: targetDefinitionId,
      hardwareInstallBundleRemaining: bundle.remaining,
      hardwareInstallBundleCredits: credits,
      hardwareInstallBundleDiscountUsed: usedDiscount,
      hardwareInstallBundleDiscountAvailable:
        bundle.remaining > 0 && bundle.discountAvailable,
    };
    action.targetRequirements = structuredClone(
      pending.installAction.targetRequirements,
    );
    if (bundle.remaining > 0) {
      pending.stage = "drawing";
      delete pending.installAction;
      delete pending.normalInstallActionId;
    } else delete state.pendingRunnerDrawInstall;
    return;
  }
  const start = state.pendingRunnerStartGripInstall;
  if (pending.searchResult?.chronicle)
    writeSearchInstallChronicle(action, pending.sourceDefinitionId, pending.searchResult.chronicle,
      "installed", { target: targetDefinitionId, credits });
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
  if (
    start?.stage === "installing" &&
    start.sourceCardId === pending.sourceCardId
  )
    start.stage = "overload_ready";

  if (pending.installThenRun) pending.installThenRun.completed = true;
  else delete state.pendingRunnerDrawInstall;
}
