import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { startCorpHostedIceTrashSubroutine } from "./corp-hosted-ice-trash-subroutine";
import { cleanupEncounterDurationMarkers } from "./encounter-resolution";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { openInstalledIceTrashAttempt } from "./installed-ice-trash-protection";
import {
  assertRunnerMayTrashCorpCards,
  runnerMayTrashCorpCards,
} from "../../ability-engine/runner-corp-trash-prohibition";
import { queueDamageControlIceTrash } from "../corp/damage-control-reactions";
import { runnerTrashBlockedInFort } from "./fort-trash-protection";
import type { RandomPurpose, RezzedIceRewindBinding, RezzedIceRewindChoiceReceipt } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinition,
  type CardInstance,
  type CardInstanceId,
  type ChoiceRequest,
  type ChoiceSource,
  type CorpServer,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
  type SubroutineDefinition,
  bindChoiceSource,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { capabilityKey, canonicalCapabilityId } from "@netgrid/cards/engine";
import { printedIceRezCost } from "../payment/corp-rez-cost";
import { buildLegalAction } from "../turn/action-builders";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../state/maintenance-state";

type ActiveRun = NonNullable<GameState["run"]>;

export type EncounterSpecialWindowHost = {
  state: GameState;
  callbacks?: {
    iceStrengthFor?: (state: GameState, cardId: CardInstanceId) => number;
    derezCorpInstalledCard?: (cardId: CardInstanceId) => void;
    finishRun?: (successful: boolean, legalAction?: LegalAction) => void;
    resetBreakerStrength?: () => void;
    abandonDelayedSuccessfulRun?: (action: LegalAction) => void;
    rollDie?: (purpose: RandomPurpose) => number;
    spendCredits?: (side: Side, amount: number) => void;
    trashCorpInstalledCard?: (
      cardId: CardInstanceId,
      action?: LegalAction,
    ) => void;
    trashRunnerInstalledCardToHeap?: (
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
  };
};

export type EncounterSpecialWindowResult = {
  handled: boolean;
  suspended?: boolean;
  runShouldEnd?: boolean;
  stateChanged?: boolean;
};

export type SecretSpendCompareResult = EncounterSpecialWindowResult & {
  secretBidCorpAmount?: number;
  secretBidRunnerAmount?: number;
  revealed?: boolean;
};

export type RezzedIceRewindResult = EncounterSpecialWindowResult & {
  dieRoll?: number;
  repositionIceId?: CardInstanceId;
  repositionIndex?: number;
  runnerJacksOut?: boolean;
};

export type FullyBrokenPassedIceTrashWindowResult =
  EncounterSpecialWindowResult & {
    sourceCardId?: CardInstanceId;
    iceId?: CardInstanceId;
    paymentAmount?: number;
    paid?: boolean;
    iceTrashed?: boolean;
  };

export type FullyBrokenPassedIceWindowResult = EncounterSpecialWindowResult & {
  sourceCardId?: CardInstanceId;
  iceId?: CardInstanceId;
  paymentAmount?: number;
  paid?: boolean;
  iceDerezzed?: boolean;
};

export type SubmarinePostBidMarkerResult = EncounterSpecialWindowResult & {
  sourceCardId?: CardInstanceId;
  sourceDefinitionId?: number;
  forcedRunEndAfterEncounter?: boolean;
};

export type PostPassIceWindowResult = EncounterSpecialWindowResult & {
  sourceCardId?: CardInstanceId;
  sourceDefinitionId?: number;
  dieRoll?: number;
};

export function encounterSpecialWindowHost(
  state: GameState,
  callbacks: EncounterSpecialWindowHost["callbacks"] = {},
): EncounterSpecialWindowHost {
  return { state, callbacks };
}

export function resolveEncounterSpecialWindowSubroutine(
  host: EncounterSpecialWindowHost,
  options: {
    definition: CardDefinition;
    subroutine: SubroutineDefinition;
    subroutineIndex: number;
    legalAction?: LegalAction | undefined;
  },
): EncounterSpecialWindowResult {
  const { subroutine, subroutineIndex, legalAction } = options;
  if (
    subroutine.type ===
    "secret_spend_compare_end_run_unless_corp_spent_at_least_runner"
  ) {
    const run = mustRun(host.state);
    startSecretSpendCompareCorpChoice(
      host,
      mustEncounteredIce(run),
      subroutineIndex,
      legalAction,
    );
    if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
      run.resolvedSubroutineIndexes.push(subroutineIndex);
    return { handled: true, suspended: true, stateChanged: true };
  }
  if (subroutine.type === "corp_burn_hosted_ice_trash_program") {
    const suspended = startCorpHostedIceTrashSubroutine(host.state, subroutineIndex, subroutine, legalAction);
    return { handled: true, suspended, stateChanged: suspended };
  }
  if (subroutine.type === "first_encounter_outermost_rewind")
    return startFirstOutermostRewind(host, options.definition, subroutineIndex, legalAction);
  if (subroutine.type === "rewind_run_to_rezzed_ice_by_die") {
    const result = resolveRezzedIceRewindSubroutine(host, legalAction);
    if (
      result.suspended &&
      !mustRun(host.state).resolvedSubroutineIndexes.includes(subroutineIndex)
    )
      mustRun(host.state).resolvedSubroutineIndexes.push(subroutineIndex);
    return result;
  }
  return { handled: false };
}

export function startSecretSpendCompareCorpChoice(
  host: EncounterSpecialWindowHost,
  sourceIceId: CardInstanceId,
  subroutineIndex: number,
  legalAction?: LegalAction,
): SecretSpendCompareResult {
  const state = host.state;
  if (state.pendingChoice || state.secretSpendComparison)
    throw new Error("Es ist bereits eine Secret-Spend-Choice offen.");
  const run = mustRun(state);
  const source: ChoiceSource = bindChoiceSource(
    "card_implementation.secret_spend_compare",
    { runId: run.runId, sourceIceId, subroutineIndex },
  );
  state.secretSpendComparison = {
    source: "secret_spend_compare",
    runId: run.runId,
    sourceIceId,
    subroutineIndex,
  };
  state.pendingChoice = secretSpendChoice(
    state,
    "corp",
    source,
    "Secret Spend Compare: Korp geheim 0, 1 oder 2 Credits ausgeben.",
    state.corp.credits,
  );
  state.activeSide = "corp";
  legalActionPayload(legalAction, {
    secretSpendStarted: true,
    sourceDefinitionId: definitionFor(state, sourceIceId).id,
    secretSpendAmounts: "0,1,2",
  });
  return { handled: true, stateChanged: true };
}

export function resolveSecretSpendCompareChoice(
  host: EncounterSpecialWindowHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): SecretSpendCompareResult {
  const state = host.state;
  if (state.pendingChoice?.source === FIRST_OUTERMOST_REWIND_SOURCE)
    return resolveFirstOutermostRewind(host, legalAction, playerAction);
  if (state.pendingChoice?.source === "card_implementation.vacuum_link_rewind")
    return resolveRezzedIceRewindChoice(host, legalAction, playerAction);
  const choice = state.pendingChoice;
  const comparison = state.secretSpendComparison;
  if (
    !choice ||
    !comparison ||
    !isChoiceSourceOf(choice.source, "card_implementation.secret_spend_compare")
  )
    throw new Error("Secret-Spend-Compare-Choice ist nicht offen.");
  const selected = selectedBidAmount(choice, playerAction);
  if (selected < 0 || selected > 2)
    throw new Error("Secret Spend Compare erlaubt nur 0, 1 oder 2 Credits.");
  if (choice.side === "corp") {
    if (state.corp.credits < selected)
      throw new Error("Die Korp kann diesen Secret Spend nicht bezahlen.");
    state.secretSpendComparison = {
      ...comparison,
      corpSpend: selected,
    };
    state.pendingChoice = secretSpendChoice(
      state,
      "runner",
      choice.source,
      "Secret Spend Compare: Runner geheim 0, 1 oder 2 Credits ausgeben.",
      state.runner.credits,
    );
    state.activeSide = "runner";
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      secretSpendStep: "corp_selected",
      sourceDefinitionId: definitionFor(state, comparison.sourceIceId).id,
      hiddenInfoBarrier: true,
    };
    return {
      handled: true,
      secretBidCorpAmount: selected,
      stateChanged: true,
    };
  }
  const corpSpend = comparison.corpSpend;
  if (corpSpend === undefined) throw new Error("Der Korp-Secret-Spend fehlt.");
  if (state.corp.credits < corpSpend || state.runner.credits < selected)
    throw new Error("Secret Spend ist nicht mehr bezahlbar.");
  spendCredits(host, "corp", corpSpend);
  spendCredits(host, "runner", selected);
  const endRun = corpSpend < selected;
  delete state.pendingChoice;
  delete state.secretSpendComparison;
  if (state.run) {
    state.timingPoint = "run.encounter_ice";
    state.activeSide = "runner";
    if (endRun) host.callbacks?.finishRun?.(false, legalAction);
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    choiceVisibility: "public",
    secretSpendRevealed: true,
    secretSpendCorp: corpSpend,
    secretSpendRunner: selected,
    secretSpendEndRun: endRun,
    corpCreditsAfter: state.corp.credits,
    runnerCreditsAfter: state.runner.credits,
    sourceDefinitionId: definitionFor(state, comparison.sourceIceId).id,
  };
  return {
    handled: true,
    secretBidCorpAmount: corpSpend,
    secretBidRunnerAmount: selected,
    revealed: true,
    runShouldEnd: endRun,
    stateChanged: true,
  };
}

export const FIRST_OUTERMOST_REWIND_SOURCE = "subroutine.first_outermost_rewind";

function startFirstOutermostRewind(
  host: EncounterSpecialWindowHost,
  definition: CardDefinition,
  index: number,
  action: LegalAction | undefined,
): EncounterSpecialWindowResult {
  const state = host.state, run = mustRun(state), iceId = run.encounteredIceId;
  if (!iceId || definitionFor(state, iceId).id !== definition.id || state.pendingChoice)
    throw Error("first_outermost_rewind_encounter_invalid");
  if (run.firstOutermostRewindCurrentSourceId !== iceId)
    return { handled: true, stateChanged: false };
  const server = mustServer(state, run.attackedServerId);
  const targetIceIndex = outermostIceIndex(server), targetIceId = server.ice[targetIceIndex];
  if (!targetIceId || !server.ice.includes(iceId))
    throw Error("first_outermost_rewind_destination_unavailable");
  run.firstOutermostRewindChoice = {
    sourceIceId: iceId,
    sourceDefinitionId: definition.id,
    subroutineIndex: index,
    targetIceId,
    targetIceIndex,
  };
  if (!run.resolvedSubroutineIndexes.includes(index)) run.resolvedSubroutineIndexes.push(index);
  state.pendingChoice = {
    choiceId: `${FIRST_OUTERMOST_REWIND_SOURCE}:${run.runId}:${state.stateVersion + 1}`,
    source: FIRST_OUTERMOST_REWIND_SOURCE,
    side: "runner",
    sourceCardInstanceId: iceId,
    sourceCardDefinitionId: definition.id,
    presentationKey: "first_outermost_rewind",
    prompt: "Run abbrechen oder vor dem äußersten ICE fortsetzen?",
    kind: "select_option",
    options: [
      { id: "restart_outermost", value: "restart_outermost", label: "Vor dem äußersten ICE fortsetzen" },
      { id: "jack_out", value: "jack_out", label: "Run abbrechen" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  state.activeSide = "runner";
  legalActionPayload(action, {
    firstOutermostRewindDecision: "offered",
    sourceDefinitionId: definition.id,
  });
  return { handled: true, suspended: true, stateChanged: true };
}

function resolveFirstOutermostRewind(
  host: EncounterSpecialWindowHost,
  action: LegalAction,
  player: PlayerAction,
): RezzedIceRewindResult {
  const state = host.state, run = mustRun(state), choice = state.pendingChoice;
  const rewind = run.firstOutermostRewindChoice;
  const options = selectedChoiceIds(player.selectedChoices), selected = options[0];
  const iceId = run.encounteredIceId;
  if (!choice || choice.source !== FIRST_OUTERMOST_REWIND_SOURCE ||
      choice.kind !== "select_option" || choice.side !== "runner" ||
      choice.choiceId !== action.payload?.choiceId || choice.stateVersion !== state.stateVersion ||
      action.side !== "runner" || player.side !== "runner" ||
      !iceId || !rewind || run.phase !== "encounter_ice" ||
      iceId !== rewind.sourceIceId || iceId !== choice.sourceCardInstanceId ||
      iceId !== run.firstOutermostRewindCurrentSourceId ||
      rewind.sourceDefinitionId !== choice.sourceCardDefinitionId ||
      rewind.sourceDefinitionId !== definitionFor(state, iceId).id ||
      !run.resolvedSubroutineIndexes.includes(rewind.subroutineIndex) ||
      effectiveIceRunSubroutines(state, iceId, definitionFor(state, iceId))[rewind.subroutineIndex]?.type !== "first_encounter_outermost_rewind" ||
      options.length !== 1 || (selected !== "jack_out" && selected !== "restart_outermost"))
    throw Error("first_outermost_rewind_choice_unbound");
  const server = mustServer(state, run.attackedServerId);
  if (selected === "restart_outermost" &&
      (rewind.targetIceIndex !== outermostIceIndex(server) ||
        server.ice[rewind.targetIceIndex] !== rewind.targetIceId))
    throw Error("first_outermost_rewind_destination_changed");
  legalActionPayload(action, {
    firstOutermostRewindDecision: selected,
    sourceDefinitionId: rewind.sourceDefinitionId,
  });
  delete state.pendingChoice;
  delete run.firstOutermostRewindChoice;
  delete run.firstOutermostRewindCurrentSourceId;
  if (selected === "jack_out") {
    if (!host.callbacks?.finishRun) throw Error("first_outermost_rewind_finish_owner_missing");
    host.callbacks.finishRun(false, action);
    return { handled: true, runnerJacksOut: true, runShouldEnd: true, stateChanged: true };
  }
  cleanupEncounterDurationMarkers({ state }, action);
  delete run.encounterPassageContext;
  delete run.executedSubroutineCountThisEncounter;
  moveRunBeforeRewindTarget(host, server, rewind.targetIceId, rewind.targetIceIndex);
  return { handled: true, stateChanged: true, repositionIceId: rewind.targetIceId, repositionIndex: rewind.targetIceIndex };
}

function moveRunBeforeRewindTarget(
  host: EncounterSpecialWindowHost,
  server: CorpServer,
  targetIceId: CardInstanceId,
  targetIceIndex: number,
) {
  const state = host.state, run = mustRun(state);
  const {
    encounteredIceId: _encounteredIceId,
    accessedCardId: _accessedCardId,
    vacuumLinkRewindChoice: _vacuumLinkRewindChoice,
    ...runWithoutEncounter
  } = run;
  void _encounteredIceId;
  void _accessedCardId;
  void _vacuumLinkRewindChoice;
  state.run = {
    ...runWithoutEncounter,
    phase: "movement",
    position: { kind: "ice", serverId: server.id, iceIndex: targetIceIndex },
    approachedIceId: targetIceId,
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
  };
  state.timingPoint = "run.jack_out_window";
  state.activeSide = "runner";
  host.callbacks?.resetBreakerStrength?.();
}

export function resolveRezzedIceRewindSubroutine(
  host: EncounterSpecialWindowHost,
  legalAction?: LegalAction,
): RezzedIceRewindResult {
  const state = host.state;
  const run = mustRun(state);
  if (!run.encounteredIceId)
    throw new Error("Rezzed-ICE-Rewind benötigt einen aktiven ICE-Encounter.");
  if (run.position.kind !== "ice")
    throw new Error("Rezzed-ICE-Rewind erwartet eine ICE-Position.");
  const temporary = isCurrentTemporaryIceEncounter(state, run.encounteredIceId);
  if (
    temporary &&
    run.delayedSuccessfulRun?.originalServerId !== run.position.serverId
  )
    throw new Error(
      "Rezzed-ICE-Rewind: ungültige temporäre Encounter-Bindung.",
    );
  // A temporary ICE follows all real layers of the attacked fort but has no
  // installed index of its own. A success/access override is not a new path.
  const server = mustServer(
    state,
    temporary ? run.attackedServerId : run.position.serverId,
  );
  const currentIndex = temporary
    ? -1
    : server.ice[run.position.iceIndex] === run.encounteredIceId
      ? run.position.iceIndex
      : server.ice.findIndex((cardId) => cardId === run.encounteredIceId);
  if (currentIndex < 0 && !temporary)
    throw new Error("Rezzed-ICE-Rewind konnte das Encounter-ICE nicht finden.");

  const binding: RezzedIceRewindBinding = {
    runId: run.runId,
    serverId: server.id,
    sourceDefinitionId: definitionFor(state, run.encounteredIceId).id,
    sourcePosition: temporary ? { kind: "temporary" } : { kind: "installed", iceIndex: currentIndex },
  };
  const randomPurpose: RandomPurpose = [17, run.runId, run.encounteredIceId!];
  const die = rollDie(host, randomPurpose);
  legalActionPayload(legalAction, { rezzedIceRewindDieRoll: die });
  if (die >= 4) {
    if (legalAction && (die === 4 || die === 5 || die === 6))
      legalAction.rezzedIceRewind = { ...binding, stage: "miss", die };
    legalActionPayload(legalAction, { rezzedIceRewindApplied: false });
    return {
      handled: true,
      dieRoll: die,
      stateChanged: false,
    };
  }

  let targetIndex = outermostIceIndex(server);
  let remainingRezzedBack = die;
  for (let index = currentIndex + 1; index < server.ice.length; index += 1) {
    const cardId = server.ice[index];
    if (!cardId || !mustInstance(state.cardInstances, cardId).rezzed) continue;
    remainingRezzedBack -= 1;
    if (remainingRezzedBack === 0) {
      targetIndex = index;
      break;
    }
  }
  if (remainingRezzedBack > 0) targetIndex = outermostIceIndex(server);
  const targetIceId = server.ice[targetIndex];
  if (!targetIceId && !(temporary && server.ice.length === 0))
    throw new Error("Rezzed-ICE-Rewind-Ziel-ICE fehlt.");
  const target = targetIceId
    ? { targetIceId, targetIceIndex: targetIndex }
    : {};

  run.vacuumLinkRewindChoice = {
    sourceIceId: run.encounteredIceId,
    sourceDefinitionId: definitionFor(state, run.encounteredIceId).id,
    rezzedIceBack: die,
    ...target,
  };
  state.pendingChoice = {
    choiceId: `card_implementation.vacuum_link_rewind:${run.runId}:${state.stateVersion + 1}`,
    side: "runner",
    source: "card_implementation.vacuum_link_rewind",
    sourceCardInstanceId: run.encounteredIceId,
    sourceCardDefinitionId: definitionFor(state, run.encounteredIceId).id,
    prompt: "Vacuum Link: Run abbrechen oder am ermittelten ICE fortsetzen?",
    presentationKey: "vacuum_link",
    kind: "select_option",
    options: [
      {
        id: "resume_from_rezzed_ice_back",
        label: targetIceId
          ? "Run vom bestimmten ICE fortsetzen"
          : "Run fortsetzen",
        value: "resume_from_rezzed_ice_back",
      },
      { id: "jack_out", label: "Run abbrechen", value: "jack_out" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  const publicReceipt = rezzedIceRewindChoiceReceipt(state, run);
  if (legalAction)
    legalAction.rezzedIceRewind = { ...publicReceipt, stage: "choice_opened" };
  state.activeSide = "runner";
  legalActionPayload(legalAction, {
    rezzedIceRewindChoiceOpened: true,
    rezzedIceRewindRezzedIceBack: die,
    ...(targetIceId
      ? {
          rezzedIceRewindTargetIceId: targetIceId,
          rezzedIceRewindTargetIceIndex: targetIndex,
        }
      : {}),
  });
  return {
    handled: true,
    suspended: true,
    dieRoll: die,
    ...(targetIceId
      ? { repositionIceId: targetIceId, repositionIndex: targetIndex }
      : {}),
    stateChanged: true,
  };
}

/** The suspended native mechanic already owns the complete binding. Read
 * that same binding before resolution; do not add presentation data to the
 * mechanically hashed RunState or reconstruct it from a later state. */
function rezzedIceRewindChoiceReceipt(
  state: GameState,
  run: ActiveRun,
): RezzedIceRewindChoiceReceipt {
  const pending = run.vacuumLinkRewindChoice;
  const choice = state.pendingChoice;
  if (!pending || !choice || run.position.kind !== "ice" ||
      choice.side !== "runner" ||
      choice.source !== "card_implementation.vacuum_link_rewind" ||
      choice.choiceId !== `card_implementation.vacuum_link_rewind:${run.runId}:${choice.stateVersion}` ||
      choice.sourceCardInstanceId !== pending.sourceIceId ||
      choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
      run.encounteredIceId !== pending.sourceIceId ||
      state.cardInstances[pending.sourceIceId]?.definitionId !== pending.sourceDefinitionId)
    throw Error("run_rewind_binding_invalid");
  const die = pending.rezzedIceBack;
  if (die !== 1 && die !== 2 && die !== 3) throw Error("run_rewind_binding_invalid");
  const temporary = isCurrentTemporaryIceEncounter(state, pending.sourceIceId);
  const serverId = run.position.serverId;
  const server = state.corp.servers.find(s => s.id === serverId);
  if (!server || (temporary && server.id !== run.attackedServerId)) throw Error("run_rewind_binding_invalid");
  const sourceIndex = server.ice.indexOf(pending.sourceIceId);
  if (!temporary && sourceIndex < 0) throw Error("run_rewind_binding_invalid");
  const binding: RezzedIceRewindBinding = {
    runId: run.runId,
    serverId: server.id,
    sourceDefinitionId: pending.sourceDefinitionId,
    sourcePosition: temporary ? {kind:"temporary"} : {kind:"installed", iceIndex:sourceIndex},
  };
  if (pending.targetIceId === undefined && pending.targetIceIndex === undefined &&
      temporary && server.ice.length === 0)
    return {...binding, die, choiceId:choice.choiceId, choiceStateVersion:choice.stateVersion,
      target:{kind:"no_installed_ice"}};
  if (pending.targetIceId === undefined || pending.targetIceIndex === undefined ||
      server.ice[pending.targetIceIndex] !== pending.targetIceId)
    throw Error("run_rewind_binding_invalid");
  const target = state.cardInstances[pending.targetIceId];
  if (!target) throw Error("run_rewind_binding_invalid");
  return {...binding, die, choiceId:choice.choiceId, choiceStateVersion:choice.stateVersion,
    target:{kind:"installed", iceIndex:pending.targetIceIndex,
      ...(target.faceup || target.rezzed ? {definitionId:target.definitionId} : {})}};
}

export function resolveRezzedIceRewindChoice(
  host: EncounterSpecialWindowHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): RezzedIceRewindResult {
  const state = host.state;
  const choice = state.pendingChoice;
  const run = mustRun(state);
  const pending = run.vacuumLinkRewindChoice;
  if (
    !choice ||
    choice.source !== "card_implementation.vacuum_link_rewind" ||
    !pending
  )
    throw new Error("Vacuum-Link-Rewind-Choice ist nicht offen.");
  const selectedOptionId = selectedChoiceIds(playerAction.selectedChoices)[0];
  if (
    selectedOptionId !== "resume_from_rezzed_ice_back" &&
    selectedOptionId !== "jack_out"
  )
    throw new Error("Vacuum-Link-Rewind-Auswahl ist ungueltig.");
  const boundReceipt = rezzedIceRewindChoiceReceipt(state, run);
  delete state.pendingChoice;

  if (selectedOptionId === "jack_out") {
    legalAction.rezzedIceRewind = { ...boundReceipt, stage: "resolved", outcome: "jack_out" };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      rezzedIceRewindChoice: "jack_out",
      rezzedIceRewindApplied: false,
      sourceDefinitionId: pending.sourceDefinitionId,
    };
    host.callbacks?.finishRun?.(false, legalAction);
    return {
      handled: true,
      runnerJacksOut: true,
      runShouldEnd: true,
      stateChanged: true,
    };
  }

  const server = mustServer(state, run.attackedServerId);
  const temporary = isCurrentTemporaryIceEncounter(state, pending.sourceIceId);
  if (
    pending.targetIceId === undefined &&
    pending.targetIceIndex === undefined
  ) {
    // No installed layer exists. Retain the explicit optional jack-out, or
    // finish the already resolved temporary encounter without inventing ICE.
    if (!temporary || server.ice.length !== 0)
      throw new Error("Vacuum-Link-Rewind-Ziel ist nicht mehr gueltig.");
    legalAction.rezzedIceRewind = { ...boundReceipt, stage: "resolved", outcome: "continued_without_installed_ice" };
    delete run.vacuumLinkRewindChoice;
    legalActionPayload(legalAction, {
      rezzedIceRewindChoice: "resume_from_rezzed_ice_back",
      rezzedIceRewindApplied: false,
      sourceDefinitionId: pending.sourceDefinitionId,
    });
    return { handled: true, stateChanged: true };
  }
  if (
    pending.targetIceId === undefined ||
    pending.targetIceIndex === undefined ||
    server.ice[pending.targetIceIndex] !== pending.targetIceId
  )
    throw new Error("Vacuum-Link-Rewind-Ziel ist nicht mehr gueltig.");
  legalAction.rezzedIceRewind = { ...boundReceipt, stage: "resolved", outcome: "repositioned" };
  if (temporary) {
    if (!host.callbacks?.abandonDelayedSuccessfulRun)
      throw Error("temporary_ice_rewind_cleanup_owner_missing");
    cleanupEncounterDurationMarkers({ state }, legalAction);
    delete run.encounterPassageContext;
    delete run.executedSubroutineCountThisEncounter;
    host.callbacks.abandonDelayedSuccessfulRun(legalAction);
  }
  moveRunBeforeRewindTarget(
    host,
    server,
    pending.targetIceId,
    pending.targetIceIndex,
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    rezzedIceRewindChoice: "resume_from_rezzed_ice_back",
    rezzedIceRewindApplied: true,
    rezzedIceRewindRezzedIceBack: pending.rezzedIceBack,
    rezzedIceRewindTargetIceId: pending.targetIceId,
    rezzedIceRewindTargetIceIndex: pending.targetIceIndex,
    sourceDefinitionId: pending.sourceDefinitionId,
  };
  return {
    handled: true,
    repositionIceId: pending.targetIceId,
    repositionIndex: pending.targetIceIndex,
    stateChanged: true,
  };
}

export function applyPassedIceRunEndTrigger(
  host: EncounterSpecialWindowHost,
  passedIceId: CardInstanceId,
  legalAction?: LegalAction,
): PostPassIceWindowResult {
  const state = host.state;
  const run = mustRun(state);
  if (run.position.kind !== "ice") return { handled: false };
  const server = mustServer(state, run.position.serverId);
  const rioIds = server.root
    .filter((cardId) => {
      const instance = state.cardInstances[cardId];
      return (
        instance?.rezzed === true && isRioPassRezzedIceSource(state, cardId)
      );
    })
    .sort();
  if (rioIds.length === 0) return { handled: false };

  for (const rioId of rioIds) {
    const rioDefinitionId = definitionFor(state, rioId).id;
    const randomPurpose: RandomPurpose = [
      18,
      rioDefinitionId,
      run.runId,
      passedIceId,
      rioId,
    ];
    const dieRoll = rollDie(host, randomPurpose);
    const runEnded = dieRoll === 1;
    legalActionPayload(legalAction, {
      v1921UpgradeAbility: "rio_de_janeiro_passed_ice",
      sourceCardId: rioId,
      sourceDefinitionId: rioDefinitionId,
      passedIceId,
      passedIceDefinitionId: definitionFor(state, passedIceId).id,
      ...(server.label ? { serverLabel: server.label } : {}),
      v1921DieRoll: dieRoll,
      randomPurpose: randomPurpose[0],
      randomCounterAfter: state.randomCounter,
      rioRunEnded: runEnded,
    });
    if (runEnded) {
      host.callbacks?.finishRun?.(false, legalAction);
      return {
        handled: true,
        sourceCardId: rioId,
        sourceDefinitionId: rioDefinitionId,
        dieRoll,
        runShouldEnd: true,
        stateChanged: true,
      };
    }
  }
  return { handled: true, stateChanged: true };
}

export function fullyBrokenPassedIceTrashPostPassActions(
  host: EncounterSpecialWindowHost,
): LegalAction[] {
  const state = host.state;
  const run = state.run;
  const targetIceId = run?.fullyBrokenPassedIceTrashPendingId;
  if (
    !runnerMayTrashCorpCards(state) ||
    !run ||
    !targetIceId ||
    !state.cardInstances[targetIceId] ||
    runnerTrashBlockedInFort(state, targetIceId)
  )
    return [];
  if (!rezzedInstalledIceIds(state).includes(targetIceId)) return [];
  if (!run.fullyBrokenIceIds?.includes(targetIceId)) return [];
  const rezCost = printedIceRezCost(state, targetIceId);
  if (state.runner.credits < rezCost) return [];
  const targetDefinition = definitionFor(state, targetIceId);
  return state.runner.rig.programs
    .filter((cardId) =>
      fullyBrokenPassedIceTrashImplementationForCard(state, cardId),
    )
    .sort()
    .map((sourceCardId) => {
      const sourceDefinition = definitionFor(state, sourceCardId);
      const implementation = fullyBrokenPassedIceTrashImplementationForCard(
        state,
        sourceCardId,
      );
      if (!implementation)
        throw new Error(
          "Die Post-Pass-Trash-Fähigkeit ist nicht mehr verfügbar.",
        );
      const sourceAbilityId = canonicalCapabilityId(
        sourceDefinition.id,
        implementation.capabilityKey,
      );
      return buildLegalAction(
        state,
        "runner",
        "trigger_ability",
        `${definitionFor(state, sourceCardId).title}: ICE trashen`,
        sourceCardId,
        rezCost > 0 ? [{ credits: rezCost }] : [],
        {
          cardId: sourceCardId,
          targetIceId,
          targetIceDefinitionId: targetDefinition.id,
          sourceDefinitionId: sourceDefinition.id,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: implementation.capabilityKey,
          cardImplementationAbilityId: sourceAbilityId,
          abilityId: "trash_fully_broken_passed_ice",
          runnerUtilityAbility: "trash_fully_broken_passed_ice",
          abilityKind: "trash_fully_broken_passed_ice",
          cardImplementationTrashSourceCost: true,
          targetRezCost: true,
          rezCostPaid: rezCost,
        },
        {
          abilityRef: { sourceCardInstanceId: sourceCardId, sourceAbilityId },
          effectRef: `effect.${sourceAbilityId}`,
        },
      );
    });
}

export function fullyBrokenPassedIcePostPassActions(
  host: EncounterSpecialWindowHost,
): LegalAction[] {
  const state = host.state;
  const run = state.run;
  const targetIceId = run?.fullyBrokenPassedIcePendingId;
  if (
    !run ||
    run.phase !== "movement" ||
    !targetIceId ||
    !state.cardInstances[targetIceId]
  )
    return [];
  if (!rezzedInstalledIceIds(state).includes(targetIceId)) return [];
  if (!run.fullyBrokenIceIds?.includes(targetIceId)) return [];
  const targetDefinition = definitionFor(state, targetIceId);
  const sourceIds = [
    ...state.runner.rig.programs,
    ...(run.successfulRunSourceCardId ? [run.successfulRunSourceCardId] : []),
  ];
  const derezAndEndRunActions = [...new Set(sourceIds)]
    .filter((cardId) =>
      fullyBrokenPassedIceDerezImplementationForCard(state, cardId),
    )
    .filter((cardId) => {
      const implementation = fullyBrokenPassedIceDerezImplementationForCard(
        state,
        cardId,
      );
      const amount = Math.max(0, Math.floor(implementation?.cost.amount ?? 0));
      return state.runner.credits >= amount;
    })
    .sort()
    .map((sourceCardId) => {
      const sourceDefinition = definitionFor(state, sourceCardId);
      const implementation = fullyBrokenPassedIceDerezImplementationForCard(
        state,
        sourceCardId,
      );
      if (!implementation)
        throw new Error("Die Post-Pass-Fähigkeit ist nicht mehr verfügbar.");
      const amount = Math.max(0, Math.floor(implementation?.cost.amount ?? 0));
      const sourceAbilityId = canonicalCapabilityId(
        sourceDefinition.id,
        implementation.capabilityKey,
      );
      return buildLegalAction(
        state,
        "runner",
        "trigger_ability",
        `${sourceDefinition.title}: ICE derezzen und Run beenden`,
        sourceCardId,
        amount > 0 ? [{ credits: amount }] : [],
        {
          cardId: sourceCardId,
          sourceDefinitionId: sourceDefinition.id,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: implementation.capabilityKey,
          cardImplementationAbilityId: sourceAbilityId,
          abilityId: "derez_fully_broken_passed_ice_and_end_run",
          targetIceId,
          targetIceDefinitionId: targetDefinition.id,
          runnerUtilityAbility: "derez_fully_broken_passed_ice_and_end_run",
          paymentAmount: amount,
        },
        {
          abilityRef: {
            sourceCardInstanceId: sourceCardId,
            sourceAbilityId,
          },
          effectRef: `effect.${sourceAbilityId}`,
        },
      );
    });
  const derezOnlyActions = state.runner.rig.programs
    .filter((cardId) => {
      const implementation = fullyBrokenPassedIceDerezOnlyImplementationForCard(
        state,
        cardId,
      );
      if (!implementation || state.cardInstances[cardId]?.maintenance)
        return false;
      return (
        implementation.cost.kind === "trash_source" ||
        (state.runner.credits >= implementation.cost.amount &&
          canPayMaintenanceEntryCost(state, cardId))
      );
    })
    .sort()
    .map((sourceCardId) => {
      const sourceDefinition = definitionFor(state, sourceCardId);
      const implementation = fullyBrokenPassedIceDerezOnlyImplementationForCard(
        state,
        sourceCardId,
      );
      if (!implementation)
        throw new Error("Die Post-Pass-Fähigkeit ist nicht mehr verfügbar.");
      const sourceAbilityId = canonicalCapabilityId(
        sourceDefinition.id,
        implementation.capabilityKey,
      );
      return buildLegalAction(
        state,
        "runner",
        "trigger_ability",
        `${sourceDefinition.title}: ICE derezzen`,
        sourceCardId,
        implementation.cost.kind === "trash_source"
          ? []
          : [
              { credits: implementation.cost.amount },
              { maintenanceSourceCardId: sourceCardId },
            ],
        {
          cardId: sourceCardId,
          sourceDefinitionId: sourceDefinition.id,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: implementation.capabilityKey,
          cardImplementationAbilityId: sourceAbilityId,
          targetIceId,
          targetIceDefinitionId: targetDefinition.id,
          runnerUtilityAbility: "derez_fully_broken_passed_ice",
          abilityKind: "derez_fully_broken_passed_ice",
          ...(implementation.cost.kind === "trash_source"
            ? { cardImplementationTrashSourceCost: true }
            : { paymentAmount: implementation.cost.amount }),
        },
        {
          abilityRef: {
            sourceCardInstanceId: sourceCardId,
            sourceAbilityId,
          },
          effectRef: `effect.${sourceAbilityId}`,
        },
      );
    });
  return [...derezAndEndRunActions, ...derezOnlyActions];
}

export function resolveFullyBrokenPassedIceDerezAndEndRun(
  host: EncounterSpecialWindowHost,
  legalAction: LegalAction,
): FullyBrokenPassedIceWindowResult {
  const state = host.state;
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf diese Post-Pass-Faehigkeit nutzen.");
  const run = mustRun(state);
  if (run.phase !== "movement")
    throw new Error(
      "Die Post-Pass-Faehigkeit ist nur nach dem Passieren von ICE legal.",
    );
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const targetIceId = String(
    legalAction.payload?.targetIceId ?? "",
  ) as CardInstanceId;
  const sourceIsInstalledProgram =
    state.runner.rig.programs.includes(sourceCardId);
  const sourceIsRunEvent = run.successfulRunSourceCardId === sourceCardId;
  if (!sourceIsInstalledProgram && !sourceIsRunEvent)
    throw new Error("Die Post-Pass-Quelle ist nicht legal.");
  const implementation = fullyBrokenPassedIceDerezImplementationForCard(
    state,
    sourceCardId,
  );
  if (!implementation)
    throw new Error("Die Post-Pass-Faehigkeit passt nicht zur Karte.");
  if (
    !targetIceId ||
    run.fullyBrokenPassedIcePendingId !== targetIceId ||
    !run.fullyBrokenIceIds?.includes(targetIceId) ||
    !rezzedInstalledIceIds(state).includes(targetIceId)
  )
    throw new Error("Das Post-Pass-ICE-Ziel ist nicht legal.");
  const amount = Math.max(0, Math.floor(implementation.cost.amount));
  const paid = Number(legalAction.payload?.paymentAmount ?? amount);
  if (!Number.isInteger(paid) || paid !== amount)
    throw new Error("Die Post-Pass-Kosten passen nicht mehr.");
  spendCredits(host, "runner", amount);
  const targetDefinitionId = definitionFor(state, targetIceId).id;
  if (!host.callbacks?.derezCorpInstalledCard)
    throw new Error("Corp-Derez-Callback fehlt.");
  host.callbacks.derezCorpInstalledCard(targetIceId);
  const {
    fullyBrokenPassedIcePendingId: _fullyBrokenPassedIcePendingId,
    ...runWithoutPending
  } = run;
  void _fullyBrokenPassedIcePendingId;
  if (state.run) state.run = runWithoutPending;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runnerUtilityAbility: "derez_fully_broken_passed_ice_and_end_run",
    sourceDefinitionId: definitionFor(state, sourceCardId).id,
    targetIceDefinitionId: targetDefinitionId,
    targetCardDefinitionId: targetDefinitionId,
    paymentAmount: amount,
    paidCredits: amount,
    derezzedCount: 1,
    endedRun: true,
    runnerCreditsAfter: state.runner.credits,
  };
  host.callbacks?.finishRun?.(false, legalAction);
  return {
    handled: true,
    sourceCardId,
    iceId: targetIceId,
    paymentAmount: amount,
    paid: amount > 0,
    iceDerezzed: true,
    runShouldEnd: true,
    stateChanged: true,
  };
}

export function resolveFullyBrokenPassedIceDerez(
  host: EncounterSpecialWindowHost,
  legalAction: LegalAction,
): FullyBrokenPassedIceWindowResult {
  const state = host.state;
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf diese Post-Pass-Faehigkeit nutzen.");
  const run = mustRun(state);
  if (run.phase !== "movement")
    throw new Error(
      "Die Post-Pass-Faehigkeit ist nur nach dem Passieren von ICE legal.",
    );
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const targetIceId = String(
    legalAction.payload?.targetIceId ?? "",
  ) as CardInstanceId;
  if (!state.runner.rig.programs.includes(sourceCardId))
    throw new Error("Die Post-Pass-Quelle ist nicht installiert.");
  const implementation = fullyBrokenPassedIceDerezOnlyImplementationForCard(
    state,
    sourceCardId,
  );
  if (!implementation || state.cardInstances[sourceCardId]?.maintenance)
    throw new Error(
      "Die Post-Pass-Fähigkeit passt nicht zur betriebsbereiten Karte.",
    );
  if (
    !targetIceId ||
    run.fullyBrokenPassedIcePendingId !== targetIceId ||
    !run.fullyBrokenIceIds?.includes(targetIceId) ||
    !rezzedInstalledIceIds(state).includes(targetIceId)
  )
    throw new Error("Das Post-Pass-ICE-Ziel ist nicht legal.");
  const targetDefinitionId = definitionFor(state, targetIceId).id;
  const cost = implementation.cost;
  const amount = cost.kind === "credit" ? cost.amount : 0;
  if (cost.kind === "credit" && legalAction.payload?.paymentAmount !== amount)
    throw new Error("post_pass_maintenance_cost_invalid");
  applyContinuingPostPassDerezTransition(
    host,
    sourceCardId,
    targetIceId,
    legalAction,
  );
  // Keep the historical pass receipt for other eligible sources. Derez
  // abilities independently require a still-rezzed target.
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runnerUtilityAbility: "derez_fully_broken_passed_ice",
    abilityKind: "derez_fully_broken_passed_ice",
    sourceDefinitionId: definitionFor(state, sourceCardId).id,
    targetIceDefinitionId: targetDefinitionId,
    targetCardDefinitionId: targetDefinitionId,
    derezzedCount: 1,
    ...(cost.kind === "trash_source"
      ? { sourceTrashed: true, cardImplementationTrashSourceCost: true }
      : {
          paidCredits: amount,
          paymentAmount: amount,
          enteredMaintenance: true,
          runnerCreditsAfter: state.runner.credits,
        }),
  };
  return {
    handled: true,
    sourceCardId,
    iceId: targetIceId,
    paymentAmount: amount,
    paid: amount > 0,
    iceDerezzed: true,
    stateChanged: true,
  };
}

/** Shared board transition for native execution and explicitly conditional
 * preparation quotes. Timing and the full-break receipt belong to the caller;
 * this function never manufactures a run, an offer or a receipt. */
export function applyContinuingPostPassDerezTransition(
  host: EncounterSpecialWindowHost,
  sourceCardId: CardInstanceId,
  targetIceId: CardInstanceId,
  legalAction?: LegalAction,
): void {
  const state = host.state;
  const rule = fullyBrokenPassedIceDerezOnlyImplementationForCard(
    state,
    sourceCardId,
  );
  if (
    !state.runner.rig.programs.includes(sourceCardId) ||
    !rule ||
    state.cardInstances[sourceCardId]?.maintenance ||
    !rezzedInstalledIceIds(state).includes(targetIceId)
  )
    throw Error("post_pass_derez_board_binding_invalid");
  if (!host.callbacks?.derezCorpInstalledCard)
    throw Error("post_pass_derez_callback_missing");
  const cost = rule.cost;
  if (cost.kind === "credit") {
    if (
      !Number.isSafeInteger(cost.amount) ||
      cost.amount < 0 ||
      state.runner.credits < cost.amount ||
      !canPayMaintenanceEntryCost(state, sourceCardId) ||
      (cost.amount > 0 && !host.callbacks.spendCredits)
    )
      throw Error("post_pass_maintenance_cost_invalid");
  } else if (!host.callbacks.trashRunnerInstalledCardToHeap) {
    throw Error("post_pass_trash_callback_missing");
  }
  // Validate every payment and callback before changing the board.
  if (cost.kind === "credit") {
    spendCredits(host, "runner", cost.amount);
    payMaintenanceEntryCost(state, sourceCardId);
  }
  host.callbacks.derezCorpInstalledCard(targetIceId);
  if (cost.kind === "trash_source")
    host.callbacks.trashRunnerInstalledCardToHeap!(sourceCardId, legalAction);
}

export function resolveFullyBrokenPassedIceTrash(
  host: EncounterSpecialWindowHost,
  legalAction: LegalAction,
): FullyBrokenPassedIceTrashWindowResult {
  const state = host.state;
  assertRunnerMayTrashCorpCards(state);
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf diese Post-Pass-Faehigkeit nutzen.");
  const run = mustRun(state);
  if (run.phase !== "movement")
    throw new Error(
      "Die Post-Pass-Faehigkeit ist nur nach dem Passieren von ICE legal.",
    );
  const sourceCardId = String(legalAction.payload?.cardId ?? "");
  const targetIceId = String(legalAction.payload?.targetIceId ?? "");
  if (!state.runner.rig.programs.includes(sourceCardId as CardInstanceId))
    throw new Error("Die Post-Pass-Quelle ist nicht installiert.");
  if (
    !fullyBrokenPassedIceTrashImplementationForCard(
      state,
      sourceCardId as CardInstanceId,
    )
  )
    throw new Error("Die Post-Pass-Faehigkeit passt nicht zur Karte.");
  if (
    !targetIceId ||
    runnerTrashBlockedInFort(state, targetIceId) ||
    run.fullyBrokenPassedIceTrashPendingId !== targetIceId ||
    !run.fullyBrokenIceIds?.includes(targetIceId as CardInstanceId) ||
    !rezzedInstalledIceIds(state).includes(targetIceId as CardInstanceId)
  )
    throw new Error("Das Post-Pass-ICE-Ziel ist nicht legal.");
  const rezCost = printedIceRezCost(state, targetIceId as CardInstanceId);
  if (legalAction.payload?.rezCostPaid !== rezCost)
    throw new Error(
      "Die Post-Pass-Faehigkeit muss exakt die Rez-Kosten zahlen.",
    );
  if (!host.callbacks?.trashRunnerInstalledCardToHeap)
    throw new Error("Runner-Trash-Callback fehlt.");
  if (!host.callbacks?.trashCorpInstalledCard)
    throw new Error("Corp-Trash-Callback fehlt.");
  spendCredits(host, "runner", rezCost);
  const targetDefinitionId = definitionFor(
    state,
    targetIceId as CardInstanceId,
  ).id;
  host.callbacks.trashRunnerInstalledCardToHeap(
    sourceCardId as CardInstanceId,
    legalAction,
  );
  const suspended = openInstalledIceTrashAttempt(
    state,
    legalAction,
    targetIceId as CardInstanceId,
    definitionFor(state, sourceCardId as CardInstanceId).id,
  );
  const deferred =
    !suspended &&
    queueDamageControlIceTrash(
      state,
      targetIceId as CardInstanceId,
      legalAction,
    );
  if (!suspended && !deferred)
    host.callbacks.trashCorpInstalledCard(
      targetIceId as CardInstanceId,
      legalAction,
    );
  const actuallyTrashed = state.corp.archives.includes(
    targetIceId as CardInstanceId,
  );
  const {
    fullyBrokenPassedIceTrashPendingId: _fullyBrokenPassedIceTrashPending,
    ...runWithoutFullyBrokenPassedIceTrashPending
  } = run;
  void _fullyBrokenPassedIceTrashPending;
  if (state.run) state.run = runWithoutFullyBrokenPassedIceTrashPending;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runnerUtilityAbility: "trash_fully_broken_passed_ice",
    abilityKind: "trash_fully_broken_passed_ice",
    sourceDefinitionId: definitionFor(state, sourceCardId as CardInstanceId).id,
    targetIceDefinitionId: targetDefinitionId,
    rezCostPaid: rezCost,
    trashedCount: actuallyTrashed ? 1 : 0,
    ...(actuallyTrashed ? { trashedCardDefinitionId: targetDefinitionId } : {}),
    runnerCreditsAfter: state.runner.credits,
    sourceTrashed: true,
    cardImplementationTrashSourceCost: true,
    targetRezCost: true,
  };
  return {
    handled: true,
    sourceCardId: sourceCardId as CardInstanceId,
    iceId: targetIceId as CardInstanceId,
    paymentAmount: rezCost,
    paid: rezCost > 0,
    iceTrashed: actuallyTrashed,
    stateChanged: true,
  };
}

export function isTraceLinkForceJackOutSource(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  return (
    cardImplementationForDefinitionId(definitionFor(state, cardId).id)
      ?.runnerUtilityLongtail?.kind === "trace_link_end_run_after_encounter"
  );
}

export function markTraceLinkForceJackOutAfterEncounter(
  host: EncounterSpecialWindowHost,
  cardId: CardInstanceId,
  legalAction: LegalAction,
): SubmarinePostBidMarkerResult {
  const state = host.state;
  if (!state.run || !isTraceLinkForceJackOutSource(state, cardId))
    return { handled: false };
  state.run.forceJackOutAfterEncounterSourceId = cardId;
  const sourceDefinitionId = definitionFor(state, cardId).id;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    forceRunEndAfterEncounter: true,
    sourceDefinitionId,
  };
  return {
    handled: true,
    sourceCardId: cardId,
    sourceDefinitionId,
    forcedRunEndAfterEncounter: true,
    stateChanged: true,
  };
}

function secretSpendChoice(
  state: GameState,
  side: Side,
  source: ChoiceSource,
  prompt: string,
  maxSpend: number,
): ChoiceRequest {
  const boundedMax = Math.min(2, Math.max(0, Math.floor(maxSpend)));
  return {
    choiceId: `${source}.${side}.${state.stateVersion + 1}`,
    side,
    source,
    prompt,
    kind: "bid_amount",
    options: Array.from({ length: boundedMax + 1 }, (_, amount) => ({
      id: `bid_${amount}`,
      label: `${amount} Credits`,
      publicLabel: `${amount} Credits`,
      value: amount,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

function selectedBidAmount(
  choice: ChoiceRequest | undefined,
  playerAction: PlayerAction,
): number {
  if (!choice) throw new Error("Es ist keine Bid-Choice offen.");
  const selectedOptionId = selectedChoiceIds(playerAction.selectedChoices)[0];
  const selected = choice.options.find(
    (option) => option.id === selectedOptionId,
  );
  const amount =
    typeof selected?.value === "number" ? selected.value : Number.NaN;
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Der Trace-Bid ist ungueltig.");
  return amount;
}

function selectedChoiceIds(
  selectedChoices: PlayerAction["selectedChoices"],
): string[] {
  const raw =
    selectedChoices?.selectedOptionIds ??
    selectedChoices?.optionIds ??
    selectedChoices?.options ??
    selectedChoices?.selectedOptions;
  if (!Array.isArray(raw)) return [];
  return raw.filter((value): value is string => typeof value === "string");
}

function fullyBrokenPassedIceTrashImplementationForCard(
  state: GameState,
  cardId: CardInstanceId,
):
  | {
      kind: "trash_fully_broken_passed_ice";
      capabilityKey: ReturnType<typeof capabilityKey>;
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      costs: readonly [
        { kind: "trash_source"; amount: 1 },
        { kind: "target_rez_cost"; target: "that_ice" },
      ];
      visibility: "public";
    }
  | undefined {
  const implementation = cardImplementationForDefinitionId(
    definitionFor(state, cardId).id,
  )?.runnerUtilityLongtail;
  if (implementation?.kind !== "trash_fully_broken_passed_ice")
    return undefined;
  const rawCapabilityKey = (
    implementation as typeof implementation & { capabilityKey?: unknown }
  ).capabilityKey;
  if (typeof rawCapabilityKey !== "string")
    throw new Error("Die Post-Pass-Trash-Fähigkeit hat keinen Capability-Key.");
  return { ...implementation, capabilityKey: capabilityKey(rawCapabilityKey) };
}

function fullyBrokenPassedIceDerezImplementationForCard(
  state: GameState,
  cardId: CardInstanceId,
):
  | {
      kind: "derez_fully_broken_passed_ice_and_end_run";
      capabilityKey: ReturnType<typeof capabilityKey>;
      cost: { kind: "credit"; amount: number };
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      visibility: "public";
    }
  | undefined {
  const implementation = cardImplementationForDefinitionId(
    definitionFor(state, cardId).id,
  )?.runnerUtilityLongtail;
  if (implementation?.kind !== "derez_fully_broken_passed_ice_and_end_run")
    return undefined;
  const rawCapabilityKey = (
    implementation as typeof implementation & { capabilityKey?: unknown }
  ).capabilityKey;
  if (typeof rawCapabilityKey !== "string")
    throw new Error("Die Post-Pass-Fähigkeit hat keinen Capability-Key.");
  return {
    ...implementation,
    capabilityKey: capabilityKey(rawCapabilityKey),
  };
}

export function fullyBrokenPassedIceDerezOnlyImplementationForCard(
  state: GameState,
  cardId: CardInstanceId,
):
  | {
      kind: "derez_fully_broken_passed_ice";
      capabilityKey: ReturnType<typeof capabilityKey>;
      cost:
        | { kind: "trash_source" }
        | { kind: "credit"; amount: number; enterMaintenance: true };
      timing: "after_passing_fully_broken_ice";
      target: "that_ice";
      visibility: "public";
    }
  | undefined {
  const implementation = cardImplementationForDefinitionId(
    definitionFor(state, cardId).id,
  )?.runnerUtilityLongtail;
  if (implementation?.kind !== "derez_fully_broken_passed_ice")
    return undefined;
  const rawCapabilityKey = (
    implementation as typeof implementation & { capabilityKey?: unknown }
  ).capabilityKey;
  if (typeof rawCapabilityKey !== "string")
    throw new Error("Die Post-Pass-Fähigkeit hat keinen Capability-Key.");
  return {
    ...implementation,
    capabilityKey: capabilityKey(rawCapabilityKey),
  };
}

function isRioPassRezzedIceSource(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  return (
    cardImplementationForDefinitionId(
      definitionFor(state, cardId).id,
    )?.fortRunWindows?.some(
      (window) => window.kind === "roll_die_on_pass_rezzed_ice_on_same_fort",
    ) === true
  );
}

function rezzedInstalledIceIds(state: GameState): CardInstanceId[] {
  const installed: CardInstanceId[] = [];
  for (const server of state.corp.servers) installed.push(...server.ice);
  return installed.filter((cardId) => {
    const instance = mustInstance(state.cardInstances, cardId);
    return instance.zone.zone === "serverIce" && instance.rezzed;
  });
}

function spendCredits(
  host: EncounterSpecialWindowHost,
  side: Side,
  amount: number,
): void {
  if (amount <= 0) return;
  if (!host.callbacks?.spendCredits) throw new Error("Payment-Callback fehlt.");
  host.callbacks.spendCredits(side, amount);
}

function rollDie(
  host: EncounterSpecialWindowHost,
  purpose: RandomPurpose,
): number {
  if (!host.callbacks?.rollDie) throw new Error("RNG-Callback fehlt.");
  return host.callbacks.rollDie(purpose);
}

function outermostIceIndex(server: CorpServer): number {
  return server.ice.length - 1;
}

function mustArrayValue<T>(
  values: readonly T[],
  index: number,
  message: string,
): T {
  const value = values[index];
  if (value === undefined) throw new Error(message);
  return value;
}

function mustEncounteredIce(run: ActiveRun): CardInstanceId {
  if (!run.encounteredIceId)
    throw new Error("Es gibt kein aktives Encounter-ICE.");
  return run.encounteredIceId;
}

function legalActionPayload(
  legalAction: LegalAction | undefined,
  payload: NonNullable<LegalAction["payload"]>,
): void {
  if (!legalAction) return;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...payload,
  };
}

function definitionFor(state: GameState, id: CardInstanceId): CardDefinition {
  const instance = mustInstance(state.cardInstances, id);
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}

function mustInstance(
  source: Record<CardInstanceId, CardInstance>,
  id: CardInstanceId,
): CardInstance {
  const instance = source[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  return instance;
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}

function mustServer(state: GameState, id: string): CorpServer {
  const server = state.corp.servers.find((candidate) => candidate.id === id);
  if (!server) throw new Error(`Server fehlt: ${id}`);
  return server;
}
