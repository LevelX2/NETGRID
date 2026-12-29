import { isChoiceSourceOf, bindChoiceSource } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstanceId,
  ChoiceRequest,
  CorpServer,
  HqInstallRezSequenceState,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import {
  cardImplementationPrimitivePayload,
  type HqToNewRemoteInstallRezSequence,
} from "../../../ability-engine/card-implementation-primitives";
import {
  hiddenCardChoiceOption,
  hiddenZoneChoicePayload,
  selectedHiddenCardChoiceIds,
} from "../../choices/hidden-zone-choice";
import {
  assertCorpIceInstallAllowed,
  canInstallCorpIceInServer,
} from "../../install/corp-ice-install-restrictions";
import type {
  CorpInstallRezSequenceHandlerHost,
  CorpInstallRezSequenceHandlerResult,
} from "./scored-agenda-sequence-host";
import {
  applySequencePayloadPatch,
  applySequenceResolution,
  corpSequenceContextPayload,
} from "./scored-agenda-sequence-types";

/**
 * @contract Data Fort Reclamation owns the hidden HQ install/rez sequence.
 * @authority Legality still comes from scored-agenda LegalActions and every
 * choice resolve revalidates source, score area, selected HQ cards and costs.
 * @visibility HQ choices stay corp-private; public payloads expose only
 * counts, public definition IDs, server IDs and credit totals.
 */

const HQ_TO_NEW_REMOTE_INSTALL_REZ_SOURCE =
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez";
const HQ_TO_NEW_REMOTE_INSTALL_REZ_REZ_SOURCE =
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez";

type PrevalidatedHqToNewRemoteInstall = {
  cardId: CardInstanceId;
  definition: CardDefinition;
  destination: "ice" | "root";
};

function emptyRemotePreview(): CorpServer {
  return {
    id: "new_remote_preview" as Exclude<ServerId, "new_remote">,
    label: "New Remote Preview",
    kind: "remote",
    ice: [],
    root: [],
  };
}

export type HqToNewRemoteInstallRezStep =
  | "select_hq_cards"
  | "install_next_card"
  | "required_rez_on_install"
  | "optional_rez_card"
  | "return_unused_credits"
  | "complete";

const HQ_INSTALL_REZ_STEPS = {
  selectHqCards: "select_hq_cards",
  installNextCard: "install_next_card",
  optionalRezCard: "optional_rez_card",
  returnUnusedCredits: "return_unused_credits",
} satisfies Record<string, HqToNewRemoteInstallRezStep>;

export function isHqToNewRemoteInstallRezChoiceSource(source: string): boolean {
  return isChoiceSourceOf(
    source,
    HQ_TO_NEW_REMOTE_INSTALL_REZ_SOURCE,
    "card_implementation.hq_to_new_remote_install_rez",
  );
}

export function isHqToNewRemoteInstallRezRezChoiceSource(
  source: string,
): boolean {
  return isChoiceSourceOf(
    source,
    HQ_TO_NEW_REMOTE_INSTALL_REZ_REZ_SOURCE,
    "card_implementation.hq_to_new_remote_rez",
  );
}

function requireHqToNewRemoteInstallRezSequence(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
): HqToNewRemoteInstallRezSequence {
  const sequence = host.cards.scoredAgendaForCard(agendaId);
  if (
    sequence?.kind !== "score_install_hq_cards_into_new_remote_then_rez" ||
    sequence.sourceZone !== "hq" ||
    sequence.targetServer !== "new_remote" ||
    sequence.allowedCards !== "corp_installable" ||
    !Number.isInteger(sequence.maxCards) ||
    sequence.maxCards < 0 ||
    sequence.temporaryCredits.amount < 0 ||
    sequence.temporaryCredits.usableFor !==
      "install_and_rez_cards_from_sequence" ||
    sequence.temporaryCredits.returnUnused !== true ||
    sequence.optionalRez !== true
  )
    throw new Error(
      "Der Hidden-Zone-Install-/Rez-Sequenzvertrag ist ungueltig.",
    );
  return sequence;
}

function hqInstallOptions(host: CorpInstallRezSequenceHandlerHost) {
  const remote = emptyRemotePreview();
  return host.state.corp.hq
    .filter((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return definition.type === "ice"
        ? canInstallCorpIceInServer(definition, remote)
        : host.cards.canInstallCorpRootCardInServer(definition, remote);
    })
    .sort()
    .map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return hiddenCardChoiceOption({ cardId, label: definition.title });
    });
}

function unusedInstallBudget(agendaId: CardInstanceId, amount: number) {
  return corpSequenceContextPayload({
    step: HQ_INSTALL_REZ_STEPS.returnUnusedCredits,
    sourceAgendaId: agendaId,
    selectedCount: 0,
    installedCount: 0,
    installedIceCount: 0,
    installedRootCount: 0,
    cardImplementationTemporaryCreditBudget: amount,
    temporaryCreditsProvided: amount,
    temporaryCreditsSpent: 0,
    corpCreditsSpent: 0,
    temporaryCreditsRemaining: amount,
    temporaryCreditsReturned: amount,
    hqToNewRemoteInstallRezRezChoiceOpened: false,
    hqToNewRemoteInstallRezRezCandidateCount: 0,
  });
}

export function startHqToNewRemoteInstallRezChoice(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
): CorpInstallRezSequenceHandlerResult {
  const sequence = requireHqToNewRemoteInstallRezSequence(host, agendaId);
  const sourceDefinitionId = host.cards.definitionFor(agendaId).id;
  const agendaDefinition = host.cards.definitionFor(agendaId);
  const primitivePayload = cardImplementationPrimitivePayload({
    sourceCardId: agendaId,
    sourceDefinitionId: agendaDefinition.id,
    primitiveKind: sequence.kind,
    effectKind: "install_rez_sequence",
    abilityKey: sequence.abilityKey,
    capabilityKey: capabilityKeyForSequence(sequence),
  });
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const lock = host.servers.newDataFortLockSource();
  const options = lock === undefined ? hqInstallOptions(host) : [];
  if (options.length === 0) {
    return applySequenceResolution(host.legalAction, {
      result: {
        handled: true,
        temporaryCreditsGranted: sequence.temporaryCredits.amount,
        temporaryCreditsReturned: sequence.temporaryCredits.amount,
      },
      payloadPatch: {
        ...primitivePayload,
        ...unusedInstallBudget(agendaId, sequence.temporaryCredits.amount),
        abilityId: "hq_to_new_remote_install_rez",
        hqToNewRemoteInstallRezChoiceOpened: false,
        hqToNewRemoteInstallRezCandidateCount: 0,
        ...(lock === undefined ? {} : { newDataFortLockSourceDefinitionId: lock }),
      },
    });
  }
  host.state.pendingChoice = {
    choiceId: `choice_card_implementation_hq_to_new_remote_install_rez_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource(HQ_TO_NEW_REMOTE_INSTALL_REZ_SOURCE, {
      sourceCardId: agendaId,
      stateVersion: host.state.stateVersion + 1,
    }),
    sourceCardInstanceId: agendaId,
    sourceCardDefinitionId: sourceDefinitionId,
    prompt: "HQ-Karten für das neue Datenfort wählen.",
    kind: "select_cards",
    options,
    minSelections: 0,
    maxSelections: Math.min(sequence.maxCards, options.length),
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  return applySequenceResolution(host.legalAction, {
    result: { handled: true },
    stateChanged: true,
    payloadPatch: {
      ...primitivePayload,
      ...corpSequenceContextPayload({
        step: HQ_INSTALL_REZ_STEPS.selectHqCards,
        abilityId: "hq_to_new_remote_install_rez",
        sourceAgendaId: agendaId,
        cardImplementationSourceZone: sequence.sourceZone,
        cardImplementationTargetServer: sequence.targetServer,
        cardImplementationAllowedCards: sequence.allowedCards,
        cardImplementationMaxCards: sequence.maxCards,
        cardImplementationTemporaryCreditBudget:
          sequence.temporaryCredits.amount,
        hqToNewRemoteInstallRezChoiceOpened: true,
        hqToNewRemoteInstallRezCandidateCount: options.length,
        hqToNewRemoteInstallRezMaxSelections: Math.min(
          sequence.maxCards,
          options.length,
        ),
      }),
      ...hiddenZoneChoicePayload("hq_to_new_remote_install_rez_hq_choice"),
    },
  });
}

/**
 * @mvpBoundary This path installs selected HQ cards first and opens one
 * follow-up rez choice. Region replacement and required root rez-on-install
 * now run inside the ordered install/rez sequence. A fully interactive
 * optional rez choice after each individual non-required card remains deferred.
 */
export function resolveHqToNewRemoteInstallRezChoice(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  const choice = requireChoice(
    host,
    "HQ-to-new-remote-Install-Choice ist nicht offen.",
  );
  const agendaId = choice.sourceCardInstanceId;
  if (
    !agendaId ||
    !host.state.corp.scoreArea.includes(agendaId) ||
    host.cards.definitionFor(agendaId).id !== choice.sourceCardDefinitionId ||
    host.cards.scoredAgendaKind(agendaId) !==
      "score_install_hq_cards_into_new_remote_then_rez"
  )
    throw new Error(
      "Das HQ-to-new-remote-Install-/Rez-Primitive ist nicht gescored.",
    );
  const sequence = requireHqToNewRemoteInstallRezSequence(host, agendaId);
  const primitivePayload = cardImplementationPrimitivePayload({
    sourceCardId: agendaId,
    sourceDefinitionId: choice.sourceCardDefinitionId,
    primitiveKind: sequence.kind,
    effectKind: "install_rez_sequence",
    abilityKey: sequence.abilityKey,
    capabilityKey: capabilityKeyForSequence(sequence),
  });
  const selectedIds = selectedChoiceCardIds(host, choice);
  if (
    selectedIds.length > choice.maxSelections ||
    selectedIds.length > sequence.maxCards
  )
    throw new Error(
      "Das HQ-to-new-remote-Install-Primitive darf hoechstens vier HQ-Karten waehlen.",
    );
  const selectedSet = new Set(selectedIds);
  if (selectedSet.size !== selectedIds.length)
    throw new Error("Eine HQ-Karte wurde doppelt gewaehlt.");
  const temporaryCreditAmount = sequence.temporaryCredits.amount;
  if (selectedIds.length === 0) {
    delete host.state.pendingChoice;
    const resolvedPayload = applySequencePayloadPatch(host.legalAction, {
      ...primitivePayload,
      ...hiddenZoneChoicePayload("hq_to_new_remote_install_sequence"),
      ...unusedInstallBudget(agendaId, temporaryCreditAmount),
    });
    return {
      handled: true,
      stateChanged: true,
      deletePendingChoice: true,
      selectedCardIds: [],
      installedCardIds: [],
      temporaryCreditsGranted: temporaryCreditAmount,
      temporaryCreditsReturned: temporaryCreditAmount,
      resolvedPayload,
    };
  }

  if (host.servers.newDataFortLockSource() !== undefined)
    throw Error("hq_install_new_data_fort_locked");
  const selectedCards = prevalidateHqToNewRemoteInstallSelection(
    host,
    selectedIds,
  );
  host.callbacks.preflightMandatoryHqInstallRez(
    selectedIds,
    temporaryCreditAmount,
  );
  const server = host.servers.createRemote();
  host.state.hqInstallRezSequence = {
    sourceAgendaId: agendaId,
    sourceDefinitionId: choice.sourceCardDefinitionId,
    serverId: server.id,
    selectedCardIds: selectedCards.map((card) => card.cardId),
    nextCardIndex: 0,
    temporaryCreditsProvided: temporaryCreditAmount,
    temporaryCreditsRemaining: temporaryCreditAmount,
  };
  delete host.state.pendingChoice;
  const result = advanceHqInstallRezSequence(host, primitivePayload);
  return {
    ...result,
    createdServerId: server.id,
    selectedCardIds: selectedIds,
    temporaryCreditsGranted: temporaryCreditAmount,
  };
}

function advanceHqInstallRezSequence(
  host: CorpInstallRezSequenceHandlerHost,
  primitivePayload = hqInstallRezPrimitivePayload(host),
  rezCreditsPaid = 0,
): CorpInstallRezSequenceHandlerResult {
  const sequenceState = requireHqInstallRezSequence(host);
  const server = host.servers.mustServer(sequenceState.serverId);
  const installedIds: CardInstanceId[] = [];
  const immediatelyRezzedIds: CardInstanceId[] = [];
  // A single action may both rez the current card and install the next.
  let corpCreditsSpent = rezCreditsPaid;

  while (sequenceState.nextCardIndex < sequenceState.selectedCardIds.length) {
    const cardId = sequenceState.selectedCardIds[sequenceState.nextCardIndex]!;
    const { definition, destination } = revalidateNextHqInstall(
      host,
      cardId,
      server,
    );
    const installPayment = host.callbacks.payHqInstallCost(
      cardId,
      server,
      sequenceState.temporaryCreditsRemaining,
    );
    sequenceState.temporaryCreditsRemaining =
      installPayment.temporaryCreditsRemaining;
    corpCreditsSpent += installPayment.corpCreditsSpent;
    const rootRezOnInstall =
      destination === "root" &&
      requiresOrderedRootInstallRezSequence(host, definition);
    host.callbacks.finalizeCorpInstallAfterExternalPayment(cardId, server);
    host.callbacks.recordSuccessfulCorpInstall();
    const installedInstance = host.state.cardInstances[cardId];
    const installedZone = installedInstance?.zone;
    const remainsInstalled =
      installedZone?.side === "corp" &&
      ((destination === "ice" &&
        installedZone.zone === "serverIce" &&
        installedZone.serverId === server.id) ||
        (destination === "root" &&
          installedZone.zone === "serverRoot" &&
          installedZone.serverId === server.id));
    if (!remainsInstalled) {
      sequenceState.nextCardIndex += 1;
      continue;
    }
    if (destination === "root") {
      if (rootRezOnInstall) {
        const payment = host.callbacks.payAndFinalizeMandatoryHqInstallRez(
          cardId,
          sequenceState.temporaryCreditsRemaining,
        );
        sequenceState.temporaryCreditsRemaining =
          payment.temporaryCreditsRemaining;
        corpCreditsSpent += payment.corpCreditsSpent;
      }
      if (rootRezOnInstall) {
        immediatelyRezzedIds.push(cardId);
      }
    }
    installedIds.push(cardId);
    sequenceState.nextCardIndex += 1;

    if (host.state.pendingChoice?.continuation?.family === "corp_rez_subtype") {
      host.state.pendingChoice.continuation.after = "hq_install_rez";
      return {
        handled: true,
        stateChanged: true,
        installedCardIds: installedIds,
        rezzedCardIds: immediatelyRezzedIds,
        resolvedPayload: applySequencePayloadPatch(host.legalAction, {
          ...primitivePayload,
          ...hiddenZoneChoicePayload("hq_to_new_remote_install_sequence"),
          ...hqInstallRezSequencePayload(
            host,
            sequenceState,
            HQ_INSTALL_REZ_STEPS.installNextCard,
            { corpCreditsSpent },
          ),
        }),
      };
    }
    if (isHqToNewRemoteInstallRezRezCandidate(host, cardId, server.id)) {
      const rezChoice = hqInstallRezChoice(host, sequenceState, cardId);
      host.state.pendingChoice = rezChoice;
      sequenceState.optionalRezContinuationProjection = {
        cardId,
        sequencePosition: sequenceState.nextCardIndex,
        stateVersion: rezChoice.stateVersion,
        ...host.callbacks.projectMandatoryHqInstallContinuationAfterOptionalRez(
          cardId,
          rezChoice.stateVersion,
        ),
      };
      const resolvedPayload = applySequencePayloadPatch(host.legalAction, {
        ...primitivePayload,
        ...hiddenZoneChoicePayload("hq_to_new_remote_install_sequence"),
        ...hqInstallRezSequencePayload(
          host,
          sequenceState,
          HQ_INSTALL_REZ_STEPS.installNextCard,
          {
            installedCount: installedIds.length,
            immediateRezzedCount: immediatelyRezzedIds.length,
            hqToNewRemoteInstallRezRezChoiceOpened: true,
            hqToNewRemoteInstallRezRezCandidateCount: 1,
            corpCreditsSpent,
          },
        ),
      });
      return {
        handled: true,
        stateChanged: true,
        installedCardIds: installedIds,
        rezzedCardIds: immediatelyRezzedIds,
        resolvedPayload,
      };
    }
  }

  return completeHqInstallRezSequence(
    host,
    sequenceState,
    primitivePayload,
    installedIds,
    immediatelyRezzedIds,
    corpCreditsSpent,
  );
}

function revalidateNextHqInstall(
  host: CorpInstallRezSequenceHandlerHost,
  cardId: CardInstanceId,
  server: CorpServer,
): PrevalidatedHqToNewRemoteInstall {
  if (!host.state.corp.hq.includes(cardId))
    throw new Error("Eine gewaehlte Data-Fort-Karte liegt nicht mehr in HQ.");
  const definition = host.cards.definitionFor(cardId);
  if (!host.cards.isCorpInstallableCardType(definition))
    throw new Error("Eine gewaehlte Data-Fort-Karte ist nicht installierbar.");
  if (definition.type === "ice") {
    assertCorpIceInstallAllowed(definition, server);
    return { cardId, definition, destination: "ice" };
  }
  if (!host.cards.canInstallCorpRootCardInServer(definition, server))
    throw new Error(
      "Diese Root-Karte kann nicht in das Data Fort installiert werden.",
    );
  return { cardId, definition, destination: "root" };
}

/** Resume only after the current card's mandatory on-rez choice has resolved. */
export function resumeHqInstallRezAfterSubtype(
  host: CorpInstallRezSequenceHandlerHost,
): void {
  if (host.state.pendingChoice)
    throw Error("hq_rez_subtype_resume_choice_already_open");
  const sequence = requireHqInstallRezSequence(host);
  const cardId = sequence.selectedCardIds[sequence.nextCardIndex - 1];
  const instance = cardId && host.state.cardInstances[cardId];
  if (
    !cardId ||
    !instance ||
    !instance.rezzed ||
    !instance.selectedSubtype ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    instance.zone.serverId !== sequence.serverId
  )
    throw Error("hq_rez_subtype_resume_target_invalid");
  advanceHqInstallRezSequence(host);
}

function hqInstallRezChoice(
  host: CorpInstallRezSequenceHandlerHost,
  sequenceState: HqInstallRezSequenceState,
  cardId: CardInstanceId,
): ChoiceRequest {
  const sequenceLength = sequenceState.selectedCardIds.length;
  const sequencePosition = sequenceState.nextCardIndex;
  const definition = host.cards.definitionFor(cardId);
  return {
    choiceId: `choice_card_implementation_hq_to_new_remote_install_rez_rez_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource(HQ_TO_NEW_REMOTE_INSTALL_REZ_REZ_SOURCE, {
      sourceCardId: sequenceState.sourceAgendaId,
      serverId: sequenceState.serverId,
      targetCardId: cardId,
      position: sequencePosition,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: `Karte ${sequencePosition} von ${sequenceLength} rezzen (${sequenceState.temporaryCreditsRemaining} temporäre Credits verfügbar).`,
    kind: "select_cards",
    options: [hiddenCardChoiceOption({ cardId, label: definition.title })],
    minSelections: 0,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

function requireHqInstallRezSequence(
  host: CorpInstallRezSequenceHandlerHost,
): HqInstallRezSequenceState {
  const sequenceState = host.state.hqInstallRezSequence;
  if (!sequenceState)
    throw new Error("Die Data-Fort-Reclamation-Sequenz ist nicht aktiv.");
  if (
    !host.state.corp.scoreArea.includes(sequenceState.sourceAgendaId) ||
    host.cards.scoredAgendaKind(sequenceState.sourceAgendaId) !==
      "score_install_hq_cards_into_new_remote_then_rez"
  )
    throw new Error(
      "Die Data-Fort-Reclamation-Agenda ist nicht mehr gescored.",
    );
  if (
    sequenceState.selectedCardIds.length === 0 ||
    sequenceState.selectedCardIds.length > 4 ||
    new Set(sequenceState.selectedCardIds).size !==
      sequenceState.selectedCardIds.length ||
    !Number.isInteger(sequenceState.nextCardIndex) ||
    sequenceState.nextCardIndex < 0 ||
    sequenceState.nextCardIndex > sequenceState.selectedCardIds.length ||
    !Number.isInteger(sequenceState.temporaryCreditsProvided) ||
    sequenceState.temporaryCreditsProvided < 0 ||
    !Number.isInteger(sequenceState.temporaryCreditsRemaining) ||
    sequenceState.temporaryCreditsRemaining < 0 ||
    sequenceState.temporaryCreditsRemaining >
      sequenceState.temporaryCreditsProvided ||
    (sequenceState.optionalRezContinuationProjection !== undefined &&
      (sequenceState.optionalRezContinuationProjection.cardId !==
        sequenceState.selectedCardIds[sequenceState.nextCardIndex - 1] ||
        sequenceState.optionalRezContinuationProjection.sequencePosition !==
          sequenceState.nextCardIndex ||
        !Number.isInteger(
          sequenceState.optionalRezContinuationProjection.stateVersion,
        ) ||
        sequenceState.optionalRezContinuationProjection.stateVersion < 0 ||
        typeof sequenceState.optionalRezContinuationProjection.complete !==
          "boolean" ||
        typeof sequenceState.optionalRezContinuationProjection.executable !==
          "boolean" ||
        (sequenceState.optionalRezContinuationProjection.executable &&
          !sequenceState.optionalRezContinuationProjection.complete)))
  )
    throw new Error("Der Data-Fort-Reclamation-Sequenzzustand ist ungueltig.");
  return sequenceState;
}

function hqInstallRezPrimitivePayload(
  host: CorpInstallRezSequenceHandlerHost,
): ReturnType<typeof cardImplementationPrimitivePayload> {
  const sequenceState = requireHqInstallRezSequence(host);
  const sequence = requireHqToNewRemoteInstallRezSequence(
    host,
    sequenceState.sourceAgendaId,
  );
  return cardImplementationPrimitivePayload({
    sourceCardId: sequenceState.sourceAgendaId,
    sourceDefinitionId: sequenceState.sourceDefinitionId,
    primitiveKind: sequence.kind,
    effectKind: "install_rez_sequence",
    abilityKey: sequence.abilityKey,
    capabilityKey: capabilityKeyForSequence(sequence),
  });
}

function capabilityKeyForSequence(
  sequence: HqToNewRemoteInstallRezSequence,
): string | undefined {
  if (!("capabilityKey" in sequence)) return undefined;
  return typeof sequence.capabilityKey === "string"
    ? sequence.capabilityKey
    : undefined;
}

function hqInstallRezSequencePayload(
  host: CorpInstallRezSequenceHandlerHost,
  sequenceState: HqInstallRezSequenceState,
  step: HqToNewRemoteInstallRezStep,
  extra: Record<string, string | number | boolean> = {},
): ReturnType<typeof corpSequenceContextPayload> {
  const installedIds = sequenceState.selectedCardIds.slice(
    0,
    sequenceState.nextCardIndex,
  );
  const installedIceCount = installedIds.filter(
    (cardId) => host.cards.definitionFor(cardId).type === "ice",
  ).length;
  const installedRootCount = installedIds.length - installedIceCount;
  const temporaryCreditsSpent =
    sequenceState.temporaryCreditsProvided -
    sequenceState.temporaryCreditsRemaining;
  return corpSequenceContextPayload({
    step,
    sourceAgendaId: sequenceState.sourceAgendaId,
    selectedCount: sequenceState.selectedCardIds.length,
    installedCount: installedIds.length,
    installedIceCount,
    installedRootCount,
    createdServerId: sequenceState.serverId,
    cardImplementationSequenceCreatedServerId: sequenceState.serverId,
    cardImplementationTemporaryCreditBudget:
      sequenceState.temporaryCreditsProvided,
    temporaryCreditsProvided: sequenceState.temporaryCreditsProvided,
    temporaryCreditsSpent,
    temporaryCreditsRemaining: sequenceState.temporaryCreditsRemaining,
    corpCreditsAfter: host.state.corp.credits,
    ...extra,
  });
}

function completeHqInstallRezSequence(
  host: CorpInstallRezSequenceHandlerHost,
  sequenceState: HqInstallRezSequenceState,
  primitivePayload: ReturnType<typeof cardImplementationPrimitivePayload>,
  installedIds: CardInstanceId[],
  rezzedCardIds: CardInstanceId[],
  corpCreditsSpent: number,
): CorpInstallRezSequenceHandlerResult {
  const temporaryCreditsReturned = sequenceState.temporaryCreditsRemaining;
  const resolvedPayload = applySequencePayloadPatch(host.legalAction, {
    ...primitivePayload,
    ...hiddenZoneChoicePayload("hq_to_new_remote_install_sequence"),
    ...hqInstallRezSequencePayload(
      host,
      sequenceState,
      HQ_INSTALL_REZ_STEPS.returnUnusedCredits,
      {
        temporaryCreditsReturned,
        corpCreditsSpent,
        immediateRezzedCount: rezzedCardIds.length,
        hqToNewRemoteInstallRezRezChoiceOpened: false,
        hqToNewRemoteInstallRezRezCandidateCount: 0,
      },
    ),
  });
  delete host.state.pendingChoice;
  delete host.state.hqInstallRezSequence;
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    installedCardIds: installedIds,
    rezzedCardIds,
    temporaryCreditsReturned,
    resolvedPayload,
  };
}

function prevalidateHqToNewRemoteInstallSelection(
  host: CorpInstallRezSequenceHandlerHost,
  selectedIds: readonly CardInstanceId[],
): PrevalidatedHqToNewRemoteInstall[] {
  const simulatedServer = emptyRemotePreview();
  const selectedCards: PrevalidatedHqToNewRemoteInstall[] = [];
  for (const cardId of selectedIds) {
    if (!host.state.corp.hq.includes(cardId))
      throw new Error("Eine gewaehlte Karte liegt nicht mehr in HQ.");
    const definition = host.cards.definitionFor(cardId);
    if (!host.cards.isCorpInstallableCardType(definition))
      throw new Error("Eine gewaehlte Karte ist nicht installierbar.");
    if (definition.type === "ice") {
      assertCorpIceInstallAllowed(definition, simulatedServer);
      simulatedServer.ice.push(cardId);
      selectedCards.push({ cardId, definition, destination: "ice" });
      continue;
    }
    if (!host.cards.canInstallCorpRootCardInServer(definition, simulatedServer))
      throw new Error("Diese Root-Karte kann nicht in das neue Remote.");
    simulatedServer.root.push(cardId);
    selectedCards.push({ cardId, definition, destination: "root" });
  }
  return selectedCards;
}

function requiresOrderedRootInstallRezSequence(
  host: CorpInstallRezSequenceHandlerHost,
  definition: CardDefinition,
): boolean {
  return (
    host.cards.isRegionUpgrade(definition) ||
    host.cards.rootInstallRezzesOnInstall(definition)
  );
}

export function resolveHqToNewRemoteInstallRezRezChoice(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  const choice = requireChoice(
    host,
    "HQ-to-new-remote-Install-/Rez-Choice ist nicht offen.",
  );
  const sequenceState = requireHqInstallRezSequence(host);
  const expectedCardId =
    sequenceState.selectedCardIds[sequenceState.nextCardIndex - 1];
  const option = choice.options[0];
  if (
    choice.side !== "corp" ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 0 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 1 ||
    !option ||
    option.value !== expectedCardId
  )
    throw new Error("Die Data-Fort-Reclamation-Rez-Choice ist ungueltig.");
  host.servers.mustServer(sequenceState.serverId);
  const quote = host.callbacks.projectHqInstallRezOptionQuote(choice, option);
  if (!quote)
    throw new Error(
      "Die Data-Fort-Reclamation-Rez-Choice hat keine gueltige Engine-Quote.",
    );
  const selectedIds = selectedChoiceCardIds(host, choice);
  if (selectedIds.length > 1)
    throw new Error(
      "Data Fort Reclamation darf nur die aktuelle Karte rezzen.",
    );
  if (selectedIds.length === 1 && selectedIds[0] !== expectedCardId)
    throw new Error(
      "Eine andere Karte kann nicht mit Data Fort Reclamation gerezzt werden.",
    );
  if (
    expectedCardId &&
    !isHqToNewRemoteInstallRezRezCandidate(
      host,
      expectedCardId,
      sequenceState.serverId,
    )
  )
    throw new Error("Die aktuelle Data-Fort-Karte kann nicht gerezzed werden.");
  const primitivePayload = hqInstallRezPrimitivePayload(host);
  let corpCreditsSpent = 0;
  const rezzedCardIds: CardInstanceId[] = [];
  if (expectedCardId && selectedIds.length === 1) {
    if (
      !quote.complete ||
      !quote.affordable ||
      !quote.mandatoryContinuationComplete ||
      !quote.rezAndMandatoryContinuationExecutable
    )
      throw new Error(
        "Die Data-Fort-Reclamation-Rez-Option laesst die verpflichtende Restsequenz nicht ausfuehrbar.",
      );
    delete host.state.pendingChoice;
    const payment = host.callbacks.payAndFinalizeHqInstallRezOption(
      expectedCardId,
      quote,
    );
    sequenceState.temporaryCreditsRemaining = payment.temporaryCreditsRemaining;
    corpCreditsSpent += payment.corpCreditsSpent;
    rezzedCardIds.push(expectedCardId);
    applySequencePayloadPatch(host.legalAction, {
      rezzedCardDefinitionId: host.cards.definitionFor(expectedCardId).id,
    });
  } else {
    delete host.state.pendingChoice;
  }
  delete sequenceState.optionalRezContinuationProjection;
  const subtypeChoice = host.state.pendingChoice as ChoiceRequest | undefined;
  if (subtypeChoice?.continuation?.family === "corp_rez_subtype") {
    subtypeChoice.continuation.after = "hq_install_rez";
    return {
      handled: true,
      stateChanged: true,
      rezzedCardIds,
      resolvedPayload: applySequencePayloadPatch(host.legalAction, {
        ...primitivePayload,
        ...hiddenZoneChoicePayload("hq_to_new_remote_rez_sequence"),
        ...hqInstallRezSequencePayload(
          host,
          sequenceState,
          HQ_INSTALL_REZ_STEPS.optionalRezCard,
          { rezzedCount: rezzedCardIds.length, corpCreditsSpent },
        ),
      }),
    };
  }
  const result = advanceHqInstallRezSequence(host, primitivePayload, corpCreditsSpent);
  return {
    ...result,
    rezzedCardIds: [...rezzedCardIds, ...(result.rezzedCardIds ?? [])],
    temporaryCreditsGranted: sequenceState.temporaryCreditsProvided,
    ...(result.resolvedPayload
      ? {
          resolvedPayload: applySequencePayloadPatch(host.legalAction, {
            ...result.resolvedPayload,
            ...hiddenZoneChoicePayload("hq_to_new_remote_rez_sequence"),
            ...hqInstallRezSequencePayload(
              host,
              sequenceState,
              HQ_INSTALL_REZ_STEPS.optionalRezCard,
              {
                rezzedCount: rezzedCardIds.length,
                rezzedIceCount: rezzedCardIds.filter(
                  (rezId) => host.cards.definitionFor(rezId).type === "ice",
                ).length,
                rezzedRootCount: rezzedCardIds.filter(
                  (rezId) => host.cards.definitionFor(rezId).type !== "ice",
                ).length,
              },
            ),
          }),
        }
      : {}),
  };
}

function isHqToNewRemoteInstallRezRezCandidate(
  host: CorpInstallRezSequenceHandlerHost,
  cardId: CardInstanceId,
  serverId: string,
): boolean {
  const instance = host.cards.mustInstance(cardId);
  const definition = host.cards.definitionFor(cardId);
  if (instance.rezzed) return false;
  if (instance.zone.side !== "corp") return false;
  if (instance.zone.zone !== "serverIce" && instance.zone.zone !== "serverRoot")
    return false;
  if (instance.zone.serverId !== serverId) return false;
  if (definition.type === "ice") return instance.zone.zone === "serverIce";
  return (
    instance.zone.zone === "serverRoot" &&
    (definition.type === "asset" || definition.type === "upgrade")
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

function requirePlayerAction(
  host: CorpInstallRezSequenceHandlerHost,
): PlayerAction {
  if (!host.playerAction) throw new Error("Diese Choice hat keine Auswahl.");
  return host.playerAction;
}

function selectedChoiceCardIds(
  host: CorpInstallRezSequenceHandlerHost,
  choice: ChoiceRequest,
): CardInstanceId[] {
  return selectedHiddenCardChoiceIds(
    requirePlayerAction(host).selectedChoices,
    choice,
  );
}
