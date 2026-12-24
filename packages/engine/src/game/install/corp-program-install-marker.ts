import { returnActingSide } from "../../mechanics/acting-side";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { faceupRunnerControlledProgramIds } from "../../mechanics/runner-program-targets";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCredits } from "../state/economy-mutation";
import { cardCounter, addCardCounter } from "../state/turn-flags-counters";

export const CORP_PROGRAM_INSTALL_MARKER =
  "corp.program_install_software_marker";

export function activeCorpProgramInstallMarkerRule(
  state: GameState,
  source: CardInstanceId,
) {
  const instance = state.cardInstances[source];
  if (
    !instance ||
    instance.controller !== "corp" ||
    !instance.rezzed ||
    instance.maintenance ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot"
  )
    return;
  return engineCardByDefinitionId(instance.definitionId)?.engine
    .corpProgramInstallMarker;
}

export function recordCorpProgramInstallMarkerOpportunity(
  state: GameState,
  programId: CardInstanceId,
  programDefinitionId: CardDefinitionId,
) {
  const sources = state.corp.servers.flatMap((server) =>
    server.root.filter((id) => activeCorpProgramInstallMarkerRule(state, id)),
  );
  if (!sources.length) return;
  const queue = (state.pendingCorpProgramInstallMarkers ??= []);
  // A second real installation of this exact copy supersedes an earlier dangling quote.
  const earlier = queue.findIndex((entry) => entry.programId === programId);
  if (earlier >= 0) queue.splice(earlier, 1);
  queue.push({ programId, programDefinitionId, sources });
}

function stillInstalled(
  state: GameState,
  programId: CardInstanceId,
  definitionId: CardDefinitionId,
) {
  return (
    state.cardInstances[programId]?.definitionId === definitionId &&
    faceupRunnerControlledProgramIds(state).includes(programId)
  );
}

export function resumeCorpProgramInstallMarker(
  state: GameState,
  action: LegalAction,
) {
  if (
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.imminentEvent ||
    state.replacementWindow
  )
    return;
  const queue = state.pendingCorpProgramInstallMarkers;
  if (!queue) return;
  while (!state.winner && queue[0]) {
    const frame = queue[0];
    const currentSource = frame.sources[0];
    if (
      !currentSource ||
      !stillInstalled(state, frame.programId, frame.programDefinitionId)
    ) {
      queue.shift();
      continue;
    }
    const rule = activeCorpProgramInstallMarkerRule(state, currentSource);
    if (!rule || corpGeneralCreditAvailability(state) < rule.markCredits) {
      frame.sources.shift();
      continue;
    }
    const definitionId = state.cardInstances[currentSource]!.definitionId;
    const sourceTitle = CARD_DEFINITIONS_BY_ID[definitionId]!.title;
    const targetTitle =
      CARD_DEFINITIONS_BY_ID[frame.programDefinitionId]!.title;
    frame.resumeSide = state.activeSide;
    state.pendingChoice = {
      choiceId: `corp_software_marker_${state.stateVersion + 1}`,
      source: CORP_PROGRAM_INSTALL_MARKER,
      sourceCardDefinitionId: definitionId,
      sourceCardInstanceId: currentSource,
      side: "corp",
      kind: "select_option",
      presentationKey: "corp_program_install_software_marker",
      prompt: `${sourceTitle}: ${targetTitle} markieren?`,
      options: [
        {
          id: "mark",
          label: `${rule.markCredits} Credits zahlen und ${targetTitle} markieren`,
          value: frame.programId,
          metadata: {
            targetDefinitionId: frame.programDefinitionId,
            creditCost: rule.markCredits,
          },
        },
        { id: "pass", label: "Nicht markieren" },
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
      stateVersion: state.stateVersion + 1,
    };
    state.activeSide = "corp";
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `corp_program_software_offer_${currentSource}`,
        kind: "counter_change",
        reason: "corp_program_software_marker_offer",
        side: "corp",
        visibility: "public",
        sourceDefinitionId: definitionId,
        sourceTitle,
        targetCardDefinitionId: frame.programDefinitionId,
        cardDefinitionId: frame.programDefinitionId,
        cardTitle: targetTitle,
        counterType: "software",
        amount: rule.markCredits,
      },
    ];
    return;
  }
  delete state.pendingCorpProgramInstallMarkers;
}

export function resolveCorpProgramInstallMarker(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice;
  const frame = state.pendingCorpProgramInstallMarkers?.[0];
  const source = frame?.sources[0];
  const selection = player.selectedChoices;
  const selected =
    selection &&
    !Array.isArray(selection) &&
    Array.isArray(selection.selectedOptionIds)
      ? selection.selectedOptionIds
      : undefined;
  if (
    !choice ||
    choice.source !== CORP_PROGRAM_INSTALL_MARKER ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    player.side !== "corp" ||
    !frame?.resumeSide ||
    !source ||
    source !== choice.sourceCardInstanceId ||
    !selection ||
    Array.isArray(selection) ||
    selection.choiceId !== choice.choiceId ||
    !selected ||
    selected.length !== 1 ||
    !["mark", "pass"].includes(selected[0] ?? "") ||
    !stillInstalled(state, frame.programId, frame.programDefinitionId)
  )
    throw Error("corp_software_marker_selection_unbound");
  const rule = activeCorpProgramInstallMarkerRule(state, source);
  const sourceDefinitionId = state.cardInstances[source]!.definitionId;
  if (!rule || sourceDefinitionId !== choice.sourceCardDefinitionId)
    throw Error("corp_software_marker_source_changed");
  const paid = selected[0] === "mark";
  const before = cardCounter(state, frame.programId, "software");
  if (paid) {
    if (corpGeneralCreditAvailability(state) < rule.markCredits)
      throw Error("corp_software_marker_payment_unavailable");
    if (state.run)
      spendCorpRunTemporaryCreditsForCurrentRunCost(state, rule.markCredits);
    else spendCredits(state, "corp", rule.markCredits);
    addCardCounter(state, frame.programId, "software", 1);
  }
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `corp_program_software_response_${source}`,
      kind: "counter_change",
      reason: paid
        ? "corp_program_software_marker_paid"
        : "corp_program_software_marker_declined",
      side: "corp",
      visibility: "public",
      sourceDefinitionId,
      sourceTitle: CARD_DEFINITIONS_BY_ID[sourceDefinitionId]!.title,
      cardDefinitionId: frame.programDefinitionId,
      cardTitle: CARD_DEFINITIONS_BY_ID[frame.programDefinitionId]!.title,
      targetCardDefinitionId: frame.programDefinitionId,
      counterType: "software",
      paidCredits: paid ? rule.markCredits : 0,
      amount: paid ? 1 : 0,
      remainingCounters: before + Number(paid),
      ...(paid
        ? {
            addedCounterAmount: 1,
            counterMutation: publicCounterMutation({
              operation: "add",
              counterType: "software",
              scope: {
                kind: "public_card",
                side: "runner",
                cardInstanceId: frame.programId,
              },
              before,
              after: before + 1,
            }),
          }
        : {}),
    },
  ];
  delete state.pendingChoice;
  returnActingSide(state, frame.resumeSide);
  delete frame.resumeSide;
  frame.sources.shift();
}

export function quoteCorpProgramInstallMarkerTrash(
  state: GameState,
  source: CardInstanceId,
  target: CardInstanceId,
) {
  const rule = activeCorpProgramInstallMarkerRule(state, source);
  if (
    !rule ||
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_action_phase" ||
    state.runner.tags <= 0 ||
    state.corp.clicks < rule.trashCost.clicks ||
    corpGeneralCreditAvailability(state) < rule.trashCost.credits ||
    !faceupRunnerControlledProgramIds(state).includes(target) ||
    cardCounter(state, target, "software") < 1
  )
    return;
  const sourceDefinitionId = state.cardInstances[source]!.definitionId;
  return {
    sourceDefinitionId,
    targetDefinitionId: state.cardInstances[target]!.definitionId,
    cost: rule.trashCost,
    sourceAbilityId: canonicalCapabilityId(
      sourceDefinitionId,
      rule.capabilityKey,
    ),
    capabilityKey: rule.capabilityKey,
  };
}
