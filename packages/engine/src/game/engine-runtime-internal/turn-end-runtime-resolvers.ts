import { temporaryProgramInstallProfile } from "../hidden-zone/temporary-program-install-origin";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { CHRONICLE_START_SLOTS, type TemporaryProgramReturnResult } from "@netgrid/shared";
import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { discardRunAtGameEnd } from "../../mechanics/discard-run-at-game-end";
import { holdsEmptyWindows } from "../window-hold";
import { resolveTaggedRunnerEndSourceTrash } from "../turn/tagged-runner-end-source-trash";
import { beginRunnerEndRunPair, resolveRunnerEndRunPairCompletionAction } from "../run/runner-end-run-pair";
import { advanceTemporaryNamedIceRez } from "../turn/temporary-named-ice-rez";
import { resolveTemporaryConnectionReturns } from "../choices/runner-stack-connection-choice";
import { advanceRunnerEndProgramRoll } from "../turn/runner-end-program-roll";
import { expireRunnerHardwareReserve } from "../turn/runner-hardware-reserve-roll";
import { expireCentralRunCreditBanks } from "../turn/runner-central-run-credit-banks";
import { resolvePaidFortIceStrengthEndTurn } from "../corp/scored-agenda/paid-fort-ice-strength";
import { expireRunnerHardwareInstallAction } from "../../mechanics/runner-hardware-action-grant";
import { expireTemporaryFortIceStrength } from "../../ability-engine/temporary-fort-ice-strength";
import { expireRunnerCountersAtTurnEnd } from "../trace/runner-counter-effects";
import { resolveRunnerRunQuotaAtEndOfTurn } from "../turn/runner-run-quota";
import { resolveRunnerRunHistoryEndTurnIncome } from "../turn/run-history-end-turn-income";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import {
  activeEndTurnTagSourceIds,
  resolveEndTurnTagSequence,
  resumeEndTurnTagSequence,
  type EndTurnTagContinuationHost,
} from "../turn/end-turn-tag-continuation";
import { definitionFor, mustInstance } from "../state/card-server-lookup";
import { credits, spendCredits } from "../state/economy-mutation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import {
  ensureCorpTurnFlags,
  ensureRunnerTurnFlags,
} from "../state/turn-flags-counters";
import {
  addRunnerTagsWithPrevention,
  doDamage,
  openDamageResolutionWindow,
  resolveDamageImminentEvent,
  setDamagePayload,
} from "../damage/damage-core";
import { deferredDamageRepaymentEvent } from "../damage/damage-event-resolution";
import { recordDeferredDamageDue } from "../damage/turn-end-deferred-damage";
import { maxHandSize } from "../../ability-engine/effective-values";
import {
  pushCardImplementationEndOfRunnerTurnActions,
  resolveCardImplementationEndOfRunnerTurnAction,
} from "../../ability-engine/card-implementation-runtime";
import type { AutomaticEffectCollector, RuntimeDeps } from "./runtime-shared";
import { currentTurnSerial } from "./turn-action-economy-runtime";
import { obligationDebtCreditsDue } from "../../mechanics/obligation-debt";
import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";

type TurnRuntimePort = import("./turn-runtime-port").TurnRuntimePort;
type TurnEndRuntimeResolvers = Pick<
  TurnRuntimePort,
  | "resolveEndTurnTagIfRunnerReceivedTag"
  | "resolveFieldReporterEndOfRunnerTurn"
  | "resolveDelayedEndTurnDamageEffects"
  | "endTurn"
  | "resumeEndTurnAfterTagPrevention"
  | "resumeRunnerEndTurnAfterDamage"
  | "resumeTurnEndDeferredDamage"
  | "resolveTemporaryProgramInstallReturns"
  | "resolveCorpObligationEndOfTurn"
  | "startDiscardPhase"
  | "processDiscardStep"
  | "completeDiscardPhase"
>;

/**
 * Owns end-of-turn, discard and temporary-lifecycle sequencing. Cross-domain
 * links are read only when a resolver runs, after the aggregate turn runtime
 * has been composed.
 */
export function createTurnEndRuntimeResolvers(
  deps: RuntimeDeps,
  links: TurnRuntimePort,
): TurnEndRuntimeResolvers {
  function resolveEndTurnTagIfRunnerReceivedTag(
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): boolean {
    return resolveEndTurnTagSequence(
      endTurnTagContinuationHost(state, output),
      legalAction,
    );
  }

  function resolveFieldReporterEndOfRunnerTurn(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const sourceIds = state.runner.rig.resources
      .slice()
      .sort()
      .filter(
        (cardId) =>
          deps.runnerUtilityLongtailKindForCard(state, cardId) ===
          "field_reporter_end_turn_rezzed_ice_payout",
      );
    if (sourceIds.length === 0) return;
    const rezzedIceCount = Math.max(
      0,
      Math.floor(ensureRunnerTurnFlags(state).corpRezzedIceThisTurn ?? 0),
    );
    if (rezzedIceCount <= 0) return;
    let gained = 0;
    for (const sourceId of sourceIds) {
      const implementation = deps.runnerUtilityLongtailImplementationForCard(
        state,
        sourceId,
      );
      if (implementation?.kind !== "field_reporter_end_turn_rezzed_ice_payout")
        continue;
      gained += rezzedIceCount * implementation.amountPerRezzedIce;
    }
    if (gained <= 0) return;
    const sourceDefinitionIds = sourceIds.map(
      (sourceId) => definitionFor(state, sourceId).id,
    );
    const gain = credits(state, "runner", gained, {
      kind: "turn_effect",
      sourceDefinitionIds,
      reason: "field_reporter_end_turn_payout",
    });
    (legalAction.resolvedEffects ??= []).push({
      effectId: `runner.end.rezzed_ice_income.${state.stateVersion}`,
      kind: "gain_credits", side: "runner", visibility: "public",
      sourceDefinitionId: sourceDefinitionIds[0]!,
      reason: "field_reporter_end_turn_payout",
      amount: gain.creditedAmount,
      rezzedIcePayout: { iceCount: rezzedIceCount, sourceCount: sourceIds.length },
    });
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      runnerUtilityAbility: "field_reporter_end_turn_rezzed_ice_payout",
      corpRezzedIceThisTurnCount: rezzedIceCount,
      gainedCredits: gain.creditedAmount,
      runnerCreditsAfter: gain.creditsAfter,
      sourceDefinitionId: sourceDefinitionIds[0]!,
      sourceCount: sourceIds.length,
    };
  }

  function resolveDelayedEndTurnDamageEffects(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const flags = ensureRunnerTurnFlags(state);
    const dueEffects = (flags.delayedEndTurnEffects ?? []).filter(
      (effect) => effect.kind === "damage",
    );
    if (dueEffects.length === 0) return;
    if (!dueEffects.every((effect) => effect.preventable === false))
      throw new Error(
        "Verhinderbarer verzögerter Schaden ist nicht implementiert.",
      );
    const damageSummaries: Array<{
      effect: (typeof dueEffects)[number];
      summary: ReturnType<typeof doDamage>;
    }> = [];
    for (const [index, effect] of dueEffects.entries()) {
      const summary = doDamage(state, {
        damageId: `runner.end.delayed_damage.${state.stateVersion}.${index}.${effect.sourceCardInstanceId}`,
        damageType: effect.damageType,
        amount: effect.amount,
        source: `runner_end:${effect.sourceDefinitionId}:${effect.sourceCardInstanceId}`,
        randomSource: [
          "c",
          effect.sourceDefinitionId,
          effect.sourceCardInstanceId,
        ],
      });
      damageSummaries.push({ effect, summary });
      if (state.winner || state.pendingFirstDamageRewards) break;
    }
    const totalDamage = damageSummaries.reduce(
      (sum, entry) => sum + entry.summary.amount,
      0,
    );
    const totalCardsTrashed = damageSummaries.reduce(
      (sum, entry) => sum + entry.summary.cardsTrashed,
      0,
    );
    const finalSummary = damageSummaries.at(-1)!.summary;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      runnerUtilityAbility: "delayed_end_turn_damage",
      damageCannotBePrevented: true,
      damageResolved: true,
      damageType: finalSummary.damageType,
      damageAmount: totalDamage,
      cardsTrashed: totalCardsTrashed,
      flatline: damageSummaries.some((entry) => entry.summary.flatline),
      sourceDefinitionId: damageSummaries[0]!.effect.sourceDefinitionId,
      sourceCount: damageSummaries.length,
      sourceCardInstanceIds: damageSummaries
        .map(({ effect }) => effect.sourceCardInstanceId)
        .sort()
        .join(","),
      delayedDamageResolutionCount: damageSummaries.length,
      ...(finalSummary.coreDamageAfter !== undefined
        ? { coreDamageAfter: finalSummary.coreDamageAfter }
        : {}),
    };
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      ...damageSummaries.map(({ effect, summary }, index) => ({
        effectId: `runner.end.delayed_damage.${state.stateVersion}.${index}.${effect.sourceCardInstanceId}`,
        kind: "damage" as const,
        visibility: "public" as const,
        side: "runner" as const,
        amount: summary.amount,
        reason: "end_of_turn",
        sourceDefinitionId: effect.sourceDefinitionId,
        damageType: summary.damageType,
        damageCannotBePrevented: true,
        cardsTrashed: summary.cardsTrashed,
        flatline: summary.flatline,
        ...(summary.coreDamageAfter !== undefined
          ? { coreDamageAfter: summary.coreDamageAfter }
          : {}),
      })),
    ];
    flags.delayedEndTurnEffects = (flags.delayedEndTurnEffects ?? []).filter(
      (effect) => !damageSummaries.some((entry) => entry.effect === effect),
    );
  }

  function resolveDelayedCorpInstalledTrashAtEndOfRunnerTurn(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const flags = ensureRunnerTurnFlags(state);
    const pendingIds = [
      ...new Set(flags.delayedCorpInstalledCardTrashAtTurnEndIds ?? []),
    ].sort();
    if (pendingIds.length === 0) return;
    delete flags.delayedCorpInstalledCardTrashAtTurnEndIds;
    for (const cardId of pendingIds) {
      const instance = state.cardInstances[cardId];
      if (!instance || instance.zone.side !== "corp") continue;
      if (
        instance.zone.zone !== "serverIce" &&
        instance.zone.zone !== "serverRoot"
      )
        continue;
      deps.trashCorpInstalledCardToArchives(
        state,
        cardId,
        legalAction,
        undefined,
        "rule",
      );
      const departed = mustInstance(state.cardInstances, cardId);
      // The actual archive transition, not the former installation or its
      // scheduled marker, determines what both players may now know.
      (legalAction.resolvedEffects ??= []).push({
        effectId: `runner.end.delayed_corp_trash.${legalAction.resolvedEffects?.length ?? 0}`,
        kind: "trash_card",
        side: "corp",
        amount: 1,
        visibility: "public",
        reason: "delayed_corp_installed_trash_at_turn_end",
        ...(departed.faceup
          ? { cardDefinitionId: departed.definitionId, cardTitle: definitionFor(state, cardId).title }
          : { redactedKind: "installed_card" }),
      });
    }
  }

  function endTurn(
    state: GameState,
    side: Side,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    if (side === "runner") {
      // The server can confirm a new hold setting between offer and execution.
      if (
        legalAction.type === "end_turn" &&
        legalAction.source === "game_rule" &&
        !state.runnerTurnFlags?.runnerEndTurnCommitted &&
        (legalAction.payload?.runnerEndTurnActionsForgone !== undefined ||
          holdsEmptyWindows(state, "runner"))
      ) {
        legalAction.payload = { runnerEndTurnActionsForgone: state.runner.clicks };
        state.runner.clicks = 0;
        ensureRunnerTurnFlags(state).runnerEndTurnCommitted = true;
        return;
      }
      if (beginRunnerEndRunPair(state, legalAction)) {
        delete ensureRunnerTurnFlags(state).runnerEndTurnCommitted;
        return;
      }
      resolveRunnerEndRunPairCompletionAction(state, legalAction);
      if (legalAction.payload?.runnerEndRunPairCompleted === true) {
        // Runs may change both the installed sources and their payment quotes.
        const remaining: LegalAction[] = [];
        pushCardImplementationEndOfRunnerTurnActions(
          deps.cardImplementationRuntimeDeps,
          state,
          remaining,
        );
        if (remaining.length || holdsEmptyWindows(state, "runner")) {
          ensureRunnerTurnFlags(state).runnerEndTurnCommitted = true;
          return;
        }
      }
      const resolvedOptionalSource =
        resolveCardImplementationEndOfRunnerTurnAction(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
        );
      if (state.winner) return;
      if (resolvedOptionalSource) {
        ensureRunnerTurnFlags(state).runnerEndTurnCommitted = true;
        return;
      }
      resolveFieldReporterEndOfRunnerTurn(state, legalAction);
      resumeRunnerEndTurnAfterDamage(state, legalAction, output);
      return;
    }
    if (
      resolvePaidFortIceStrengthEndTurn(state, legalAction, (cost) =>
        spendCredits(state, "corp", cost),
      )
    )
      return;
    if (resolveEndTurnTagIfRunnerReceivedTag(state, legalAction, output)) return;
    finishEndTurnAfterTagPrevention(state, side, legalAction, output);
  }

  function waitForRunnerEndDamageRewards(state: GameState): boolean {
    const pending = state.pendingFirstDamageRewards;
    if (!pending) return false;
    pending.resumeTurn = "runner_end";
    return true;
  }

  function resumeRunnerEndTurnAfterDamage(
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    if (
      state.runnerTurnFlags?.runnerEndProgramRollResolvedSourceIds !== undefined
    ) {
      finishEndTurnAfterTagPrevention(state, "runner", legalAction, output);
      return;
    }
    resolveDelayedEndTurnDamageEffects(state, legalAction);
    if (state.winner) return;
    if (waitForRunnerEndDamageRewards(state)) return;
    resolveRunnerRunQuotaAtEndOfTurn(state, legalAction);
    if (state.winner) return;
    if (waitForRunnerEndDamageRewards(state)) return;
    resolveDelayedCorpInstalledTrashAtEndOfRunnerTurn(state, legalAction);
    if (resolveEndTurnTagIfRunnerReceivedTag(state, legalAction, output)) return;
    resolveTemporaryProgramInstallReturns(state, legalAction);
    finishEndTurnAfterTagPrevention(state, "runner", legalAction, output);
  }

  function finishEndTurnAfterTagPrevention(
    state: GameState,
    side: Side,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    if (
      side === "runner" &&
      !state.deferredRunnerDamage?.endingSide &&
      advanceRunnerEndProgramRoll(state, legalAction)
    )
      return;
    if (resolveTurnEndDeferredDamage(state, side, legalAction)) return;
    if (side === "runner") {
      if (legalAction.payload?.runnerEndRunPairCompleted === true)
        legalAction.payload.runnerEndRunPairTurnClosed = true;
      resolveTaggedRunnerEndSourceTrash(state, legalAction, (id) =>
        deps.trashRunnerInstalledCardToHeap(state, id, legalAction, "runner"),
      );
      resolveTemporaryConnectionReturns(
        state,
        legalAction,
        deps.returnRunnerInstalledCardToGrip,
      );
      expireRunnerHardwareInstallAction(state);
      expireRunnerHardwareReserve(state, legalAction);
      expireCentralRunCreditBanks(state, legalAction);
      delete state.paidScoredFortIceStrength;
      const flags = ensureRunnerTurnFlags(state);
      resolveRunnerRunHistoryEndTurnIncome(state, legalAction);
      flags.stoleAgendaLastTurn = flags.stoleAgendaThisTurn;
      flags.stolenAgendaAdvancementCountersLastTurn =
        flags.stolenAgendaAdvancementCountersThisTurn ?? 0;
      flags.stoleAgendaThisTurn = false;
      flags.stolenAgendaIdsThisTurn = [];
      delete flags.accessedAgendaIdsThisTurn;
      flags.stolenAgendaAdvancementCountersThisTurn = 0;
      flags.runnerReceivedTagThisTurn = false;
      flags.stoleResearchAgendaThisTurn = false;
      flags.stoleGrayOpsAgendaThisTurn = false;
      flags.stoleBlackOpsAgendaThisTurn = false;
      flags.runAttemptsLastTurn = flags.runAttemptsThisTurn ?? 0;
      flags.runAttemptsThisTurn = 0;
      delete flags.runnerRunQuotaResolvedThisTurn;
      delete flags.runnerEndTurnCommitted;
      flags.trashedNodeLastTurn = flags.trashedNodeThisTurn === true;
      flags.trashedNodeThisTurn = false;
      flags.trashedAdvertisementThisTurn = false;
      flags.trashedTransactionsThisTurn = false;
      delete state.runnerDelayedEffectInstances;
      flags.installedResourceIdsLastTurn = (
        flags.installedResourceIdsThisTurn ?? []
      ).slice();
      flags.installedResourceIdsThisTurn = [];
      flags.successfulHqRunThisTurn = false;
      flags.successfulRunThisTurn = false;
      delete flags.lastSuccessfulRunServerId;
      delete flags.currentRunnerActionOrdinal;
    } else {
      const corpFlags = ensureCorpTurnFlags(state);
      corpFlags.scoredBlackOpsAgendaLastTurn =
        corpFlags.scoredBlackOpsAgendaThisTurn;
      corpFlags.scoredBlackOpsAgendaThisTurn = false;
      resolveCorpObligationEndOfTurn(state, legalAction);
      if (state.winner) return;
      ensureRunnerTurnFlags(state).runnerReceivedTagThisTurn = false;
    }
    clearTemporaryIceStrengthModifiersUntilEndOfTurn(state, legalAction);
    expireTemporaryFortIceStrength(state, legalAction);
    clearTemporaryBreakerStrengthModifiersUntilEndOfTurn(state, legalAction);
    clearTemporaryRunnerMemoryLimitModifiersUntilEndOfTurn(state, legalAction);
    delete state.cancelledDamagePreventionSourceIdsUntilEndOfTurn;
    expireRunnerCountersAtTurnEnd(state, legalAction);
    if (side === "runner" && advanceTemporaryNamedIceRez(state, legalAction))
      return;
    startDiscardPhase(state, side, legalAction, output);
  }

  function resolveTurnEndDeferredDamage(
    state: GameState,
    side: Side,
    action: LegalAction,
  ): boolean {
    const ledger = state.deferredRunnerDamage;
    if (!ledger) return false;
    if (
      ledger.turnSerial !== state.turnSerial ||
      (ledger.endingSide && ledger.endingSide !== side)
    )
      throw Error("deferred_runner_damage_end_turn_mismatch");
    ledger.endingSide = side;
    if (state.winner) {
      delete state.deferredRunnerDamage;
      return true;
    }
    if (state.pendingChoice || state.pendingFirstDamageRewards) return true;
    while (ledger.debts.length > 0) {
      const debt = ledger.debts.shift()!;
      const event = deferredDamageRepaymentEvent(state, debt);
      recordDeferredDamageDue(state, debt);
      if (openDamageResolutionWindow(state, event, action)) return true;
      setDamagePayload(action, resolveDamageImminentEvent(state, event));
      if (state.winner) {
        delete state.deferredRunnerDamage;
        return true;
      }
      if (state.pendingChoice || state.pendingFirstDamageRewards) return true;
    }
    delete state.deferredRunnerDamage;
    return false;
  }

  function resumeTurnEndDeferredDamage(state: GameState, action: LegalAction, output?: ChronicleOutputContext) {
    const side = state.deferredRunnerDamage?.endingSide;
    if (!side || state.pendingChoice || state.pendingFirstDamageRewards) return;
    if (state.winner) {
      delete state.deferredRunnerDamage;
      return;
    }
    state.activeSide = side;
    finishEndTurnAfterTagPrevention(state, side, action, output);
  }

  function resumeEndTurnAfterTagPrevention(
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    resumeEndTurnTagSequence(endTurnTagContinuationHost(state, output), legalAction);
  }

  function endTurnTagContinuationHost(
    state: GameState,
    output?: ChronicleOutputContext,
  ): EndTurnTagContinuationHost {
    return {
      state,
      sources: {
        activeSourceIds: () => activeEndTurnTagSourceIds(state),
        definitionId: (cardId) => definitionFor(state, cardId).id,
      },
      tags: {
        addRunnerTagsWithPrevention: (
          legalAction,
          amount,
          sourceDefinitionId,
        ) =>
          addRunnerTagsWithPrevention(
            state,
            legalAction,
            amount,
            sourceDefinitionId,
          ),
      },
      finishEndTurn: (side, legalAction) => {
        if (side === "runner")
          resolveTemporaryProgramInstallReturns(state, legalAction);
        finishEndTurnAfterTagPrevention(state, side, legalAction, output);
      },
    };
  }

  function clearTemporaryIceStrengthModifiersUntilEndOfTurn(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const modifiers = state.temporaryIceStrengthModifiersUntilEndOfTurn ?? [];
    if (modifiers.length === 0) return;
    const currentSerial = currentTurnSerial(state);
    const remaining = [];
    let removedAmount = 0;
    const affectedDefinitionIds: CardDefinitionId[] = [];
    for (const modifier of modifiers) {
      if (modifier.turnSerial > currentSerial) {
        remaining.push(modifier);
        continue;
      }
      const instance = state.cardInstances[modifier.targetIceId];
      if (instance) {
        state.cardInstances[modifier.targetIceId] = {
          ...instance,
          strengthModifier: Math.max(
            0,
            Math.floor(instance.strengthModifier ?? 0) - modifier.amount,
          ),
        };
        affectedDefinitionIds.push(
          definitionFor(state, modifier.targetIceId).id,
        );
      }
      removedAmount += modifier.amount;
    }
    if (remaining.length > 0)
      state.temporaryIceStrengthModifiersUntilEndOfTurn = remaining;
    else delete state.temporaryIceStrengthModifiersUntilEndOfTurn;
    if (removedAmount <= 0) return;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      temporaryIceStrengthRemoved: removedAmount,
      temporaryIceStrengthTargetDefinitionIds: affectedDefinitionIds
        .sort()
        .join(","),
    };
  }

  function clearTemporaryBreakerStrengthModifiersUntilEndOfTurn(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const modifiers =
      state.temporaryBreakerStrengthModifiersUntilEndOfTurn ?? [];
    if (modifiers.length === 0) return;
    const currentSerial = currentTurnSerial(state);
    const remaining = modifiers.filter(
      (modifier) => modifier.turnSerial > currentSerial,
    );
    const expired = modifiers.filter(
      (modifier) => modifier.turnSerial <= currentSerial,
    );
    if (remaining.length > 0)
      state.temporaryBreakerStrengthModifiersUntilEndOfTurn = remaining;
    else delete state.temporaryBreakerStrengthModifiersUntilEndOfTurn;
    if (expired.length === 0) return;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      turnBreakerStrengthModifiersExpired: expired.length,
      turnBreakerStrengthBonusExpiredAmount: expired.reduce(
        (sum, modifier) => sum + modifier.amount,
        0,
      ),
    };
  }

  function clearTemporaryRunnerMemoryLimitModifiersUntilEndOfTurn(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const modifiers =
      state.temporaryRunnerMemoryLimitModifiersUntilEndOfTurn ?? [];
    if (modifiers.length === 0) return;
    const currentSerial = currentTurnSerial(state);
    const remaining = modifiers.filter(
      (modifier) => modifier.turnSerial > currentSerial,
    );
    const removedAmount = modifiers
      .filter((modifier) => modifier.turnSerial <= currentSerial)
      .reduce(
        (sum, modifier) => sum + Math.max(0, Math.floor(modifier.amount)),
        0,
      );
    if (remaining.length > 0)
      state.temporaryRunnerMemoryLimitModifiersUntilEndOfTurn = remaining;
    else delete state.temporaryRunnerMemoryLimitModifiersUntilEndOfTurn;
    if (removedAmount <= 0) return;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      temporaryRunnerMemoryLimitReductionRemoved: removedAmount,
    };
  }

  function resolveTemporaryProgramInstallReturns(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const pending = state.temporaryProgramInstallReturns ?? [];
    // The marker is produced by the actual installation. It is not a second
    // return list: validate the existing obligation against current rig
    // installations, including a missing duty or a coherent same-def swap.
    for(const id of state.runner.rig.programs){
      const marker=state.cardInstances[id]?.temporaryProgramReturnAnchor;
      if(marker!==undefined){
        const duties=pending.filter(e=>e.cardId===id);
        if(duties.length!==1||duties[0]!.chronicle?.installationOriginStateVersion!==marker.originStateVersion||duties[0]!.chronicle?.installedStateVersion!==marker.installedStateVersion)throw Error("temporary_program_return_duty_missing");
      }
    }
    if (pending.length === 0) return;
    const currentOrigins=new Set<number>();
    for(const entry of pending){
      const c=entry.chronicle;
      // Every current producer binds this obligation at actual installation.
      // An absent context (even when its independent anchor is also absent)
      // is not evidence of a historical producer or a valid legacy state.
      if(!c)throw Error("temporary_program_return_origin_invalid");
      const binding=temporaryProgramInstallProfile(CARD_DEFINITIONS_BY_ID[c.sourceDefinitionId]);
      if(!binding||binding.sourceAbilityId!==c.sourceAbilityId||c.sourceDefinitionId!==entry.sourceCardDefinitionId||!Number.isSafeInteger(c.installationOriginStateVersion)||c.installationOriginStateVersion<1||!Number.isSafeInteger(c.installedStateVersion)||![2,3].includes(c.installedStateVersion-c.installationOriginStateVersion)||c.installedStateVersion>state.stateVersion||c.turnSerial!==state.turnSerial||currentOrigins.has(c.installationOriginStateVersion)||state.cardInstances[entry.cardId]?.definitionId!==c.definitionId||state.cardInstances[entry.cardId]?.temporaryProgramReturnAnchor?.originStateVersion!==c.installationOriginStateVersion||state.cardInstances[entry.cardId]?.temporaryProgramReturnAnchor?.installedStateVersion!==c.installedStateVersion||!state.runner.rig.programs.includes(entry.cardId))throw Error("temporary_program_return_origin_invalid");
      currentOrigins.add(c.installationOriginStateVersion);
    }
    const { trashedDefinitionIds, returns } =
      deps.returnRunnerInstalledProgramsToGrip(
        state,
        pending.map((entry) => entry.cardId),
      );
    state.temporaryProgramInstallReturns = [];
    const returnedDefinitionIds=returns.map(row=>row.definitionId);
    if (!returnedDefinitionIds.length&&!trashedDefinitionIds.length) return;
    if(returnedDefinitionIds.length){
      const results:TemporaryProgramReturnResult[]=returns.map(row=>{
        const source=pending.find(e=>e.cardId===row.cardId);
        if(!source?.chronicle||source.chronicle.definitionId!==row.definitionId)throw Error("temporary_program_return_result_unbound");
        return {sourceDefinitionId:source.sourceCardDefinitionId,installationOriginStateVersion:source.chronicle.installationOriginStateVersion,definitionId:row.definitionId,trashedDefinitionIds:row.trashedDefinitionIds};
      });
      // An independently resolved destination is authoritative. If a valid
      // lifecycle does not actually return every guest-bearing host to grip,
      // retain its truthful flat consequences without inventing a grouped
      // return or interrupting the native end-turn transition for presentation.
      if(results.flatMap(r=>r.trashedDefinitionIds).join(",")===trashedDefinitionIds.join(",")&&(legalAction.type==="end_turn"||legalAction.type==="resolve_choice")&&Number.isSafeInteger(state.turnSerial)){
        const cursor=createChronicleFlowCursor(state,CHRONICLE_START_SLOTS.temporaryProgramInstall);
        legalAction.temporaryProgramInstallChronicle={sourceDefinitionId:results[0]!.sourceDefinitionId,cursor:reportChronicleFlowCursor(state,cursor),receipt:{kind:"temporaryProgramInstall",phase:"returned",boundary:{endingSide:"runner",endingTurnSerial:state.turnSerial!,completionAction:legalAction.type,completionActor:legalAction.side},results}};
      }
    }
    legalAction.payload = {
      ...legalAction.payload,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "temporary_program_install_end_turn_return",
      returnedCount: returnedDefinitionIds.length,
      returnedCardDefinitionIds: returnedDefinitionIds.join(","),
      ...(trashedDefinitionIds.length
        ? {
            trashedCount: trashedDefinitionIds.length,
            trashedCardDefinitionIds: trashedDefinitionIds.join(","),
          }
        : {}),
    };
  }

  function resolveCorpObligationEndOfTurn(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const obligations = deps.activeObligationCount(state);
    if (obligations <= 0) return;
    const due = obligationDebtCreditsDue(state);
    const creditsBefore = state.corp.credits;
    if (corpGeneralCreditAvailability(state) < due) {
      state.winner = "runner";
      state.gameEndReason = "obligation_debt_unpaid";
      state.phase = "game_over";
      state.timingPoint = "game.checkpoint";
      delete state.pendingChoice;
      discardRunAtGameEnd(state);
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        obligationDebtAbility: "end_of_turn_payment",
        activeObligationDebtCount: obligations,
        obligationDebtPaymentDue: due,
        obligationDebtPaymentPaid: 0,
        obligationDebtPaymentFailed: true,
        corpCreditsBefore: creditsBefore,
        corpCreditsAfter: state.corp.credits,
      };
      return;
    }
    state.corp.credits -= due;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      obligationDebtAbility: "end_of_turn_payment",
      activeObligationDebtCount: obligations,
      obligationDebtPaymentDue: due,
      obligationDebtPaymentPaid: due,
      corpCreditsBefore: creditsBefore,
      corpCreditsAfter: state.corp.credits,
    };
  }

  function startDiscardPhase(
    state: GameState,
    side: Side,
    legalAction?: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    state.activeSide = side;
    if (side === "runner") {
      state.phase = "runner_discard_phase";
      state.timingPoint = "runner_discard.flatline_check";
      if (maxHandSize(state, "runner") < 0) {
        state.winner = "corp";
        state.gameEndReason = "flatline";
        state.phase = "game_over";
        state.timingPoint = "game.checkpoint";
        delete state.pendingChoice;
        discardRunAtGameEnd(state);
        return;
      }
      processDiscardStep(state, "runner", legalAction, output);
      return;
    }

    state.phase = "corp_discard_phase";
    state.timingPoint = "corp_discard.select_cards";
    processDiscardStep(state, "corp", legalAction, output);
  }

  function processDiscardStep(
    state: GameState,
    side: Side,
    legalAction?: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    const hand = deps.handForSide(state, side);
    const requiredDiscardCount = hand.length - maxHandSize(state, side);
    if (requiredDiscardCount <= 0) {
      completeDiscardPhase(state, side, legalAction, output);
      return;
    }
    state.timingPoint =
      side === "corp"
        ? "corp_discard.select_cards"
        : "runner_discard.select_cards";
    state.pendingChoice = deps.discardChoice(
      state,
      side,
      requiredDiscardCount,
      state.stateVersion + 1,
    );
  }

  function completeDiscardPhase(
    state: GameState,
    side: Side,
    legalAction?: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    const effects: AutomaticEffectCollector = [];
    const firstEffect = legalAction?.resolvedEffects?.length ?? 0;
    if (side === "runner") {
      const history = requireRunnerTurnRunHistory(state);
      if (history.current === null)
        throw Object.assign(new Error("Der abzuschließende Runnerzug fehlt."), {
          code: "runner_turn_run_history_current_missing",
          owner: "completeDiscardPhase",
        });
      history.previous = history.current.slice();
      history.current = null;
      if (state.runnerTurnFlags) {
        delete state.runnerTurnFlags.restrictedRunGrants;
        delete state.runnerTurnFlags.hardwareTrashRestrictedRunUsed;
      }
      links.startCorpTurn(state, effects, legalAction);
    } else {
      links.startRunnerTurn(state, effects, legalAction, output);
    }
    links.appendResolvedEffectsToPayload(legalAction, effects);
    if (legalAction) {
      legalAction.payload = {
        ...legalAction.payload,
        nextTurnSide: side === "runner" ? "corp" : "runner",
      };
      // Opening effects can be appended directly or through the collector.
      const resolved = legalAction.resolvedEffects;
      if (resolved) {
        for (let i = firstEffect; i < resolved.length; i += 1) {
          resolved[i] = { ...resolved[i]!, atTurnStart: true };
        }
      }
    }
  }

  return {
    resolveEndTurnTagIfRunnerReceivedTag,
    resolveFieldReporterEndOfRunnerTurn,
    resolveDelayedEndTurnDamageEffects,
    endTurn,
    resumeEndTurnAfterTagPrevention,
    resumeRunnerEndTurnAfterDamage,
    resumeTurnEndDeferredDamage,
    resolveTemporaryProgramInstallReturns,
    resolveCorpObligationEndOfTurn,
    startDiscardPhase,
    processDiscardStep,
    completeDiscardPhase,
  };
}
