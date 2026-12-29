import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import {
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import {
  ensureCorpTurnFlags,
  ensureRunnerTurnFlags,
  setCardCounter,
} from "../state/turn-flags-counters";
import {
  RESTRICTED_ACTION_GRANT_KEYS,
  clearRestrictedActionGrant,
  consumeRestrictedActionGrant,
  currentRestrictedActionGrant,
  restrictedActionGrant,
  restrictedInstallMatches,
  relinquishRestrictedActionGrant,
  restrictedActionGrantRemaining,
  restrictedActionGrantTemporaryCredits,
} from "../state/restricted-action-grants";
import { type RunnerDrawActionContext } from "../turn/runner-draw-actions";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { runnerInstalledProgramMemoryCost } from "../install/runner-program-install-memory";
import type { RuntimeDeps } from "./runtime-shared";

export function createEconomyRuntimeServices(
  deps: RuntimeDeps,
): import("./economy-runtime-port").EconomyRuntimePort {
  function expireScoredAgendaInstallRezCreditAbilities(state: GameState): void {
    for (const agendaId of state.corp.scoreArea) {
      const definition = definitionFor(state, agendaId);
      if (
        deps.scoredAgendaKindForDefinition(definition) ===
        "scored_agenda_credit_until_install_or_rez"
      )
        setCardCounter(state, agendaId, "mark", 0);
    }
  }

  function isCorpInstallableCardType(definition: CardDefinition): boolean {
    return (
      definition.side === "corp" &&
      (definition.type === "ice" ||
        definition.type === "agenda" ||
        definition.type === "asset" ||
        definition.type === "upgrade")
    );
  }

  function edgerunnerTempsInstallActionsRemaining(state: GameState): number {
    return restrictedActionGrantRemaining(
      state.corpTurnFlags,
      RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall,
    );
  }

  function clearEdgerunnerTempsInstallFlags(state: GameState): void {
    const flags = ensureCorpTurnFlags(state);
    clearRestrictedActionGrant(
      flags,
      RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall,
    );
  }

  function consumeEdgerunnerTempsInstallAction(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    if (
      legalAction.side !== "corp" ||
      legalAction.type !== "install_card" ||
      legalAction.payload?.v1922EdgerunnerTempsInstallAction !== true
    )
      return;
    const flags = ensureCorpTurnFlags(state);
    const grant = restrictedActionGrant(
      flags,
      RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall,
    );
    if (!grant || !restrictedInstallMatches(grant, legalAction.payload))
      throw Error("restricted_action_grant_install_offer_changed");
    const remainingAfter = consumeRestrictedActionGrant(
      flags,
      RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922CorpOperationAbility: "install_action_bundle",
      edgerunnerTempsInstallActionSpent: true,
      edgerunnerTempsInstallActionsRemaining: remainingAfter,
    };
  }

  function valuPakProgramInstallActionsRemaining(state: GameState): number {
    return restrictedActionGrantRemaining(
      state.runnerTurnFlags,
      RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
    );
  }

  function valuPakTemporaryProgramInstallCredits(state: GameState): number {
    return restrictedActionGrantTemporaryCredits(
      state.runnerTurnFlags,
      RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
    );
  }

  function runnerInstallableProgramIdsForValuPak(
    state: GameState,
  ): CardInstanceId[] {
    const activeBundle = valuPakProgramInstallActionsRemaining(state) > 0;
    const prospectiveTemporaryCredit = activeBundle
      ? valuPakTemporaryProgramInstallCredits(state)
      : 1;
    return state.runner.grip.filter((cardId) => {
      const definition = definitionFor(state, cardId);
      return (
        definition.type === "program" &&
        deps.availableRunnerProgramInstallCredits(state) +
          prospectiveTemporaryCredit >=
          runnerInstallCreditCost(state, cardId) &&
        runnerProgramInstallMemoryReachableAfterTrash(state, definition)
      );
    });
  }

  function installedRunnerProgramTrashOptionsForInstall(
    state: GameState,
  ): CardInstanceId[] {
    return state.runner.rig.programs.slice().sort();
  }

  function runnerProgramInstallMemoryReachableAfterTrash(
    state: GameState,
    definition: CardDefinition,
  ): boolean {
    const memoryCost = definition.memoryCost ?? 0;
    if (state.runner.memoryUsed + memoryCost <= runnerMemoryLimit(state))
      return true;
    const maximumFreedMemory = installedRunnerProgramTrashOptionsForInstall(
      state,
    ).reduce((sum, cardId) => {
      if (!deps.runnerProgramUsesMemory(state, cardId)) return sum;
      return (
        sum +
        runnerInstalledProgramMemoryCost(
          state.cardInstances[cardId],
          definitionFor(state, cardId),
        )
      );
    }, 0);
    return (
      state.runner.memoryUsed + memoryCost - maximumFreedMemory <=
      runnerMemoryLimit(state)
    );
  }

  function shouldOfferRunnerProgramTrashBeforeInstall(
    state: GameState,
    definition: CardDefinition,
  ): boolean {
    return (
      definition.type === "program" &&
      installedRunnerProgramTrashOptionsForInstall(state).length > 0 &&
      runnerProgramInstallMemoryReachableAfterTrash(state, definition)
    );
  }

  function clearValuPakProgramInstallFlags(state: GameState): void {
    const flags = ensureRunnerTurnFlags(state);
    clearRestrictedActionGrant(
      flags,
      RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
    );
  }

  function stopValuPakProgramInstallSequence(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    if (
      legalAction.side !== "runner" ||
      legalAction.type !== "stop_restricted_action_sequence" ||
      legalAction.payload?.v1922ValuPakSequenceStop !== true
    ) {
      throw new Error(
        "Nur die aktive Valu-Pak-Installationssequenz kann beendet werden.",
      );
    }
    const key = RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall;
    const grant = currentRestrictedActionGrant(state, "runner", key);
    if (!grant || !restrictedInstallMatches(grant, legalAction.payload))
      throw Error("restricted_action_grant_stop_offer_changed");
    const { remainingActions } = relinquishRestrictedActionGrant(
      state,
      "runner",
      key,
    );
    const returnedTemporaryCredits = grant.temporaryCredits?.amount ?? 0;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "program_install_action_bundle",
      valuPakSequenceStopped: true,
      valuPakRestrictedActionsForgone: remainingActions,
      valuPakTemporaryCreditsReturned: returnedTemporaryCredits,
      runnerClicksAfter: state.runner.clicks,
    };
  }

  function consumeValuPakProgramInstallAction(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    if (
      legalAction.side !== "runner" ||
      (legalAction.type !== "install_card" &&
        !(
          legalAction.type === "resolve_choice" &&
          legalAction.payload?.runnerProgramTrashBeforeInstallResolved === true
        )) ||
      legalAction.payload?.v1922ValuPakInstallAction !== true
    )
      return;
    const flags = ensureRunnerTurnFlags(state);
    const grant = restrictedActionGrant(
      flags,
      RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
    );
    if (!grant || !restrictedInstallMatches(grant, legalAction.payload))
      throw Error("restricted_action_grant_install_offer_changed");
    const remainingAfter = consumeRestrictedActionGrant(
      flags,
      RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerEventAbility: "program_install_action_bundle",
      valuPakInstallActionSpent: true,
      valuPakProgramInstallActionsRemaining: remainingAfter,
      valuPakTemporaryProgramInstallCreditsAfter:
        valuPakTemporaryProgramInstallCredits(state),
    };
  }

  function runnerDrawActionContext(state: GameState): RunnerDrawActionContext {
    return {
      drawTaxSourceCount: deps.drawTaxSourceIds(state).length,
      projectedDrawCount: deps.activeCrashEverettSourceId(state) ? 2 : 1,
    };
  }

  return {
    expireScoredAgendaInstallRezCreditAbilities,
    isCorpInstallableCardType,
    edgerunnerTempsInstallActionsRemaining,
    clearEdgerunnerTempsInstallFlags,
    consumeEdgerunnerTempsInstallAction,
    valuPakProgramInstallActionsRemaining,
    valuPakTemporaryProgramInstallCredits,
    runnerInstallableProgramIdsForValuPak,
    installedRunnerProgramTrashOptionsForInstall,
    runnerProgramInstallMemoryReachableAfterTrash,
    shouldOfferRunnerProgramTrashBeforeInstall,
    stopValuPakProgramInstallSequence,
    clearValuPakProgramInstallFlags,
    consumeValuPakProgramInstallAction,
    runnerDrawActionContext,
  };
}
