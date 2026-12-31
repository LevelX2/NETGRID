import { isChoiceSourceOf } from "@netgrid/shared";
import { assertRevealedStackInstallProtection, requireRevealedStackInstallCursor, reportRevealedStackInstall } from "./revealed-stack-install-chronicle";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { PendingChoiceResolutionHost } from "../choices/pending-choice-resolution-host";

type RevealedStackInstallTrashHost = {
  state: Pick<
    GameState,
    | "runner"
    | "run"
    | "pendingChoice"
    | "cardInstances"
    | "specialZones"
    | "pendingRevealedStackProgramInstall"
  >;
  choice: ChoiceRequest;
  legalAction: LegalAction;
  cards: { definitionFor: (cardId: CardInstanceId) => CardDefinition };
  trashRunnerInstalledCardWithPrevention: (
    cardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
  ) => boolean;
};

/** Bind the already selected program before the source-trash response boundary. */
export function trashRevealedStackInstallSource(
  host: RevealedStackInstallTrashHost,
  sourceCardId: CardInstanceId,
  selectedProgramId: CardInstanceId,
): boolean {
  const { state, choice } = host;
  const run = state.run;
  if (!run) throw Error("revealed_stack_install_run_missing");
  const bound = state.pendingRevealedStackProgramInstall;
  if (bound) {
    if (
      !bound.trashResolved ||
      bound.choice.choiceId !== choice.choiceId ||
      bound.choice.source !== choice.source ||
      bound.sourceCardId !== sourceCardId ||
      bound.selectedProgramId !== selectedProgramId ||
      bound.runId !== run.runId ||
      bound.sourceDefinitionId !== host.cards.definitionFor(sourceCardId).id ||
      typeof bound.sourceTrashed !== "boolean"
    )
      throw Error("revealed_stack_install_continuation_unbound");
    return false;
  }
  if (!state.runner.rig.programs.includes(sourceCardId))
    throw Error("revealed_stack_install_source_not_installed");
  const sourceDefinitionId = host.cards.definitionFor(sourceCardId).id;
  state.pendingRevealedStackProgramInstall = {
    choice: structuredClone(choice),
    sourceCardId,
    sourceDefinitionId,
    selectedProgramId,
    runId: run.runId,
    trashResolved: false,
  };
  delete state.pendingChoice;
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    cardId: sourceCardId,
    sourceDefinitionId,
    hiddenZoneBarrier: true,
    revealedStackInstallStatus: "trash_prevention",
    revealedStackInstallSourceDefinitionId: sourceDefinitionId,
    revealedStackInstallProgramDefinitionId:
      host.cards.definitionFor(selectedProgramId).id,
    revealCount: Math.min(5, state.runner.stack.length),
    installed: false,
  };
  if (
    host.trashRunnerInstalledCardWithPrevention(
      sourceCardId,
      sourceDefinitionId,
    )
  )
    return true;
  recordSourceTrashResult(state, host.legalAction);
  return false;
}

export function completeRevealedStackInstallSourceTrash(
  host: RevealedStackInstallTrashHost,
): boolean {
  const bound = host.state.pendingRevealedStackProgramInstall;
  if (!bound?.trashResolved || typeof bound.sourceTrashed !== "boolean")
    throw Error("revealed_stack_install_trash_receipt_missing");
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    sourceDefinitionId:
      bound.prevention?.sourceDefinitionId ?? bound.sourceDefinitionId,
    revealedStackInstallStatus: "installed",
    revealedStackInstallSourceDefinitionId: bound.sourceDefinitionId,
    revealedStackInstallProgramDefinitionId: host.cards.definitionFor(
      bound.selectedProgramId,
    ).id,
  };
  publishRevealedStackInstallPrevention(host.state, host.legalAction);
  delete host.state.pendingRevealedStackProgramInstall;
  return bound.sourceTrashed;
}

function recordSourceTrashResult(
  state: RevealedStackInstallTrashHost["state"],
  action: LegalAction,
): void {
  const bound = state.pendingRevealedStackProgramInstall;
  if (!bound || bound.trashResolved)
    throw Error("revealed_stack_install_trash_receipt_unbound");
  const installed = state.runner.rig.programs.includes(bound.sourceCardId);
  const instance = state.cardInstances[bound.sourceCardId];
  const backupHost = instance?.hostedOn;
  const backedUp =
    !installed &&
    instance?.zone.side === "special" &&
    instance.zone.zone === "set_aside" &&
    state.specialZones?.setAside.includes(bound.sourceCardId) &&
    backupHost !== undefined &&
    state.runner.rig.hardware.includes(backupHost) &&
    Number.isSafeInteger(instance.microtechBackupOrder) &&
    instance.microtechBackupOrder! > 0;
  const trashed = state.runner.heap.includes(bound.sourceCardId);
  if (!installed && !trashed && !backedUp)
    throw Error("revealed_stack_install_source_destination_invalid");
  bound.trashResolved = true;
  bound.sourceTrashed = trashed;
  if (backedUp)
    bound.backedUpOnDefinitionId =
      state.cardInstances[backupHost]!.definitionId;
  const payload = action.payload;
  if (
    payload?.eventModificationDecision === "apply" &&
    typeof payload.preventedTrashCount === "number" &&
    payload.preventedTrashCount > 0
  ) {
    if (typeof payload.sourceDefinitionId !== "number")
      throw Error("revealed_stack_install_prevention_source_unbound");
    bound.prevention = {
      sourceDefinitionId: payload.sourceDefinitionId,
      disposition:
        payload.sourceTrashed === true
          ? "trashed"
          : payload.returnedSourceToGrip === true
            ? "returned"
            : "retained",
      preventedCount: payload.preventedTrashCount,
      ...(typeof payload.paidCredits === "number"
        ? { paidCredits: payload.paidCredits }
        : {}),
    };
  }
}

/** Resume the exact earlier choice, never reopen selection of a different program. */
export function resumeRevealedStackInstallAfterTrash(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (
    !state.pendingRevealedStackProgramInstall ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.replacementWindow
  )
    return;
  recordSourceTrashResult(state, legalAction);
  const bound = state.pendingRevealedStackProgramInstall;
  state.pendingChoice = structuredClone(bound.choice);
  const result = host.hiddenZone.handleHiddenZoneSearchChoice(
    state,
    legalAction,
    {
      matchId: state.matchId,
      side: "runner",
      actionId: legalAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: bound.choice.choiceId,
        selectedOptionIds: [`card_${bound.selectedProgramId}`],
      },
    },
  );
  if (!result.handled) throw Error("revealed_stack_install_resume_unhandled");
  if (result.deletePendingChoice) delete state.pendingChoice;
}

export function publishPendingRevealedStackInstall(
  state: GameState,
  legalAction: LegalAction,
): void {
  assertRevealedStackInstallProtection(state);
  const bound = state.pendingRevealedStackProgramInstall;
  if (!bound) return;
  const program = state.cardInstances[bound.selectedProgramId];
  if (!program) throw Error("revealed_stack_install_program_binding_missing");
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    revealedStackInstallStatus: bound.trashResolved
      ? "memory"
      : "trash_prevention",
    revealedStackInstallSourceDefinitionId: bound.sourceDefinitionId,
    revealedStackInstallProgramDefinitionId: program.definitionId,
  };
}

export function publishRevealedStackInstallPrevention(
  state: Pick<GameState, "pendingRevealedStackProgramInstall">,
  action: LegalAction,
): void {
  const bound = state.pendingRevealedStackProgramInstall;
  if (!bound) return;
  if (bound.backedUpOnDefinitionId !== undefined)
    action.payload = {
      ...(action.payload ?? {}),
      revealedStackInstallBackupSourceDefinitionId:
        bound.backedUpOnDefinitionId,
    };
  if (!bound.prevention) return;
  const prevention = bound.prevention;
  action.payload = {
    ...(action.payload ?? {}),
    revealedStackInstallPreventionSourceDefinitionId:
      prevention.sourceDefinitionId,
    revealedStackInstallPreventionDisposition: prevention.disposition,
    revealedStackInstallPreventedCount: prevention.preventedCount,
    ...(prevention.paidCredits !== undefined
      ? { revealedStackInstallPreventionPaidCredits: prevention.paidCredits }
      : {}),
  };
  delete bound.prevention;
}

/** A protection transition may leave the same native window open. The final owner
 * reports a synchronous completion itself; never add a second intermediate step. */
export function reportPendingRevealedStackInstall(state: GameState, action: LegalAction): void {
  const bound = state.pendingRevealedStackProgramInstall;
  if (!bound || action.revealedStackInstallChronicle ||
      !isChoiceSourceOf(bound.choice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching")) return;
  const cursor = requireRevealedStackInstallCursor(state, bound.choice);
  reportRevealedStackInstall(state, action, cursor, bound.sourceDefinitionId, bound.trashResolved ? "memory" : "trash_prevention");
}
