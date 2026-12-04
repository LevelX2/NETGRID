import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { microtechHostedProgramIds } from "../state/microtech-backup";

export type RunFortTriggerExecutionHost = {
  state: GameState;
  actions: {
    spendClick: (state: GameState, side: Side) => void;
  };
  cards: {
    definitionFor: (state: GameState, cardId: CardInstanceId) => CardDefinition;
    mustInstance: (
      source: Record<CardInstanceId, CardInstance>,
      cardId: CardInstanceId,
    ) => CardInstance;
    runnerUtilityLongtailKindForDefinition: (
      definition: CardDefinition,
    ) => string | undefined;
  };
  zones: {
    removeFromAllZones: (state: GameState, cardId: CardInstanceId) => void;
  };
  run: {
    resolveSuccessfulRunFollowupAbility: (legalAction: LegalAction) => {
      handled: boolean;
    };
    resolveFullyBrokenPassedIceDerezAndEndRun: (
      legalAction: LegalAction,
    ) => void;
    resolveFullyBrokenPassedIceCounters?: (legalAction: LegalAction) => void;
    resolveFullyBrokenPassedIceDerez?: (legalAction: LegalAction) => void;
    resolveFullyBrokenPassedIceTrash: (legalAction: LegalAction) => void;
    resolveFortPassAdvancementWindow: (legalAction: LegalAction) => void;
    resolvePostPassOtherFortIceMove: (legalAction: LegalAction) => void;
    resolveStartRunIceRepositionWindow: (legalAction: LegalAction) => void;
    resolveApproachIceExposeAbility: (legalAction: LegalAction) => void;
    resolveApproachIceExposeViewingDecision: (legalAction: LegalAction) => void;
    startHqIceSwapChoice: (legalAction: LegalAction) => void;
  };
};

export type RunFortTriggerExecutionResult = {
  handled: boolean;
  actionType?: LegalAction["type"];
};

export function handleRunFortTriggerExecution(
  host: RunFortTriggerExecutionHost,
  legalAction: LegalAction,
): RunFortTriggerExecutionResult {
  if (legalAction.type !== "trigger_ability") return { handled: false };
  if (
    legalAction.payload?.runnerUtilityAbility ===
    "add_counters_to_fully_broken_passed_ice"
  ) {
    if (!host.run.resolveFullyBrokenPassedIceCounters)
      throw Error("POST_PASS_COUNTER_OWNER_MISSING");
    host.run.resolveFullyBrokenPassedIceCounters(legalAction);
    return handled(legalAction);
  }

  if (
    legalAction.payload?.fortRunWindowAbility ===
    "move_rezzed_ice_from_other_fort_to_innermost"
  ) {
    host.run.resolvePostPassOtherFortIceMove(legalAction);
    return handled(legalAction);
  }

  if (host.run.resolveSuccessfulRunFollowupAbility(legalAction).handled)
    return handled(legalAction);
  if (
    legalAction.payload?.runnerUtilityAbility ===
    "derez_fully_broken_passed_ice_and_end_run"
  ) {
    host.run.resolveFullyBrokenPassedIceDerezAndEndRun(legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.runnerUtilityAbility ===
    "derez_fully_broken_passed_ice"
  ) {
    if (!host.run.resolveFullyBrokenPassedIceDerez)
      throw new Error("Post-Pass-Derez-Resolver fehlt.");
    host.run.resolveFullyBrokenPassedIceDerez(legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.runnerUtilityAbility ===
    "trash_fully_broken_passed_ice"
  ) {
    host.run.resolveFullyBrokenPassedIceTrash(legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.v1922RunnerHardwareAbility ===
    "return_top_hosted_program"
  ) {
    resolveTopHostedProgramReturn(host, legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.fortRunWindowAbility ===
    "add_advancement_counters_after_passing_last_ice_on_this_fort"
  ) {
    host.run.resolveFortPassAdvancementWindow(legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.fortRunWindowAbility ===
      "move_self_to_different_position_on_same_fort" ||
    legalAction.payload?.fortRunWindowAbility ===
      "move_self_to_outermost_position_on_other_fort"
  ) {
    host.run.resolveStartRunIceRepositionWindow(legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.approachIceExposeDecision) {
    host.run.resolveApproachIceExposeAbility(legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.approachIceExposeViewDecision) {
    host.run.resolveApproachIceExposeViewingDecision(legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.v1918UpgradeAbility === "hq_ice_swap") {
    host.run.startHqIceSwapChoice(legalAction);
    return handled(legalAction);
  }

  return { handled: false };
}

export function hostedProgramIdsOnHardware(
  host: Pick<RunFortTriggerExecutionHost, "state" | "cards">,
  hostId: CardInstanceId,
): CardInstanceId[] {
  if (isHostedProgramReturnSource(host, hostId))
    return microtechHostedProgramIds(host.state, hostId);
  return hostedCardsOn(host.state, hostId)
    .filter(
      (cardId) =>
        host.cards.definitionFor(host.state, cardId).type === "program",
    )
    .sort();
}

export function topHostedProgramOnHardware(
  host: Pick<RunFortTriggerExecutionHost, "state" | "cards">,
  hostId: CardInstanceId,
): CardInstanceId | undefined {
  return hostedProgramIdsOnHardware(host, hostId).at(-1);
}

function resolveTopHostedProgramReturn(
  host: RunFortTriggerExecutionHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf Microtech Backup Drive nutzen.");
  const sourceCardId = String(legalAction.payload?.cardId ?? "");
  if (!state.runner.rig.hardware.includes(sourceCardId))
    throw new Error("Microtech Backup Drive ist nicht installiert.");
  if (!isHostedProgramReturnSource(host, sourceCardId))
    throw new Error(
      "Die Microtech-Backup-Drive-Faehigkeit passt nicht zur Karte.",
    );
  const targetProgramId = String(legalAction.payload?.targetProgramId ?? "");
  const topHostedId = topHostedProgramOnHardware(host, sourceCardId);
  if (!targetProgramId || targetProgramId !== topHostedId)
    throw new Error("Nur das oberste Microtech-Programm darf genommen werden.");
  const targetDefinitionId = host.cards.definitionFor(
    state,
    targetProgramId,
  ).id;
  host.actions.spendClick(state, "runner");
  host.zones.removeFromAllZones(state, targetProgramId);
  state.runner.grip.push(targetProgramId);
  const instance = host.cards.mustInstance(
    state.cardInstances,
    targetProgramId,
  );
  const {
    hostedOn: _hostedOn,
    microtechBackupOrder: _microtechBackupOrder,
    ...withoutHost
  } = instance;
  void _hostedOn;
  void _microtechBackupOrder;
  state.cardInstances[targetProgramId] = {
    ...withoutHost,
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "grip" },
  };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    v1922RunnerHardwareAbility: "return_top_hosted_program",
    sourceDefinitionId: host.cards.definitionFor(state, sourceCardId).id,
    returnedCardDefinitionId: targetDefinitionId,
    returnedToGrip: true,
    hostedProgramCountAfter: hostedProgramIdsOnHardware(host, sourceCardId)
      .length,
  };
}

function isHostedProgramReturnSource(
  host: Pick<RunFortTriggerExecutionHost, "state" | "cards">,
  sourceCardId: CardInstanceId,
): boolean {
  return (
    host.cards.runnerUtilityLongtailKindForDefinition(
      host.cards.definitionFor(host.state, sourceCardId),
    ) === "replace_installed_program_trash_with_host_on_source"
  );
}

function hostedCardsOn(
  state: GameState,
  hostId: CardInstanceId,
): CardInstanceId[] {
  return Object.entries(state.cardInstances)
    .filter(([, instance]) => instance.hostedOn === hostId)
    .map(([cardId]) => cardId as CardInstanceId)
    .sort();
}

function handled(legalAction: LegalAction): RunFortTriggerExecutionResult {
  return { handled: true, actionType: legalAction.type };
}
