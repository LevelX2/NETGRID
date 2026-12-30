import { startCounterReserveEncounter } from "../../mechanics/ice-counter-reserve";
import { resolveEncounterRdExchange } from "./encounter-rd-exchange";
import type { EncounterEntryHost } from "./encounter-entry-host";
import { resolveEncounterRolledIceSubtype } from "./encounter-rolled-ice-subtype";
import { grantRunCrewOccurrencePayout } from "./crew-occurrence-payout";
import { expireNextApproachRezDiscounts } from "../../mechanics/next-approach-rez-discount";
import { bindEncounterPassageContext } from "./ice-passage-history";
import { captureInstalledCardEncounterSnapshot } from "../../ability-engine/encounter-installed-card-snapshot";
import { consumePreparedIceEncounters } from "../../ability-engine/prepared-ice-encounters";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { openEncounterAugmentation } from "./encounter-augmentation";
import { openEncounterStrengthCopy } from "./encounter-strength-copy";
import { openPreEncounterInstallWindow } from "./pre-encounter-install-window";
import { captureEncounterStartSources } from "../../mechanics/encounter-start-window";
import { cleanupEncounterDurationMarkers } from "./encounter-resolution";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  PublicEventPayload,
  PublicInstallationRef,
  ServerId,
} from "@netgrid/shared";
import type { CardRunEncounterInterventionImplementation } from "../../ability-engine/definition-types";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
  parseCanonicalCapabilityId,
} from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { printedSubroutinesForCardImplementation } from "../../ability-engine/printed-subroutine-implementations";
import { publicInstallationOf } from "../state/public-installation";
import { buildLegalAction } from "../turn/action-builders";
import {
  availableRunnerRunCredits,
  isRunJackOutLocked,
  jackOutOffer,
  payEncounterTaxForFutureIce,
  runJackOutAdditionalCost,
  runDurationPaymentHost,
} from "./run-duration-payment";

export type { EncounterEntryHost } from "./encounter-entry-host";

type ActiveRun = NonNullable<GameState["run"]>;

export type EncounterEntryResult = {
  handled: boolean;
  encounterStarted?: boolean;
  runShouldEnd?: boolean;
  iceId?: CardInstanceId;
  sourceDefinitionId?: number;
  temporaryTraceCredits?: number;
  resolvedPayload?: NonNullable<LegalAction["payload"]> | undefined;
  stateChanged?: boolean;
};

export type ApproachExposeResult = EncounterEntryResult & {
  exposeWindowOpen?: boolean;
  viewingWindowOpen?: boolean;
  sourceCardId?: CardInstanceId;
};

export function beginEncounter(
  host: EncounterEntryHost,
  encounteredIceId: CardInstanceId,
  legalAction?: LegalAction,
): EncounterEntryResult {
  const run = mustRun(host.state);
  expireNextApproachRezDiscounts(host.state, encounteredIceId, legalAction);
  if (run.encounterEndIceCounters?.length || run.encounterReserveDecay)
    throw Error("ENCOUNTER_ENTRY_HAS_UNRESOLVED_ICE_COUNTERS");
  if (openPreEncounterInstallWindow(host.state, encounteredIceId))
    return { handled: true, iceId: encounteredIceId, stateChanged: true };
  delete run.startOfRunIceRepositionOpen;
  const entryDefinition = host.cards.definitionFor(encounteredIceId);
  // Closing a Corp rez window can enter the next encounter. Its tax is a
  // Runner payment, so any optional bank support resumes a Runner action,
  // never the already completed Corp rez/decline action.
  const paymentAction =
    legalAction &&
    (legalAction.side !== "runner" ||
      legalAction.payload?.preEncounterInstallContinue === true)
      ? buildLegalAction(
          host.state,
          "runner",
          "continue_run",
          "Encounter-Eintritt fortsetzen",
          "game_rule",
        )
      : legalAction;
  const encounterTaxPayment = payEncounterTaxForFutureIce(
    runDurationPaymentHost(host.state),
    paymentAction,
    legalAction,
  );
  if (encounterTaxPayment.handled && legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...(paymentAction?.payload ?? {}),
      encounterTaxServerId: run.attackedServerId,
      targetIceDefinitionId: entryDefinition.id,
    };
  }
  if (
    encounterTaxPayment.handled &&
    encounterTaxPayment.paid === false &&
    host.state.runnerCostPenaltySupportWindow
  ) {
    run.pendingEncounterEntryIceId = encounteredIceId;
    return {
      handled: true,
      iceId: encounteredIceId,
      stateChanged: true,
      resolvedPayload: legalAction?.payload,
    };
  }
  delete run.pendingEncounterEntryIceId;
  if (encounterTaxPayment.runShouldEnd) {
    host.callbacks.finishRun(false, legalAction);
    return {
      handled: true,
      runShouldEnd: true,
      iceId: encounteredIceId,
      stateChanged: true,
      resolvedPayload: legalAction?.payload,
    };
  }
  encounteredIceId = resolveEncounterRdExchange(host, encounteredIceId, legalAction);
  const encounteredDefinition = host.cards.definitionFor(encounteredIceId);
  run.phase = "encounter_ice";
  run.encounteredIceId = encounteredIceId;
  resolveEncounterRolledIceSubtype(
    host.state,
    encounteredIceId,
    encounteredDefinition,
    host.callbacks.rollDie,
    legalAction,
  );
  bindOrExpireNextSentryFreeBreak(run, encounteredIceId, host);
  bindEncounterPassageContext(host.state, encounteredIceId);
  delete run.firstOutermostRewindCurrentSourceId;
  if (encounteredDefinition.subroutines?.some((sub) => sub.type === "first_encounter_outermost_rewind")) {
    const seen = (run.firstOutermostRewindEncounteredIds ??= []);
    if (!seen.includes(encounteredIceId)) {
      seen.push(encounteredIceId);
      run.firstOutermostRewindCurrentSourceId = encounteredIceId;
    }
  }
  if (
    run.crewOccurrencePayout &&
    encounteredDefinition.type === "ice" &&
    host.cards
      .effectiveSubtypesForCard(encounteredIceId, encounteredDefinition)
      .some((subtype) => normalizeSubtypeLabel(subtype) === "ap")
  )
    grantRunCrewOccurrencePayout(host.state, "ap_encounter", legalAction);
  delete run.fullyBrokenPassedIcePendingId;
  delete run.fullyBrokenByOneBreakerPending;
  cleanupEncounterDurationMarkers({ state: host.state }, legalAction);
  captureEncounterStartSources(host.state);
  run.brokenSubroutineIndexes = [];
  run.resolvedSubroutineIndexes = [];
  run.ignoredSubroutineIndexes = [];
  run.traceSuccessBySubroutineIndex = {};
  delete run.encounterTemporaryTraceCredits;
  delete run.encounterTemporaryIceStrengthModifiers;
  delete run.encounterAdditionalSubroutines;
  run.usedIcebreakerIdsThisEncounter = [];
  run.bartmossUsedBreakerIdsThisEncounter = [];
  run.blinkUsedSubroutinesByBreakerThisEncounter = {};
  if (run.nextEncounterNoBreakSubroutines) {
    run.noBreakSubroutinesActive = true;
    run.nextEncounterNoBreakSubroutines = false;
  } else {
    run.noBreakSubroutinesActive = false;
  }
  if (run.nextEncounterJackOutLock) {
    run.jackOutLockedUntilEncounterEnds = true;
    run.nextEncounterJackOutLock = false;
  } else {
    run.jackOutLockedUntilEncounterEnds = false;
  }
  const queuedFatalDamage = Math.max(
    0,
    Math.floor(run.nextEncounterFatalDamage ?? 0),
  );
  run.fatalDamageActiveForEncounter = queuedFatalDamage > 0;
  if (queuedFatalDamage > 0) {
    if (!run.nextEncounterFatalDamageSourceDefinitionId)
      throw new Error("Naechste-Encounter-Schaden hat keine Quellenbindung.");
    run.fatalDamageAmountForEncounter = queuedFatalDamage;
    run.fatalDamageSourceDefinitionId =
      run.nextEncounterFatalDamageSourceDefinitionId;
  } else {
    delete run.fatalDamageAmountForEncounter;
    delete run.fatalDamageSourceDefinitionId;
  }
  run.nextEncounterFatalDamage = 0;
  delete run.nextEncounterFatalDamageSourceDefinitionId;
  if (
    encounteredDefinition.type === "ice" &&
    host.cards
      .effectiveSubtypesForCard(encounteredIceId, encounteredDefinition)
      .some((subtype) => normalizeSubtypeLabel(subtype) === "black_ice")
  ) {
    run.encounteredBlackIceCount =
      Math.max(0, Math.floor(run.encounteredBlackIceCount ?? 0)) + 1;
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        encounteredBlackIceCount: run.encounteredBlackIceCount,
      };
    }
  }
  const temporaryTraceCredits = grantEncounterTemporaryTraceCredits(
    run,
    encounteredIceId,
    encounteredDefinition,
    legalAction,
  );
  // Entry owns the new encounter phase. Keep the outer rez/pass action timing
  // until its continuation has completed; only the shared Run is mutated here.
  captureInstalledCardEncounterSnapshot(
    { ...host.state, timingPoint: "run.encounter_ice" },
    encounteredIceId,
    legalAction,
  );
  consumePreparedIceEncounters(host.state, legalAction);
  if (
    startCounterReserveEncounter(
      host.state,
      encounteredIceId,
      encounteredDefinition,
      host.callbacks.rollDie,
      legalAction,
    )
  ) {
    host.callbacks.finishRun(false, legalAction);
    return {
      handled: true,
      encounterStarted: true,
      runShouldEnd: true,
      iceId: encounteredIceId,
      sourceDefinitionId: encounteredDefinition.id,
      resolvedPayload: legalAction?.payload,
      stateChanged: true,
    };
  }
  const roadblockResult = resolveRandomStrengthOrDerezAutoPassEncounter(
    host,
    run,
    encounteredIceId,
    encounteredDefinition,
    legalAction,
  );
  if (roadblockResult.autoPassed) {
    return {
      handled: true,
      encounterStarted: true,
      iceId: encounteredIceId,
      sourceDefinitionId: encounteredDefinition.id,
      resolvedPayload: legalAction?.payload,
      stateChanged: true,
    };
  }
  if (run.secretSpendGuessRunAutoPassIceId === encounteredIceId) {
    delete run.secretSpendGuessRunAutoPassIceId;
    run.bypassedCurrentIce = true;
    const subroutineCount = effectiveIceRunSubroutines(
      host.state,
      encounteredIceId,
      encounteredDefinition,
    ).length;
    run.resolvedSubroutineIndexes = Array.from(
      { length: subroutineCount },
      (_, index) => index,
    );
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        autoPassChosenIce: true,
        secretSpendGuessRunAutoPassedIce: true,
        targetCardDefinitionId: encounteredDefinition.id,
      };
    }
    host.callbacks.continueRun?.(legalAction);
    return {
      handled: true,
      encounterStarted: true,
      iceId: encounteredIceId,
      sourceDefinitionId: encounteredDefinition.id,
      resolvedPayload: legalAction?.payload,
      stateChanged: true,
    };
  }
  host.state.timingPoint = "run.encounter_ice";
  host.state.activeSide = "runner";
  openEncounterAugmentation(host.state, encounteredIceId, legalAction);
  openEncounterStrengthCopy(host.state, encounteredIceId, legalAction);
  return {
    handled: true,
    encounterStarted: true,
    iceId: encounteredIceId,
    sourceDefinitionId: encounteredDefinition.id,
    ...(temporaryTraceCredits > 0 ? { temporaryTraceCredits } : {}),
    resolvedPayload: legalAction?.payload,
    stateChanged: true,
  };
}

function resolveRandomStrengthOrDerezAutoPassEncounter(
  host: EncounterEntryHost,
  run: ActiveRun,
  encounteredIceId: CardInstanceId,
  encounteredDefinition: CardDefinition,
  legalAction?: LegalAction & Pick<PublicEventPayload, "encounterStrengthRoll">,
): { autoPassed: boolean } {
  const iceEncounter = cardImplementationForDefinitionId(
    encounteredDefinition.id,
  )?.iceEncounter;
  if (iceEncounter?.kind !== "roll_die_strength_or_derez_auto_pass")
    return { autoPassed: false };
  if (iceEncounter.visibility !== "public" || iceEncounter.dieFaces !== 6)
    throw new Error("Random-Encounter-Profil ist ungueltig.");
  if (!host.callbacks.rollDie)
    throw new Error(
      "Random-Encounter braucht einen deterministischen Wuerfel.",
    );
  const dieRoll = host.callbacks.rollDie([
    15,
    encounteredDefinition.id,
    run.runId,
    encounteredIceId,
  ]);
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      randomPurpose: 15,
      dieSize: 6,
      dieRoll,
      randomCounterAfter: host.state.randomCounter,
      sourceDefinitionId: encounteredDefinition.id,
    };
  }
  const receipt = { runId: run.runId, sourceDefinitionId: encounteredDefinition.id, roll: dieRoll };
  if (dieRoll === iceEncounter.successValue) {
    const instance = host.cards.cardInstanceFor(encounteredIceId);
    host.state.cardInstances[encounteredIceId] = {
      ...instance,
      rezzed: false,
      faceup: false,
    };
    const subroutineCount = (
      printedSubroutinesForCardImplementation(encounteredDefinition) ??
      encounteredDefinition.subroutines ??
      []
    ).length;
    run.resolvedSubroutineIndexes = Array.from(
      { length: subroutineCount },
      (_, index) => index,
    );
    legalAction &&
      (legalAction.payload = {
        ...(legalAction.payload ?? {}),
        derezzedEncounteredIce: true,
        autoPassedEncounteredIce: true,
        targetCardDefinitionId: encounteredDefinition.id,
      });
    if (legalAction) legalAction.encounterStrengthRoll = {
      ...receipt, outcome: { kind: "derezzed_and_passed" },
    };
    host.callbacks.continueRun?.(legalAction);
    return { autoPassed: true };
  }
  run.encounterTemporaryIceStrengthModifiers = [
    ...(run.encounterTemporaryIceStrengthModifiers ?? []),
    {
      sourceIceId: encounteredIceId,
      sourceDefinitionId: encounteredDefinition.id,
      amount: dieRoll,
      expires: "encounter_end",
    },
  ];
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      temporaryIceStrengthModifier: dieRoll,
      targetCardDefinitionId: encounteredDefinition.id,
    };
    legalAction.encounterStrengthRoll = {
      ...receipt, outcome: { kind: "strength", amount: dieRoll },
    };
  }
  return { autoPassed: false };
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function bindOrExpireNextSentryFreeBreak(
  run: ReturnType<typeof mustRun>,
  encounteredIceId: CardInstanceId,
  host: EncounterEntryHost,
): void {
  const pending = run.breakerState?.pendingFreeBreaks ?? [];
  if (pending.length === 0) return;
  const definition = host.cards.definitionFor(encounteredIceId);
  const isSentry = host.cards
    .effectiveSubtypesForCard(encounteredIceId, definition)
    .includes("sentry");
  const nextPending = pending.flatMap((entry) => {
    if (entry.targetIceId)
      return entry.targetIceId === encounteredIceId ? [entry] : [];
    return isSentry ? [{ ...entry, targetIceId: encounteredIceId }] : [];
  });
  run.breakerState = {
    ...(run.breakerState ?? {
      strengthModifiersByBreakerInstanceId: {},
      brokenSubroutineCountByBreakerInstanceId: {},
      pendingFreeBreaks: [],
    }),
    pendingFreeBreaks: nextPending,
  };
}

export function continueAfterCorpRootRezIfWindowIsComplete(
  host: EncounterEntryHost,
  legalAction?: LegalAction,
): EncounterEntryResult {
  const run = host.state.run;
  if (
    host.state.timingPoint !== "run.approach_ice" ||
    run?.phase !== "approach_ice" ||
    !run.approachedIceId ||
    host.run.corpRootRezActionsAvailable()
  )
    return { handled: false };
  const approachedIce = host.cards.cardInstanceFor(run.approachedIceId);
  if (!approachedIce.rezzed) return { handled: false };
  return beginEncounter(host, run.approachedIceId, legalAction);
}

export function isApproachIceExposeWindowOpen(
  host: EncounterEntryHost,
): boolean {
  return Boolean(
    host.state.timingPoint === "run.approach_ice" &&
    host.state.activeSide === "runner" &&
    approachIceExposeCanBeOfferedForCurrentIce(host),
  );
}

export function isApproachIceExposeViewingWindowOpen(
  host: EncounterEntryHost,
): boolean {
  return Boolean(
    host.state.timingPoint === "run.approach_ice" &&
    host.state.activeSide === "runner" &&
    host.state.run?.approachIceExposeViewingIceId &&
    host.state.run?.approachIceExposeViewingSourceCardId,
  );
}

export function approachIceExposeCanBeOfferedForCurrentIce(
  host: EncounterEntryHost,
): boolean {
  const run = host.state.run;
  const approachedIceId = run?.approachedIceId;
  if (!run || !approachedIceId) return false;
  if (run.approachIceExposeViewingIceId) return false;
  if (run.approachIceExposeSkippedIceIdsThisRun?.includes(approachedIceId))
    return false;
  if (
    installedApproachIceExposeSources(host).length === 0 &&
    !run.eventApproachIceExposeBeforeRez
  )
    return false;
  const ice = host.state.cardInstances[approachedIceId];
  return Boolean(ice && !ice.rezzed);
}

/** The view projection names `iceId` by its slot while the ICE is concealed.
 * The public installation identifies it beyond this window. */
function approachedIceReference(
  state: GameState,
  iceId: CardInstanceId,
): { iceId: CardInstanceId; approachedIceInstallation: PublicInstallationRef } {
  return {
    iceId,
    approachedIceInstallation: publicInstallationOf(state, iceId),
  };
}

export function runnerApproachIceExposeActions(
  host: EncounterEntryHost,
): LegalAction[] {
  const run = mustRun(host.state);
  const approachedIceId = run.approachedIceId;
  if (!approachedIceId) return [];
  const approached = approachedIceReference(host.state, approachedIceId);
  const sources = installedApproachIceExposeSources(host);
  if (sources.length === 0 && run.eventApproachIceExposeBeforeRez) {
    const sourceCardId = run.successfulRunSourceCardId;
    if (!sourceCardId) return [];
    const definition = host.cards.definitionFor(sourceCardId);
    return [
      buildLegalAction(
        host.state,
        "runner",
        "trigger_ability",
        `${definition.title}: ICE ansehen`,
        sourceCardId,
        [],
        {
          cardId: sourceCardId,
          ...approached,
          approachIceExposeDecision: "expose",
          eventApproachIceExpose: true,
        },
      ),
      buildLegalAction(
        host.state,
        "runner",
        "trigger_ability",
        `${definition.title}: Ansehen überspringen`,
        sourceCardId,
        [],
        {
          cardId: sourceCardId,
          ...approached,
          approachIceExposeDecision: "decline",
          eventApproachIceExpose: true,
        },
      ),
    ];
  }
  if (sources.length === 0) return [];
  const primarySource = sources[0]!;
  const exposeActions = sources.map((sourceCardId) => {
    const definition = host.cards.definitionFor(sourceCardId);
    const abilityId = approachIceExposeAbilityIdForSource(host, sourceCardId);
    const capabilityKey = parseCanonicalCapabilityId(abilityId).capabilityKey;
    return buildLegalAction(
      host.state,
      "runner",
      "trigger_ability",
      `${definition.title}: ICE ansehen`,
      sourceCardId,
      [],
      {
        cardId: sourceCardId,
        ...approached,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: capabilityKey,
        cardImplementationAbilityId: abilityId,
        approachIceExposeDecision: "expose",
      },
      {
        abilityRef: {
          sourceCardInstanceId: sourceCardId,
          sourceAbilityId: abilityId,
        },
        effectRef: `effect.${abilityId}`,
        targetRequirements: [
          {
            id: "approachedIce",
            kind: "card",
            side: "corp",
            zoneScope: ["corp.servers.ice"],
            visibility: "public",
          },
        ],
      },
    );
  });
  return [
    ...exposeActions,
    buildLegalAction(
      host.state,
      "runner",
      "trigger_ability",
      `${host.cards.definitionFor(primarySource).title}: Ansehen überspringen`,
      primarySource,
      [],
      {
        cardId: primarySource,
        ...approached,
        approachIceExposeDecision: "decline",
      },
    ),
  ];
}

export function runnerApproachIceExposeViewingActions(
  host: EncounterEntryHost,
): LegalAction[] {
  const run = mustRun(host.state);
  const sourceCardId = run.approachIceExposeViewingSourceCardId;
  const viewedIceId = run.approachIceExposeViewingIceId;
  if (!sourceCardId || !viewedIceId) return [];
  const definition = host.cards.definitionFor(sourceCardId);
  const viewed = approachedIceReference(host.state, viewedIceId);
  const finish = buildLegalAction(
    host.state,
    "runner",
    "trigger_ability",
    `${definition.title}: Ansehen beenden`,
    sourceCardId,
    [],
    {
      cardId: sourceCardId,
      ...viewed,
      approachIceExposeViewDecision: "finish",
    },
  );
  if (isRunJackOutLocked(run)) return [finish];
  const exit = jackOutOffer(
    runJackOutAdditionalCost(run, host.state),
    availableRunnerRunCredits(runDurationPaymentHost(host.state)),
  );
  if (!exit) return [finish];
  return [
    finish,
    buildLegalAction(
      host.state,
      "runner",
      "jack_out",
      exit.label,
      "game_rule",
      exit.costs,
      {
        cardId: sourceCardId,
        ...viewed,
        approachIceExposeJackOut: true,
        ...exit.payload,
      },
    ),
  ];
}

export function resolveApproachIceExposeAbility(
  host: EncounterEntryHost,
  legalAction: LegalAction,
): ApproachExposeResult {
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf Approach-Expose nutzen.");
  const run = mustRun(host.state);
  const approachedIceId = run.approachedIceId;
  if (
    !approachedIceId ||
    String(legalAction.payload?.iceId) !== approachedIceId
  )
    throw new Error("Approach-Expose passt nicht zum aktuellen ICE.");
  if (!isApproachIceExposeWindowOpen(host))
    throw new Error("Approach-Expose ist in diesem Fenster nicht legal.");
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const availableSources = installedApproachIceExposeSources(host);
  const decision = String(legalAction.payload?.approachIceExposeDecision ?? "");
  if (decision === "expose") {
    if (
      !availableSources.includes(sourceCardId) &&
      !(
        run.eventApproachIceExposeBeforeRez &&
        run.successfulRunSourceCardId === sourceCardId
      )
    )
      throw new Error("Die Approach-Expose-Quelle ist nicht installiert.");
    const definition = host.cards.definitionFor(approachedIceId);
    if (!run.eventApproachIceExposeBeforeRez)
      markApproachIceExposeUsedForSource(run, sourceCardId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "approach_ice_expose",
      publicRevealKind: "expose",
      publicRevealDefinitionId: definition.id,
      exposedCardDefinitionId: definition.id,
    };
  } else if (decision === "decline") {
    markApproachIceExposeSkippedForIce(run, approachedIceId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "approach_ice_expose_decline",
    };
  } else {
    throw new Error("Approach-Expose-Entscheidung ist ungueltig.");
  }

  if (decision === "expose") {
    run.approachIceExposeViewingIceId = approachedIceId;
    run.approachIceExposeViewingSourceCardId = sourceCardId;
    host.state.activeSide = "runner";
  } else {
    host.state.activeSide = "corp";
  }
  host.state.timingPoint = "run.approach_ice";
  return {
    handled: true,
    exposeWindowOpen: decision === "expose",
    iceId: approachedIceId,
    sourceCardId,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

export function resolveApproachIceExposeViewingDecision(
  host: EncounterEntryHost,
  legalAction: LegalAction,
): ApproachExposeResult {
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf das Ansehen beenden.");
  if (!isApproachIceExposeViewingWindowOpen(host))
    throw new Error("Es ist kein Ansehen-Fenster offen.");
  const run = mustRun(host.state);
  const viewedIceId = run.approachIceExposeViewingIceId;
  const sourceCardId = run.approachIceExposeViewingSourceCardId;
  if (
    String(legalAction.payload?.iceId) !== viewedIceId ||
    String(legalAction.payload?.cardId) !== sourceCardId
  )
    throw new Error("Das Ansehen passt nicht mehr zum aktuellen ICE.");
  if (legalAction.payload?.approachIceExposeViewDecision !== "finish")
    throw new Error("Die Ansehen-Entscheidung ist ungueltig.");
  delete run.approachIceExposeViewingIceId;
  delete run.approachIceExposeViewingSourceCardId;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "approach_ice_expose_finish",
  };
  host.state.activeSide = "corp";
  host.state.timingPoint = "run.approach_ice";
  return {
    handled: true,
    viewingWindowOpen: false,
    iceId: viewedIceId,
    sourceCardId,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

function grantEncounterTemporaryTraceCredits(
  run: ActiveRun,
  encounteredIceId: CardInstanceId,
  encounteredDefinition: CardDefinition,
  legalAction?: LegalAction,
): number {
  const iceEncounter = cardImplementationForDefinitionId(
    encounteredDefinition.id,
  )?.iceEncounter;
  if (iceEncounter?.kind !== "add_encounter_temporary_credits") return 0;
  const amount = Math.max(0, Math.floor(iceEncounter.amount));
  if (
    amount <= 0 ||
    iceEncounter.side !== "corp" ||
    iceEncounter.usableFor !== "this_ice_printed_trace_subroutines"
  )
    return 0;
  run.encounterTemporaryTraceCredits = {
    sourceIceId: encounteredIceId,
    sourceDefinitionId: encounteredDefinition.id,
    remaining: amount,
    usableFor: iceEncounter.usableFor,
  };
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      temporaryTraceCredits: amount,
      temporaryTraceCreditsSourceDefinitionId: encounteredDefinition.id,
    };
  }
  return amount;
}

function installedApproachIceExposeSources(
  host: EncounterEntryHost,
): CardInstanceId[] {
  const used = new Set(
    host.state.run?.approachIceExposeUsedSourceIdsThisRun ?? [],
  );
  return host.cards
    .runnerInstalledCardIds()
    .slice()
    .sort()
    .filter((cardId) => {
      if (used.has(cardId)) return false;
      const definition = host.cards.definitionFor(cardId);
      if (
        hasRunEncounterInterventionKind(
          host,
          cardId,
          "approach_ice_expose_then_jack_out_before_rez",
        )
      )
        return true;
      if (cardImplementationForDefinitionId(definition.id)) return false;
      return definition.abilities?.some(
        (ability) =>
          ability.type === "approach_ice_expose" &&
          ability.timingPoint === "run.approach_ice" &&
          ability.publicActionType === "trigger_ability",
      );
    });
}

function approachIceExposeAbilityIdForSource(
  host: EncounterEntryHost,
  sourceCardId: CardInstanceId,
): number {
  const definition = host.cards.definitionFor(sourceCardId);
  const matches = (
    engineCardByDefinitionId(definition.id)?.engine.runEncounterInterventions ??
    []
  ).filter(
    (candidate) =>
      candidate.kind === "approach_ice_expose_then_jack_out_before_rez",
  );
  if (matches.length !== 1)
    throw new Error(
      "Die Approach-Expose-Faehigkeit ist nicht eindeutig an ihre CardSpec-Capability gebunden.",
    );
  return canonicalCapabilityId(definition.id, matches[0]!.capabilityKey);
}

function markApproachIceExposeSkippedForIce(
  run: ActiveRun,
  approachedIceId: CardInstanceId,
): void {
  const skipped = run.approachIceExposeSkippedIceIdsThisRun ?? [];
  if (!skipped.includes(approachedIceId))
    run.approachIceExposeSkippedIceIdsThisRun = [...skipped, approachedIceId];
}

function markApproachIceExposeUsedForSource(
  run: ActiveRun,
  sourceCardId: CardInstanceId,
): void {
  const used = run.approachIceExposeUsedSourceIdsThisRun ?? [];
  if (!used.includes(sourceCardId))
    run.approachIceExposeUsedSourceIdsThisRun = [...used, sourceCardId];
}

function runEncounterInterventionsForDefinition(
  definitionId: number,
): readonly CardRunEncounterInterventionImplementation[] {
  return (
    cardImplementationForDefinitionId(definitionId)
      ?.runEncounterInterventions ?? []
  );
}

function hasRunEncounterInterventionKind(
  host: EncounterEntryHost,
  cardId: CardInstanceId,
  kind: CardRunEncounterInterventionImplementation["kind"],
): boolean {
  return runEncounterInterventionsForDefinition(
    host.cards.definitionFor(cardId).id,
  ).some((intervention) => intervention.kind === kind);
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}
