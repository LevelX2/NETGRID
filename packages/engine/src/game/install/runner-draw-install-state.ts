import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { activeRunnerStartGripInstallRule } from "./runner-start-grip-install";
import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { CHRONICLE_START_SLOTS, readChoiceBindings } from "@netgrid/shared";
import { activatedAbilityBindingForLegalAction, activatedAbilityBindingsForDefinition, onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import type { CardDefinition, CardDefinitionId, CardSearchPresentation, ChoiceRequest, CardToGripSearchFilter, ChronicleFlowCursor, GameState, LegalAction, RevealedSearchInstallReceiptPhase } from "@netgrid/shared";

export function revealedSearchInstallEffect(definitionId: CardDefinitionId, filter?: CardToGripSearchFilter | CardSearchPresentation["selectableFilter"]) {
  return cardImplementationForDefinitionId(definitionId)?.abilities?.flatMap(a => a.effects ?? []).find(e =>
    e.kind === "search_stack_to_grip" && (filter === undefined || e.filter === filter) && e.revealToCorp && e.shuffleAfterwards && e.installFoundCard === true);
}

/** Same search owner, without a grant to install a found card. */
function searchOnlyEffect(definitionId: CardDefinitionId, filter: CardToGripSearchFilter | CardSearchPresentation["selectableFilter"] | undefined, revealToCorp: boolean) {
  return cardImplementationForDefinitionId(definitionId)?.abilities?.flatMap(a => a.effects ?? []).find(e =>
    e.kind === "search_stack_to_grip" && (filter === undefined || e.filter === filter) && e.revealToCorp === revealToCorp && e.shuffleAfterwards && e.installFoundCard !== true);
}
export function revealedSearchOnlyEffect(definitionId: CardDefinitionId, filter?: CardToGripSearchFilter | CardSearchPresentation["selectableFilter"]) {
  return searchOnlyEffect(definitionId, filter, true);
}

/** Existing canonical event capability, not a second search owner. */
export function gripTrashSearchCapability(definitionId: CardDefinitionId) {
  const capability = engineCardByDefinitionId(definitionId)?.engine.runnerEventLongtail;
  return capability?.kind === "trash_grip_search_stack_to_grip_equal_count" ? capability : undefined;
}

type SearchOrigin = NonNullable<ChoiceRequest["revealedSearchOrigin"]>;
type SearchProfile = Pick<SearchOrigin, "installFoundCard" | "filter" | "optional" | "selectionCount" | "distinctTitleLimit" | "gripTrashedCount">;
type SearchInput = SearchProfile & { sourceZone?: "heap"; revealToCorp: boolean; shuffleAfterwards: boolean };

function sameSearchProfile(effect: SearchInput, profile: SearchProfile, revealToCorp: boolean): boolean {
  return effect.revealToCorp === revealToCorp && effect.shuffleAfterwards && effect.installFoundCard === profile.installFoundCard &&
    effect.filter === profile.filter && effect.optional === profile.optional &&
    effect.selectionCount === profile.selectionCount && effect.distinctTitleLimit === profile.distinctTitleLimit;
}

/** Classify the actual choice profile, not an unrelated capability of the card. */
export function searchOnlyChoiceProfile(choice: ChoiceRequest): "public" | "private" | "heap" | undefined {
  const heap = readChoiceBindings(choice.source, "p3_37.search_trash_to_grip");
  if (heap?.sourceDefinitionId !== undefined &&
      cardImplementationForDefinitionId(heap.sourceDefinitionId)?.abilities?.some(a =>
        a.kind === "on_play" && a.effects.some(e => e.kind === "search_trash_to_grip"))) return "heap";
  const bound = readChoiceBindings(choice.source, "p3_37.search_stack_to_grip");
  if (!bound || bound.sourceDefinitionId === undefined || bound.filter === undefined ||
      bound.shuffle !== "shuffle" || choice.cardSearchPresentation?.installFoundCard === true ||
      (bound.reveal !== "reveal" && bound.reveal !== "private") ||
      !(searchOnlyEffect(bound.sourceDefinitionId, bound.filter, bound.reveal === "reveal") ||
        bound.filter === "any_card" && bound.reveal === "private" && gripTrashSearchCapability(bound.sourceDefinitionId))) return;
  return bound.reveal === "reveal" ? "public" : "private";
}

/** Retain the existing public-only reader for callers requiring that scope. */
export function revealedSearchOnlyChoiceProfile(choice: ChoiceRequest): boolean {
  return searchOnlyChoiceProfile(choice) === "public";
}

export function bindRevealedSearchOrigin(definition: CardDefinition, action: LegalAction, input: SearchInput, openedAtStateVersion: number, maxSelections: number): SearchOrigin {
  const longtail = gripTrashSearchCapability(definition.id);
  if (longtail) {
    if (action.type !== "play_event" || action.side !== "runner" ||
        input.filter !== "any_card" || input.revealToCorp || !input.shuffleAfterwards ||
        input.sourceZone !== undefined || input.optional !== undefined || input.installFoundCard !== undefined ||
        input.distinctTitleLimit !== undefined || !Number.isSafeInteger(input.gripTrashedCount) || input.gripTrashedCount! < 0 ||
        !Number.isSafeInteger(input.selectionCount) || input.selectionCount! < 0 ||
        input.selectionCount! > input.gripTrashedCount! || maxSelections !== input.selectionCount)
      throw Error("revealed_search_only_origin_invalid");
    return { sourceCardInstanceId: action.source, sourceDefinitionId: definition.id, sourceActionType: "play_event",
      sourceAbilityId: canonicalCapabilityId(definition.id, longtail.capabilityKey), filter: input.filter,
      openedAtStateVersion, maxSelections, searchVisibility: "private",
      selectionCount: input.selectionCount, gripTrashedCount: input.gripTrashedCount! };
  }
  if (input.gripTrashedCount !== undefined) throw Error("revealed_search_only_origin_invalid");
  const binding = action.type === "play_event" ? onPlayAbilityBindingForDefinition(definition) :
    action.type === "activated_card_ability" ? activatedAbilityBindingForLegalAction(definition, action) : undefined;
  const heap = input.sourceZone === "heap";
  if (!binding || (action.type !== "play_event" && action.type !== "activated_card_ability") ||
      action.side !== "runner" || (heap
        ? action.type !== "play_event" || input.revealToCorp || input.shuffleAfterwards || input.installFoundCard === true ||
          input.optional !== undefined || input.selectionCount !== undefined || input.distinctTitleLimit !== undefined || maxSelections !== 1 ||
          !binding.ability.effects.some(effect => effect.kind === "search_trash_to_grip" && effect.filter === input.filter)
        : !input.shuffleAfterwards || (input.installFoundCard && !input.revealToCorp) ||
          !binding.ability.effects.some(effect => effect.kind === "search_stack_to_grip" && sameSearchProfile(effect, input, input.revealToCorp))))
    throw Error(input.installFoundCard ? "revealed_search_install_origin_invalid" : "revealed_search_only_origin_invalid");
  return { sourceCardInstanceId: action.source, sourceDefinitionId: definition.id, sourceActionType: action.type,
    sourceAbilityId: binding.sourceAbilityId, filter: input.filter, openedAtStateVersion, maxSelections,
    ...(heap ? { searchSourceZone: "heap" as const, shuffleAfterwards: false as const } :
      !input.revealToCorp ? { searchVisibility: "private" as const } : {}),
    ...(input.installFoundCard ? { installFoundCard: true } : {}),
    ...(input.optional ? { optional: true } : {}),
    ...(input.selectionCount !== undefined ? { selectionCount: input.selectionCount } : {}),
    ...(input.distinctTitleLimit !== undefined ? { distinctTitleLimit: input.distinctTitleLimit } : {}) };
}

export function revealedSearchOriginMatches(state: Pick<GameState, "runner" | "cardInstances" | "specialZones" | "stateVersion">, choice: ChoiceRequest, definition: CardDefinition): boolean {
  const origin = choice.revealedSearchOrigin;
  const heap = origin?.searchSourceZone === "heap";
  const stackBound = heap ? undefined : readChoiceBindings(choice.source, "p3_37.search_stack_to_grip");
  const bound = heap ? readChoiceBindings(choice.source, "p3_37.search_trash_to_grip") : stackBound;
  if (!origin || !bound || (heap ? searchOnlyChoiceProfile(choice) !== "heap" :
        !stackBound || stackBound.reveal !== (origin.searchVisibility === "private" ? "private" : "reveal") || stackBound.shuffle !== "shuffle") ||
      choice.cardSearchPresentation?.installFoundCard !== origin.installFoundCard ||
      (heap ? origin.shuffleAfterwards !== false || origin.searchVisibility !== undefined || origin.sourceActionType !== "play_event" || origin.installFoundCard !== undefined ||
        origin.optional !== undefined || origin.selectionCount !== undefined || origin.distinctTitleLimit !== undefined || origin.maxSelections !== 1
        : origin.searchSourceZone !== undefined || origin.shuffleAfterwards !== undefined) ||
      choice.cardSearchPresentation?.sourceZone !== (heap ? "heap" : "stack") ||
      choice.cardSearchPresentation?.destination !== "grip" || choice.cardSearchPresentation?.shuffleAfter !== !heap ||
      bound.sourceCardId !== origin.sourceCardInstanceId || bound.sourceDefinitionId !== origin.sourceDefinitionId ||
      bound.filter !== origin.filter || bound.stateVersion !== origin.openedAtStateVersion ||
      choice.stateVersion !== origin.openedAtStateVersion || state.stateVersion !== origin.openedAtStateVersion ||
      choice.sourceCardInstanceId !== origin.sourceCardInstanceId ||
      choice.sourceCardDefinitionId !== origin.sourceDefinitionId || definition.id !== origin.sourceDefinitionId ||
      choice.cardSearchPresentation?.selectableFilter !== origin.filter ||
      choice.cardSearchPresentation?.distinctTitleLimit !== origin.distinctTitleLimit ||
      choice.minSelections !== (origin.optional ? 0 : origin.distinctTitleLimit ?? origin.selectionCount ?? 1) ||
      choice.maxSelections > (origin.distinctTitleLimit ?? origin.selectionCount ?? 1) ||
      (!origin.optional && choice.maxSelections !== choice.minSelections) ||
      choice.maxSelections !== origin.maxSelections) return false;
  const source = state.cardInstances[origin.sourceCardInstanceId];
  if (!source || source.definitionId !== definition.id || source.owner !== "runner" || source.controller !== "runner") return false;
  const longtail = gripTrashSearchCapability(definition.id);
  if (longtail) return origin.sourceActionType === "play_event" &&
    origin.sourceAbilityId === canonicalCapabilityId(definition.id, longtail.capabilityKey) &&
    origin.filter === "any_card" && origin.searchVisibility === "private" &&
    origin.installFoundCard === undefined && origin.optional === undefined && origin.distinctTitleLimit === undefined &&
    Number.isSafeInteger(origin.gripTrashedCount) && origin.gripTrashedCount! > 0 &&
    origin.selectionCount === Math.min(origin.gripTrashedCount!, state.runner.stack.length) &&
    origin.selectionCount! > 0 && isPlayedRunnerPrepSource(state, source.instanceId);
  if (origin.gripTrashedCount !== undefined) return false;
  const binding = origin.sourceActionType === "play_event" ? onPlayAbilityBindingForDefinition(definition) :
    origin.sourceActionType === "activated_card_ability" ? activatedAbilityBindingsForDefinition(definition).find(b => b.sourceAbilityId === origin.sourceAbilityId) : undefined;
  if (!binding || binding.sourceAbilityId !== origin.sourceAbilityId ||
      !binding.ability.effects.some(effect => heap
        ? effect.kind === "search_trash_to_grip" && effect.filter === origin.filter
        : effect.kind === "search_stack_to_grip" && sameSearchProfile(effect, origin, origin.searchVisibility !== "private"))) return false;
  if (origin.sourceActionType === "play_event") return isPlayedRunnerPrepSource(state, source.instanceId);
  return binding.ability.kind === "activated" && (binding.ability.costs.some(cost => cost.kind === "trash_source")
    ? state.runner.heap.includes(source.instanceId)
    : runnerInstalledCardIds(state).includes(source.instanceId));
}

/** Current native owner validates provenance before choice/payment, not during offer projection. */
export function assertRevealedSearchInstallOrigin(state: GameState, currentAction?: LegalAction): void {
  const pending = state.pendingRunnerDrawInstall;
  const search = pending?.searchResult;
  if (!pending || !search || !revealedSearchInstallEffect(pending.sourceDefinitionId, search.filter)) return;
  const cursor = search.chronicle;
  const current = state.stateVersion + (currentAction ? 1 : 0);
  const resolvedAt = search.resolvedAtStateVersion;
  if (!cursor || !Number.isSafeInteger(resolvedAt) || resolvedAt! <= 1 ||
      cursor.originStateVersion !== resolvedAt! - 1 || cursor.startId !== CHRONICLE_START_SLOTS.revealedSearchInstall ||
      !Number.isSafeInteger(cursor.originStateVersion) || cursor.originStateVersion <= 0 ||
      !Number.isSafeInteger(cursor.step) || cursor.step < 1 ||
      !Number.isSafeInteger(cursor.lastReportedStateVersion) || cursor.lastReportedStateVersion! > current ||
      cursor.lastReportedStateVersion! - cursor.originStateVersion < cursor.step ||
      (cursor.step === 1 && cursor.lastReportedStateVersion! !== resolvedAt) ||
      (pending.stage === "choosing" && cursor.lastReportedStateVersion !== state.stateVersion &&
        (!currentAction || cursor.lastReportedStateVersion !== current)))
    throw Error("revealed_search_install_origin_invalid");
  if (cursor.lastReportedStateVersion === state.stateVersion + 1) {
    const report = currentAction?.revealedSearchInstallChronicle;
    if (!report || report.sourceDefinitionId !== pending.sourceDefinitionId ||
        report.cursor.originStateVersion !== cursor.originStateVersion || report.cursor.startId !== cursor.startId ||
        report.cursor.step !== cursor.step || report.cursor.lastReportedStateVersion !== cursor.lastReportedStateVersion)
      throw Error("revealed_search_install_origin_invalid");
  }
  // The native install payment window retains current provenance, not history.
  const window = state.runnerCostPenaltySupportWindow;
  if (pending.stage === "installing" && window) {
    const target = pending.installAction?.payload?.cardId;
    if (window.paymentContext !== "runner_install" ||
        window.originalActionId !== pending.installAction?.actionId ||
        window.windowId !== window.createdAtStateVersion + 1 ||
        typeof target !== "string" || !search.targetCardIds.includes(target) ||
        pending.installAction?.payload?.gripInstallOriginActionId !== pending.originActionId ||
        window.createdAtStateVersion !== resolvedAt)
      throw Error("revealed_search_install_origin_invalid");
    if (window.windowId === state.stateVersion + 1) {
      // The consumed native choice is opening this window in this transition.
      if (!currentAction || currentAction.actionId !== window.originalActionId ||
          cursor.lastReportedStateVersion !== state.stateVersion || cursor.step !== 1 ||
          window.revealedSearchInstallOrigin !== undefined)
        throw Error("revealed_search_install_origin_invalid");
    } else {
      const origin = window.revealedSearchInstallOrigin;
      if (!origin || !origin.cursor ||
          origin.sourceCardId !== pending.sourceCardId ||
          origin.sourceDefinitionId !== pending.sourceDefinitionId ||
          origin.originActionId !== pending.originActionId ||
          origin.selectedCardId !== target ||
          !Array.isArray(origin.foundDefinitionIds) ||
          origin.foundDefinitionIds.length !== search.targetCardIds.length ||
          search.targetCardIds.some((id, index) => !state.cardInstances[id] ||
            state.cardInstances[id]!.definitionId !== origin.foundDefinitionIds[index]) ||
          cursor.step !== 2 || cursor.lastReportedStateVersion !== window.windowId ||
          origin.cursor.originStateVersion !== cursor.originStateVersion ||
          origin.cursor.startId !== cursor.startId || origin.cursor.step !== cursor.step ||
          origin.cursor.lastReportedStateVersion !== cursor.lastReportedStateVersion)
        throw Error("revealed_search_install_origin_invalid");
    }
  }
}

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
    (!start &&
      !search &&
      !isPlayedRunnerPrepSource(state, source.instanceId)) ||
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
  chronicle?: ChronicleFlowCursor,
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
    searchResult: { targetCardIds, filter, ...(chronicle && { chronicle, resolvedAtStateVersion: state.stateVersion + 1 }) },
  };
  runnerDrawInstallBinding(state);
  assertRevealedSearchInstallOrigin(state, action);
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
  const { pending, rule } = runnerDrawInstallBinding(state);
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
  if (pending.searchResult && revealedSearchInstallEffect(pending.sourceDefinitionId, pending.searchResult.filter)) {
    assertRevealedSearchInstallOrigin(state, action);
    const cursor = pending.searchResult.chronicle!;
    const phase: RevealedSearchInstallReceiptPhase = status === "drawing" ? "found" : status as RevealedSearchInstallReceiptPhase;
    if (!["found", "offered", "installing", "installed", "declined", "unavailable"].includes(phase))
      throw Error("revealed_search_install_phase_invalid");
    action.revealedSearchInstallChronicle = {
      cursor: reportChronicleFlowCursor(state, cursor),
      sourceDefinitionId: pending.sourceDefinitionId,
      receipt: { kind: "revealedSearchInstall", phase: phase as Exclude<RevealedSearchInstallReceiptPhase, "opened">, foundDefinitionIds: pending.searchResult.targetCardIds.map(id => state.cardInstances[id]!.definitionId) },
    };
    const window = state.runnerCostPenaltySupportWindow;
    if (phase === "installing" && window?.windowId === state.stateVersion + 1) {
      // Store the exact current opening binding after the native report advances.
      const target = pending.installAction?.payload?.cardId;
      if (typeof target !== "string" || !pending.searchResult.targetCardIds.includes(target))
        throw Error("revealed_search_install_origin_invalid");
      window.revealedSearchInstallOrigin = {
        cursor: { ...action.revealedSearchInstallChronicle.cursor },
        sourceCardId: pending.sourceCardId,
        sourceDefinitionId: pending.sourceDefinitionId,
        originActionId: pending.originActionId,
        selectedCardId: target,
        foundDefinitionIds: pending.searchResult.targetCardIds.map(id => state.cardInstances[id]!.definitionId),
      };
    }
  }
  if (rule.drawCount > 0 && !pending.chronicle)
    throw Error("runner_draw_install_chronicle_missing");
  if (pending.chronicle)
    action.drawInstallChronicle = reportChronicleFlowCursor(state, pending.chronicle);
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
