import { actionCreditCost } from "../../mechanics/action-cost";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { CHRONICLE_START_SLOTS } from "@netgrid/shared";
import { createChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { runnerGripInstallActionsForEffect } from "../legal-actions";
import { selectedChoiceIds } from "../choices/choice-validation";
import type { TurnBasicExecutionHost } from "../turn/turn-basic-execution";
import { installCard, type InstallCardHost } from "./install-card";
import {
  RUNNER_DRAW_INSTALL_SOURCE,
  runnerDrawInstallBinding,
  reportRunnerDrawInstall,
  assertRevealedSearchInstallOrigin,
  hardwareBundleDiscountOffer,
} from "./runner-draw-install-state";

import { resumeInstallThenCentralRunChoice } from "../play/install-then-central-run";

function offers(state: GameState) {
  const { pending, rule } = runnerDrawInstallBinding(state);
  return runnerGripInstallActionsForEffect(
    state,
    hardwareBundleDiscountOffer(state),
  ).filter((action) => {
    const target = state.cardInstances[String(action.payload?.cardId)];
    const type =
      target && engineCardByDefinitionId(target.definitionId)?.cardType;
    return (
      (type === "program" || type === "hardware") &&
      rule.allowedTypes.includes(type) &&
      (!pending.searchResult ||
        (target &&
          pending.searchResult.targetCardIds.includes(target.instanceId)))
    );
  });
}

export function startRunnerDrawInstall(
  state: GameState,
  action: LegalAction,
  sourceCardId: CardInstanceId,
  draw: Pick<
    TurnBasicExecutionHost["draw"],
    "drawRunnerCards" | "applyRunnerDrawSummaryPayload"
  >,
): void {
  if (
    state.pendingRunnerDrawInstall ||
    state.pendingChoice ||
    state.run ||
    state.activeSide !== "runner" ||
    state.turnSerial === undefined
  )
    throw Error("runner_draw_install_window_occupied");
  state.pendingRunnerDrawInstall = {
    chronicle: createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.drawInstall),
    sourceCardId,
    sourceDefinitionId: state.cardInstances[sourceCardId]!.definitionId,
    originActionId: action.actionId,
    turnSerial: state.turnSerial,
    stage: "drawing",
    drawnCount: 0,
  };
  const { pending, rule } = runnerDrawInstallBinding(state);
  const summary = draw.drawRunnerCards(state, rule.drawCount);
  pending.drawnCount = summary.drawnCount;
  if (state.runnerDrawSequence)
    pending.drawSequenceId = state.runnerDrawSequence.sequenceId;
  draw.applyRunnerDrawSummaryPayload(state, action, summary);
  reportRunnerDrawInstall(state, action, "drawing");
}

/** Draw/tax/replacement owners finish before the current hand is offered. */
export function resumeRunnerDrawInstall(
  state: GameState,
  action: LegalAction,
  quotePoolCost?: (state: GameState, install: LegalAction) => number,
): void {
  if (!state.pendingRunnerDrawInstall) return;
  if (state.winner) {
    delete state.pendingRunnerDrawInstall;
    return;
  }
  const { pending, rule } = runnerDrawInstallBinding(state);
  if (pending.installThenRun?.completed && pending.stage === "installing") {
    resumeInstallThenCentralRunChoice(state);
    return;
  }
  if (pending.stage !== "drawing") return;
  assertRevealedSearchInstallOrigin(state, action);
  if (
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.eventModificationWindow ||
    state.pendingAddTagContinuation
  ) {
    reportRunnerDrawInstall(state, action, "drawing");
    return;
  }
  state.activeSide = "runner";
  const actions = offers(state);
  // Always keep the same private decision boundary after a draw, even with no targets.
  if (!actions.length && rule.drawCount === 0) {
    if (action.payload?.hardwareInstallBundleStatus !== "installed")
      reportRunnerDrawInstall(state, action, "unavailable");
    delete state.pendingRunnerDrawInstall;
    return;
  }
  if (!quotePoolCost)
    throw Error("runner_optional_install_payment_owner_missing");
  pending.stage = "choosing";
  state.pendingChoice = {
    choiceId: `runner_draw_install_${pending.sourceCardId}_${state.stateVersion + 1}`,
    source: RUNNER_DRAW_INSTALL_SOURCE,
    sourceCardInstanceId: pending.sourceCardId,
    sourceCardDefinitionId: pending.sourceDefinitionId,
    presentationKey: pending.hardwareBundle
      ? "runner_hardware_install_bundle"
      : pending.installThenRun
        ? "runner_grip_install_required"
        : "runner_draw_install",
    side: "runner",
    kind: "select_cards",
    prompt: pending.hardwareBundle
      ? "Optional Hardware aus dem Paket installieren"
      : pending.installThenRun
        ? "Ein Programm oder Hardware installieren"
        : "Optional ein Programm oder Hardware installieren",
    minSelections: pending.installThenRun ? 1 : 0,
    maxSelections: 1,
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
    options: actions.map((install) => ({
      id: `install:${install.actionId}`,
      value: String(install.payload?.cardId),
      label: install.label,
      runnerInstallAction: {
        ...install,
        expiresAtStateVersion: state.stateVersion + 1,
      },
      metadata: {
        targetCardInstanceId: String(install.payload?.cardId),
        targetDefinitionId:
          state.cardInstances[String(install.payload?.cardId)]!.definitionId,
        creditCost: actionCreditCost(install),
        installPoolCreditCost: quotePoolCost(state, install),
        optionKind:
          install.payload?.runnerProgramTrashBeforeInstall === true
            ? "memory"
            : typeof install.payload?.hostOnCardId === "string"
              ? "hosted"
              : "install",
      },
    })),
  };
  if (action.payload?.hardwareInstallBundleStatus !== "installed")
    reportRunnerDrawInstall(state, action, "offered");
}

export function resolveRunnerDrawInstall(
  host: InstallCardHost,
  action: LegalAction,
  player: PlayerAction,
): void {
  const { state } = host;
  const { pending } = runnerDrawInstallBinding(state);
  assertRevealedSearchInstallOrigin(state);
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    pending.stage !== "choosing" ||
    choice?.source !== RUNNER_DRAW_INSTALL_SOURCE ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    player.side !== "runner" ||
    action.side !== "runner" ||
    selected.length > 1 ||
    (pending.installThenRun && selected.length !== 1)
  )
    throw Error("runner_draw_install_choice_unbound");
  if (!selected.length) {
    reportRunnerDrawInstall(state, action, "declined");
    delete state.pendingChoice;
    delete state.pendingRunnerDrawInstall;
    return;
  }
  const option = choice.options.find((o) => o.id === selected[0]);
  const install = offers(state).find(
    (a) => `install:${a.actionId}` === selected[0],
  );
  if (
    !option?.runnerInstallAction ||
    !install ||
    JSON.stringify(install.costs) !==
      JSON.stringify(option.runnerInstallAction.costs) ||
    JSON.stringify(install.payload) !==
      JSON.stringify(option.runnerInstallAction.payload)
  )
    throw Error("runner_draw_install_route_changed");
  delete state.pendingChoice;
  pending.stage = "installing";
  pending.normalInstallActionId = install.actionId;
  // Payment and MU continuations retain the actual selected choice action as origin.
  install.actionId = action.actionId;
  install.payload = {
    ...install.payload,
    gripInstallOriginActionId: pending.originActionId,
  };
  pending.installAction = structuredClone(install);
  installCard(host, install);
  if (install.drawInstallChronicle) action.drawInstallChronicle = install.drawInstallChronicle;
  if (install.revealedSearchInstallChronicle) action.revealedSearchInstallChronicle = install.revealedSearchInstallChronicle;
  action.payload = {
    ...action.payload,
    ...install.payload,
    hiddenZoneBarrier: true,
  };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    ...(install.resolvedEffects ?? []),
  ];
  if (state.pendingRunnerDrawInstall?.stage === "installing")
    reportRunnerDrawInstall(state, action, "installing");
}
