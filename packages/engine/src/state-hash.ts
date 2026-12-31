import { canCanonicalizeTemporaryProgramInstallCursor } from "./game/hidden-zone/temporary-program-install-origin";
import { canCanonicalizeDirectStackInstallCursor } from "./game/hidden-zone/direct-stack-install-chronicle";
import {
  DEFAULT_TRACE_RULES_PROFILE,
  CHRONICLE_START_SLOTS,
  sameScopedExposureOrigin, sameScopedExposureCursor, sameScopedExposureSelection,
  DISCARD_PRICE_HQ_SELECT,
  DISCARD_PRICE_HQ_VIEW,
  isChoiceSourceOf,
  readCompleteChoiceBindings,
  matchesHqBreachExposureOrigin,
  type CardDefinitionId,
  type GameState,
  type StateHash,
} from "@netgrid/shared";
import { cardSpecRuntimeDefinitionIds } from "@netgrid/cards/engine";
import { createCurrentCardRegistryRulesContext } from "./card-registry-rules-context";

// The process-wide CardSpec registry is fixed. Bound reuse by the complete
// context inputs so independent matches can share a fingerprint safely.
const maxCachedRulesFingerprints = 128;
const rulesFingerprints = new Map<string, string>();

export function hashStateSnapshot(state: GameState): StateHash {
  return hashStateSnapshotWithRulesContext(
    state,
    stateHashRulesContextFingerprint(state),
  );
}

/** Opaque mechanics identity used to bind persisted snapshots to their hash context. */
export function stateHashRulesContextFingerprint(state: GameState): string {
  const cardPoolSnapshotId = cardPoolSnapshotIdentityForState(state);
  const matchCardPoolDefinitionIds = matchCardSpecDefinitionIdsForState(state);
  const key = JSON.stringify([cardPoolSnapshotId, matchCardPoolDefinitionIds]);
  let fingerprint = rulesFingerprints.get(key);
  if (fingerprint === undefined) {
    fingerprint = createCurrentCardRegistryRulesContext({
      cardPoolSnapshotId,
      matchCardPoolDefinitionIds,
    }).fingerprint;
    if (rulesFingerprints.size === maxCachedRulesFingerprints) {
      const oldest = rulesFingerprints.keys().next();
      if (!oldest.done) rulesFingerprints.delete(oldest.value);
    }
    rulesFingerprints.set(key, fingerprint);
  }
  return fingerprint;
}

const activeCardSpecDefinitionIds = new Set<CardDefinitionId>(
  cardSpecRuntimeDefinitionIds(),
);

export class StateHashCardPoolError extends Error {
  readonly name = "StateHashCardPoolError";
  readonly code = "missing_card_instances" as const;

  constructor() {
    super(
      "GameState.cardInstances must be present to derive the rules context",
    );
  }
}

export function matchCardSpecDefinitionIdsForState(state: GameState): CardDefinitionId[] {
  if (
    state.cardInstances === null ||
    typeof state.cardInstances !== "object" ||
    Array.isArray(state.cardInstances)
  )
    throw new StateHashCardPoolError();
  return [
    ...new Set(
      Object.values(state.cardInstances)
        .map((card) => card.definitionId)
        .filter((definitionId) =>
          activeCardSpecDefinitionIds.has(definitionId),
        ),
    ),
  ].sort((left, right) => left - right);
}

export function hashStateSnapshotWithRulesContext(
  state: GameState,
  rulesContextFingerprint: string,
): StateHash {
  const canonical = stableStringifyForHash({
    state: stripEventLogForHash(state),
    rulesContextFingerprint,
  });
  let hash = 0x811c9dc5;
  for (let index = 0; index < canonical.length; index += 1) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function cardPoolSnapshotIdentityForState(state: GameState): string {
  if (!state.deckMetadata) return "pre-deck-metadata";
  return stableStringifyForHash({
    corp: state.deckMetadata.corp.cardPoolSnapshotId,
    runner: state.deckMetadata.runner.cardPoolSnapshotId,
  });
}

export function stripEventLogForHash(state: GameState): unknown {
  const {
    traceRulesProfile,
    trace,
    baseline,
    eventLog: _eventLog,
    ...stateWithoutTraceProfile
  } = state;
  const {
    cardTextSource: _cardTextSource,
    cardTextSnapshotId: _cardTextSnapshotId,
    ...mechanicalBaseline
  } = baseline;
  const normalizedProfile = traceRulesProfile ?? DEFAULT_TRACE_RULES_PROFILE;
  const canonicalTrace = trace
    ? canonicalTraceForHash(trace, normalizedProfile)
    : undefined;
  // The new roll cursor is presentation provenance only. Preserve every
  // mechanical operand of both native continuations and all other cursors.
  const rollContinuation = state.pendingAddTagContinuation;
  const rollProjection = rollContinuation &&
    (rollContinuation.kind === "corp_start_turn_satellite_choice" || rollContinuation.kind === "corp_start_turn") &&
    Object.hasOwn(rollContinuation, "turnStartTagRollChronicle")
    ? (() => {
        const { turnStartTagRollChronicle: _presentation, ...mechanics } = rollContinuation;
        return { pendingAddTagContinuation: mechanics };
      })()
    : {};
  // The native first-damage draw can park that same tag continuation.
  // Canonicalize only its new presentation cursor, not the reward, return,
  // or any old cursor/quantity in the mechanically bound parent.
  const reward = state.pendingFirstDamageRewards;
  const tagReturn = reward?.tagReturn;
  const parkedRoll = tagReturn?.continuation;
  const parkedRollProjection = reward?.returnTo === "tag_damage" &&
    tagReturn?.callerKind === "corp_start_turn" &&
    parkedRoll?.kind === "corp_start_turn" &&
    Object.hasOwn(parkedRoll, "turnStartTagRollChronicle")
    ? (() => {
        const { turnStartTagRollChronicle: _presentation, ...mechanics } = parkedRoll;
        return { pendingFirstDamageRewards: { ...reward, tagReturn: { ...tagReturn, continuation: mechanics } } };
      })()
    : {};
  const inspectionChoice = state.pendingChoice;
  const inspection = inspectionChoice?.discardPriceHqInspection;
  const inspectionProjection = inspectionChoice &&
    (inspectionChoice.source === DISCARD_PRICE_HQ_SELECT || inspectionChoice.source === DISCARD_PRICE_HQ_VIEW) &&
    inspection && Object.hasOwn(inspection, "chronicle")
    ? (() => {
        const { chronicle: _presentation, ...mechanics } = inspection;
        return { pendingChoice: { ...inspectionChoice, discardPriceHqInspection: mechanics } };
      })()
    : {};
  const searchChoice = state.pendingChoice;
  const searchChoiceProjection = searchChoice &&
    ((isChoiceSourceOf(searchChoice.source, "p3_37.search_stack_to_grip") &&
      ((searchChoice.cardSearchPresentation?.reveal === "public" &&
        (searchChoice.cardSearchPresentation.installFoundCard === true || searchChoice.revealedSearchOrigin !== undefined)) ||
        (searchChoice.cardSearchPresentation?.reveal === "hidden" && searchChoice.revealedSearchOrigin?.searchVisibility === "private"))) ||
      (isChoiceSourceOf(searchChoice.source, "p3_37.search_trash_to_grip") &&
        searchChoice.revealedSearchOrigin?.searchSourceZone === "heap")) &&
    Object.hasOwn(searchChoice, "revealedSearchInstallChronicle")
    ? (() => { const { revealedSearchInstallChronicle: _presentation, ...mechanics } = searchChoice; return { pendingChoice: mechanics }; })() : {};
  const exposureChoice = state.pendingChoice;
  const fortExposureBinding = readCompleteChoiceBindings(exposureChoice?.source,
    "p3_36.expose_installed_cards_fort_select", "p3_36.expose_installed_cards:single_data_fort");
  // The old mechanically hashed source string already binds the exact
  // originating instance/definition. Canonicalize only its independently
  // supplied, equal mirrors; contradictory mirrors remain hash-effective.
  const exactFortExposureMirror = fortExposureBinding && exposureChoice &&
    exposureChoice.sourceCardInstanceId === fortExposureBinding.sourceCardId &&
    exposureChoice.sourceCardDefinitionId === fortExposureBinding.sourceDefinitionId;
  const exactBreachExposureMirror = exposureChoice && state.run?.breach &&
    isChoiceSourceOf(exposureChoice.source, "p3_36.expose_installed_cards_review") &&
    matchesHqBreachExposureOrigin(exposureChoice.hqBreachExposure,state.run);
  const scopedBatch=state.pendingScopedExposure;
  const scopedOrigin=scopedBatch?.origin;
  const scopedCursor=scopedBatch?.chronicle;
  const scopedMirror=exposureChoice?.scopedExposureOrigin;
  const scopedChoiceCursor=exposureChoice?.exposureChronicle;
  const scopedSelection=exposureChoice?.scopedExposureSelection;
  const scopedClaim=!!scopedBatch || !!scopedMirror || !!scopedSelection || exposureChoice?.choiceId.startsWith("scoped_exposure_");
  const exactScopeCursor=!!scopedOrigin && !!scopedCursor && sameScopedExposureOrigin(scopedOrigin,scopedOrigin) && sameScopedExposureCursor(scopedCursor,scopedCursor) &&
    scopedCursor.originStateVersion===scopedOrigin.originStateVersion && scopedCursor.startId===CHRONICLE_START_SLOTS.expose &&
    scopedCursor.lastReportedStateVersion===state.stateVersion && scopedCursor.originStateVersion+scopedCursor.step===state.stateVersion;
  const exactScopeMirror=sameScopedExposureOrigin(scopedOrigin,scopedMirror);
  const exactScopeSelection=sameScopedExposureSelection(scopedBatch?.selected,scopedBatch?.selectedFortId,scopedSelection);
  const exactScopeChoiceCursor=exactScopeCursor && sameScopedExposureCursor(scopedCursor,scopedChoiceCursor);
  // Actual origin, target slots and processed outcomes remain mechanical.
  // Canonicalize only mirrors which exactly agree with that same native owner.
  const scopedExposureProjection=scopedBatch && exposureChoice && exactScopeMirror && exactScopeChoiceCursor && exactScopeSelection ? (()=>{
    const {chronicle:_batchPresentation,...batch}=scopedBatch;
    const {scopedExposureOrigin:_originMirror,scopedExposureSelection:_selectionMirror,exposureChronicle:_choicePresentation,...choice}=exposureChoice;
    return {pendingScopedExposure:batch,pendingChoice:choice};
  })() : {};
  const chosenExposureProjection = !scopedClaim && exposureChoice &&
    isChoiceSourceOf(exposureChoice.source, "p3_36.expose_installed_cards", "p3_36.expose_installed_cards_fort_select", "p3_36.expose_installed_cards_review") &&
    (Object.hasOwn(exposureChoice, "exposureChronicle") || exactFortExposureMirror || exactBreachExposureMirror)
    ? (() => {
      const { exposureChronicle: _presentation, ...mechanics } = exposureChoice;
      if (exactBreachExposureMirror) {
        const { hqBreachExposure: _mirror, ...binding } = mechanics;
        return {pendingChoice: binding};
      }
      if (exactFortExposureMirror) {
        const { sourceCardInstanceId: _mirrorId, sourceCardDefinitionId: _mirrorDefinition, ...binding } = mechanics;
        return { pendingChoice: binding };
      }
      return { pendingChoice: mechanics };
    })() : {};
  const purge=state.pendingChoice, purgeOrigin=purge?.agendaPurgeOrigin, purgeCursor=purge?.agendaPurgeChronicle;
  // Only the exact redundant presentation coordinates are omitted. The actual
  // score and prefix binding is mechanical. Invalid coordinates remain hashed.
  const purgeProjection=purge&&purgeOrigin&&purgeCursor&&Object.keys(purgeCursor).length===4&&
    purgeCursor.startId===CHRONICLE_START_SLOTS.agendaPurge&&purgeCursor.lastReportedStateVersion===state.stateVersion&&
    Number.isSafeInteger(purgeCursor.originStateVersion)&&(purgeCursor.originStateVersion-purgeOrigin.scoreStateVersion===0||purgeCursor.originStateVersion-purgeOrigin.scoreStateVersion===1)&&
    purgeCursor.originStateVersion+purgeCursor.step===state.stateVersion&&
    ((isChoiceSourceOf(purge.source,"card_implementation.agenda_purge_runner_review")&&purgeCursor.step===0)||
      (isChoiceSourceOf(purge.source,"card_implementation.agenda_purge_install_targets")&&purgeCursor.step===1))
    ? (()=>{const {agendaPurgeChronicle:_presentation,...mechanics}=purge;return {pendingChoice:mechanics};})() : {};
  const direct = state.pendingChoice;
  const directStackInstallProjection = direct && canCanonicalizeDirectStackInstallCursor(state)
    ? (()=>{const {directStackInstallChronicle:_presentation,...mechanics}=direct;return {pendingChoice:mechanics};})() : {};
  const temporary = state.pendingChoice;
  const temporaryProgramInstallProjection = temporary && canCanonicalizeTemporaryProgramInstallCursor(state)
    ? (()=>{const {temporaryProgramInstallChronicle:_presentation,...mechanics}=temporary;return {pendingChoice:mechanics};})() : {};
  const stackInspectionChoice = state.pendingChoice;
  const stackInspectionProjection = stackInspectionChoice?.stackInspectionOrigin &&
    (isChoiceSourceOf(stackInspectionChoice.source, "p3_37.look_top_stack_take_matching") ||
      isChoiceSourceOf(stackInspectionChoice.source, "p3_37.look_top_stack_order_remainder")) &&
    Object.hasOwn(stackInspectionChoice, "stackInspectionChronicle")
    ? (() => { const { stackInspectionChronicle: _presentation, ...mechanics } = stackInspectionChoice; return { pendingChoice: mechanics }; })() : {};
  const revealedStackChoice = state.pendingChoice;
  const revealedStackChoiceProjection = revealedStackChoice &&
    (isChoiceSourceOf(revealedStackChoice.source, "p3_38.revealed_stack_program_install_corp_review") ||
     isChoiceSourceOf(revealedStackChoice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching")) &&
    Object.hasOwn(revealedStackChoice, "revealedStackInstallChronicle")
    ? (() => { const { revealedStackInstallChronicle: _presentation, ...mechanics } = revealedStackChoice; return { pendingChoice: mechanics }; })() : {};
  const parkedRevealedStack = state.pendingRevealedStackProgramInstall;
  const parkedRevealedStackProjection = parkedRevealedStack &&
    isChoiceSourceOf(parkedRevealedStack.choice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching") &&
    Object.hasOwn(parkedRevealedStack.choice, "revealedStackInstallChronicle")
    ? (() => { const { revealedStackInstallChronicle: _presentation, ...mechanics } = parkedRevealedStack.choice; return { pendingRevealedStackProgramInstall: { ...parkedRevealedStack, choice: mechanics } }; })() : {};
  const pendingSearchInstall = state.pendingRunnerDrawInstall;
  const search = pendingSearchInstall?.searchResult;
  const searchInstallProjection = pendingSearchInstall && search && (Object.hasOwn(search, "chronicle") || Object.hasOwn(search, "resolvedAtStateVersion"))
    ? (() => { const { chronicle: _presentation, resolvedAtStateVersion: _origin, ...mechanics } = search; return { pendingRunnerDrawInstall: { ...pendingSearchInstall, searchResult: mechanics } }; })() : {};
  const installWindow = state.runnerCostPenaltySupportWindow;
  const installWindowProjection = pendingSearchInstall?.stage === "installing" && search &&
    installWindow?.paymentContext === "runner_install" &&
    Object.hasOwn(installWindow, "revealedSearchInstallOrigin")
    ? (() => {
      const { revealedSearchInstallOrigin: _presentation, ...mechanics } = installWindow;
      return { runnerCostPenaltySupportWindow: mechanics };
    })() : {};
  return {
    ...stateWithoutTraceProfile,
    ...searchChoiceProjection,
    ...chosenExposureProjection,
    ...scopedExposureProjection,
    ...purgeProjection,
    ...directStackInstallProjection,
    ...temporaryProgramInstallProjection,
    ...stackInspectionProjection,
    ...revealedStackChoiceProjection,
    ...parkedRevealedStackProjection,
    ...searchInstallProjection,
    ...installWindowProjection,
    ...inspectionProjection,
    ...rollProjection,
    ...parkedRollProjection,
    ...(normalizedProfile !== DEFAULT_TRACE_RULES_PROFILE
      ? { traceRulesProfile: normalizedProfile }
      : {}),
    ...(canonicalTrace ? { trace: canonicalTrace } : {}),
    baseline: mechanicalBaseline,
    eventLog: [],
  };
}

function canonicalTraceForHash(
  trace: NonNullable<GameState["trace"]>,
  matchProfile: NonNullable<GameState["traceRulesProfile"]>,
): unknown {
  const { traceRulesProfile, bidsRevealed, ...traceWithoutDefaultProfile } =
    trace;
  const normalizedProfile = traceRulesProfile ?? matchProfile;
  return {
    ...traceWithoutDefaultProfile,
    ...(normalizedProfile !== DEFAULT_TRACE_RULES_PROFILE
      ? {
          traceRulesProfile: normalizedProfile,
          ...(bidsRevealed !== undefined ? { bidsRevealed } : {}),
        }
      : {}),
  };
}

// No escaping is needed for ordinary keys and instance IDs. Let the native
// encoder handle controls, quotes, backslashes and all UTF-16 surrogates.
function quoteString(value: string): string {
  return /["\\\x00-\x1f\ud800-\udfff]/.test(value)
    ? JSON.stringify(value)
    : '"' + value + '"';
}

export function stableStringifyForHash(value: unknown): string {
  if (typeof value === "string") return quoteString(value);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value))
    return "[" + value.map(stableStringifyForHash).join(",") + "]";
  const record = value as Record<string, unknown>;
  let result = "{";
  for (const key of Object.keys(record).sort()) {
    if (result.length > 1) result += ",";
    result += quoteString(key) + ":" + stableStringifyForHash(record[key]);
  }
  return result + "}";
}
