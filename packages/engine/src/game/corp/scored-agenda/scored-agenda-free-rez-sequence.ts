import { requireInstallRezPlayerAction } from "./scored-agenda-sequence-host";
import {
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import type {
  CardInstanceId,
  ChoiceRequest,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../../choices/choice-validation";
import { hiddenZoneChoicePayload } from "../../choices/hidden-zone-choice";
import type {
  CorpInstallRezSequenceHandlerHost,
  CorpInstallRezSequenceHandlerResult,
} from "./scored-agenda-sequence-host";
import { applySequenceResolution } from "./scored-agenda-sequence-types";

/**
 * @contract Priority Requisition owns the scored-agenda free-rez choice for a
 * single installed ICE candidate.
 * @authority The resolver revalidates score area, selected option membership
 * and current no-cost rez eligibility before mutating ICE faceup/rezzed state.
 * @visibility Candidate labels are actor-private; public payloads expose the
 * resolved target and free-rez outcome only after resolution.
 */

export function isScoredAgendaFreeRezChoiceSource(source: string): boolean {
  return isChoiceSourceOf(source, "card_implementation.scored_agenda_free_rez");
}

export function startScoredAgendaFreeRezChoice(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
): CorpInstallRezSequenceHandlerResult {
  const candidates = scoredAgendaFreeRezCandidates(host);
  if (candidates.length === 0) {
    return applySequenceResolution(host.legalAction, {
      result: { handled: true },
      payloadPatch: {
        scoredAgendaFreeRezChoiceOpened: false,
        scoredAgendaFreeRezCandidateCount: 0,
      },
    });
  }
  host.state.pendingChoice = {
    choiceId: `v162_scored_agenda_free_rez_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("card_implementation.scored_agenda_free_rez", {
      sourceCardId: agendaId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Priority Requisition: ICE kostenlos rezzen",
    presentationKey: "free_rez_ice",
    kind: "select_option",
    options: [
      ...candidates.flatMap(({ cardId, definition, variants }) =>
        variants.map((variant) => ({
          id: `rez_${cardId}_${variant.variantId}`,
          label: variant.label,
          publicLabel: "Installiertes ICE",
          value: `${cardId}|${variant.variantId}`,
          metadata: {
            cardTitle: definition.title,
            targetCardInstanceId: cardId,
            optionKind: variant.variantId,
            creditCost: variant.additionalCreditCost,
            ...(typeof variant.payload.selectedSubtypesAfterRez === "string"
              ? { targetTitle: variant.payload.selectedSubtypesAfterRez }
              : {}),
          },
        })),
      ),
      {
        id: "skip",
        label: "Überspringen",
        publicLabel: "Überspringen",
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  return applySequenceResolution(host.legalAction, {
    result: { handled: true },
    stateChanged: true,
    payloadPatch: {
      scoredAgendaFreeRezChoiceOpened: true,
      scoredAgendaFreeRezCandidateCount: candidates.length,
    },
  });
}

export function resolveScoredAgendaFreeRezChoice(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  const choice = requireChoice(
    host,
    "Es ist keine Priority-Requisition-Choice offen.",
  );
  if (host.legalAction.side !== "corp")
    throw new Error("Nur die Korp darf Priority Requisition resolven.");
  const agendaId = readChoiceBindings(
    choice.source,
    "card_implementation.scored_agenda_free_rez",
  )?.sourceCardId;
  if (
    !agendaId ||
    !host.state.corp.scoreArea.includes(agendaId as CardInstanceId) ||
    host.cards.scoredAgendaKind(agendaId as CardInstanceId) !==
      "score_rez_installed_ice_at_no_cost"
  ) {
    throw new Error(
      "Priority Requisition ist nicht mehr in der Korp-ScoreArea.",
    );
  }
  const sourceDefinitionId = host.cards.definitionFor(agendaId as CardInstanceId).id;
  const selectedOptionIds = selectedChoiceIds(
    requireInstallRezPlayerAction(host).selectedChoices,
  );
  if (selectedOptionIds.length === 1 && selectedOptionIds[0] === "skip") {
    delete host.state.pendingChoice;
    return applySequenceResolution(host.legalAction, {
      result: { handled: true, deletePendingChoice: true },
      stateChanged: true,
      payloadPatch: {
        scoredAgendaFreeRezFreeRez: false,
        scoredAgendaFreeRezDeclined: true,
        scoredAgendaFreeRezSourceDefinitionId: sourceDefinitionId,
      },
    });
  }
  if (selectedOptionIds.length !== 1)
    throw new Error("Priority Requisition braucht genau eine Auswahl.");
  const selectedOption = choice.options.find(
    (option) => option.id === selectedOptionIds[0],
  );
  if (typeof selectedOption?.value !== "string")
    throw new Error("Die Priority-Requisition-Auswahl ist ungueltig.");
  const [targetText, variantId] = selectedOption.value.split("|");
  const targetId = targetText as CardInstanceId | undefined;
  if (
    !targetId ||
    !variantId ||
    !host.cards.isScoredAgendaFreeRezCandidate(targetId) ||
    !host.callbacks
      .effectDrivenRezVariants(targetId)
      .some((variant) => variant.variantId === variantId)
  )
    throw new Error("Das Priority-Requisition-Ziel ist nicht mehr gueltig.");
  const zone = host.cards.mustInstance(targetId).zone;
  if (zone.zone !== "serverIce" || !zone.serverId)
    throw Error("agenda_rez_server_missing");
  const position = host.servers.mustServer(zone.serverId).ice.indexOf(targetId);
  if (position < 0) throw Error("agenda_rez_ice_position_missing");
  // Rez may open its own choice. Release only this validated selection.
  delete host.state.pendingChoice;
  const receipt = host.callbacks.rezInstalledIceWaivingBaseCost(
    targetId,
    variantId,
  );
  return applySequenceResolution(host.legalAction, {
    result: {
      handled: true,
      rezzedCardIds: [targetId],
    },
    stateChanged: true,
    payloadPatch: {
      ...hiddenZoneChoicePayload("scored_agenda_free_rez"),
      scoredAgendaFreeRezFreeRez: true,
      scoredAgendaFreeRezSourceDefinitionId: sourceDefinitionId,
      scoredAgendaFreeRezTarget: targetId,
      scoredAgendaFreeRezPosition: position,
      scoredAgendaFreeRezTargetDefinitionId:
        host.cards.definitionFor(targetId).id,
      rezBaseCreditCostWaived: host.cards.definitionFor(targetId).rezCost ?? 0,
      rezAdditionalCreditsPaid: receipt.rezAdditionalCreditsPaid,
      rezAgendaPointsPaid: receipt.rezAgendaPointsPaid,
    },
  });
}

function scoredAgendaFreeRezCandidates(
  host: CorpInstallRezSequenceHandlerHost,
) {
  const candidates = [];
  for (const cardId of Object.keys(host.state.cardInstances)) {
    if (!host.cards.isScoredAgendaFreeRezCandidate(cardId)) continue;
    const variants = host.callbacks.effectDrivenRezVariants(cardId);
    if (variants.length === 0) continue;
    candidates.push({
      cardId,
      definition: host.cards.definitionFor(cardId),
      variants,
    });
  }
  return candidates.sort(
    (left, right) =>
      (right.definition.rezCost ?? 0) - (left.definition.rezCost ?? 0) ||
      left.cardId.localeCompare(right.cardId),
  );
}

function requireChoice(
  host: CorpInstallRezSequenceHandlerHost,
  message: string,
): ChoiceRequest {
  const choice = host.state.pendingChoice;
  if (!choice) throw new Error(message);
  return choice;
}
