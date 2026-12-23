import {
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import {
  choiceResolverFor,
  type ChoiceResolverTable,
} from "../choices/choice-resolver-table";
import { runnerHardwareTrashReplacement } from "../install/runner-hardware-trash-replacement";
import { trashRunnerGripCardToHeap } from "../state/zone-mutation";
import {
  CORP_ORDERED_HQ_ON_RD,
  resolveCorpOrderedHqOnRd,
} from "./corp-ordered-hq-on-rd";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  ChoiceRequest,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
  Side,
} from "@netgrid/shared";
import type { CardCorpUtilityImplementation } from "../../ability-engine/definition-types";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";

type HiddenZonePayload = Record<string, string | number | boolean>;
const INVALID_RUNNER_GRIP_TRASH_CHOICE_SOURCE =
  "runtime_invalid_runner_grip_trash_choice_source";
const INVALID_RUNNER_INSTALLED_TRASH_CHOICE_SOURCE =
  "runtime_invalid_runner_installed_trash_choice_source";
type CorpArchivesToHqUtility = Extract<
  CardCorpUtilityImplementation,
  { kind: "corp_archives_to_hq" }
>;

export type NonSearchInstalledIceSlot = {
  server: CorpServer;
  serverId: Exclude<ServerId, "new_remote">;
  index: number;
  cardId: CardInstanceId;
};

export type HiddenZoneNonSearchChoiceHandlerHost = {
  state: Pick<
    GameState,
    | "runner"
    | "corp"
    | "cardInstances"
    | "pendingChoice"
    | "stateVersion"
    | "activeSide"
    | "secretSpendGuessRunSecret"
  >;
  legalAction: LegalAction;
  playerAction?: PlayerAction;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    corpUtilityForCard?: (
      cardId: CardInstanceId,
    ) => CardCorpUtilityImplementation | undefined;
    hasCorpUtilityKind: (cardId: CardInstanceId, kind: string) => boolean;
    mustInstance: (cardId: CardInstanceId) => CardInstance;
    installedResourceTrashCreditGain: (cardId: CardInstanceId) => number;
  };
  zones: {
    removeFromAllZones: (cardId: CardInstanceId) => void;
    discardCorpHqCard: (cardId: CardInstanceId) => void;
    trashRunnerInstalledCardToHeap: (cardId: CardInstanceId) => void;
  };
  servers: {
    mustServer: (serverId: string) => CorpServer;
    publicServerLabel: (serverId: string) => string | undefined;
    iceChoiceLabelForSide: (
      cardId: CardInstanceId,
      visibleTo: Side,
      fallback: string,
    ) => { label: string; publicLabel: string };
  };
  callbacks: {
    hasSuccessfulHqRunThisTurn: () => boolean;
    spendCorpCredits: (amount: number) => void;
    gainRunnerCredits: (amount: number) => void;
    shuffleCorpCardIntoRd?: (
      cardId: CardInstanceId,
      sourceDefinitionId: CardDefinitionId,
    ) => { publicPayload: HiddenZonePayload };
    startRunWithAutoPass: (
      serverId: Exclude<ServerId, "new_remote">,
      iceId: CardInstanceId,
    ) => void;
  };
};

export type HiddenZoneNonSearchChoiceHandlerResult = {
  handled: boolean;
  stateChanged?: boolean;
  deletePendingChoice?: boolean;
  movedCardIds?: CardInstanceId[];
  trashedCardIds?: CardInstanceId[];
  discardedCount?: number;
  retainedCount?: number;
  paidCredits?: number;
  gainedCredits?: number;
  selectedTargetId?: string;
  resolvedPayload?: HiddenZonePayload;
};

type NonSearchChoiceResolver = (
  host: HiddenZoneNonSearchChoiceHandlerHost,
) => HiddenZoneNonSearchChoiceHandlerResult;

/** Owners by choice kind; also the entries of the central choice registry. */
export const HIDDEN_ZONE_NON_SEARCH_CHOICES = {
  [CORP_ORDERED_HQ_ON_RD]: resolveCorpOrderedHqOnRdChoice,
  "v1922.corp_archives_to_hq": resolveCorpArchivesToHqChoice,
  "corp.installed_archives_recovery": resolveCorpArchivesToHqChoice,
  "classic.corporate_shuffle_hq_to_rd": resolveCorpHqCardToRdChoice,
  "runner.successful_hq_run_corp_pay_to_retain_hq":
    resolveCorpHqRetainPaymentChoice,
  "v1922.runner_grip_trash_gain_credits":
    resolveRunnerGripTrashForCreditsChoice,
  "p3_47.runner_grip_trash_for_credits": resolveRunnerGripTrashForCreditsChoice,
  "v1922.runner_installed_trash_gain_credits":
    resolveRunnerInstalledTrashForCreditsChoice,
  "p3_47.runner_installed_trash_for_credits":
    resolveRunnerInstalledTrashForCreditsChoice,
  "runner.installed_resource_trash_for_credits":
    resolveInstalledResourceTrashForCreditsChoice,
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide":
    resolveSecretSpendGuessThenTargetedBypassRunChoice,
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess":
    resolveSecretSpendGuessThenTargetedBypassRunChoice,
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target":
    resolveSecretSpendGuessThenTargetedBypassRunChoice,
} satisfies ChoiceResolverTable<NonSearchChoiceResolver>;

export function handleHiddenZoneNonSearchChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const resolve = choiceResolverFor(
    HIDDEN_ZONE_NON_SEARCH_CHOICES,
    host.state.pendingChoice?.source,
  );
  return resolve?.(host) ?? { handled: false };
}

function resolveCorpOrderedHqOnRdChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const movedCardIds = resolveCorpOrderedHqOnRd(
    host.state,
    host.legalAction,
    requirePlayerAction(host),
    host.zones.removeFromAllZones,
  );
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    movedCardIds,
  };
}

export function startCorpArchivesToHqChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (!isCorpArchivesToHqSource(host, sourceCardId))
    throw new Error("Die Archives-Quelle ist nicht Off-Site Backups.");
  const utility = corpArchivesToHqUtility(host, sourceCardId);
  const archiveCards = host.state.corp.archives.filter(
    (cardId) =>
      cardId !== sourceCardId &&
      corpArchivesToHqFilterMatches(host, cardId, utility),
  );
  if (archiveCards.length === 0) {
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1922_corp_archives_to_hq",
      sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
      eligibleCount: 0,
      movedCount: 0,
      ...(utility?.revealToRunner
        ? {
            archivesRevealCount: 0,
            archivesRevealDefinitionIds: "",
            archivesRevealTitles: "",
          }
        : {}),
    };
    return;
  }
  const maxSelections =
    utility?.maxSelections === "all" ? archiveCards.length : 1;
  host.state.pendingChoice = {
    choiceId: `v1922_corp_archives_to_hq_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource(
      utility?.activatedRecovery
        ? "corp.installed_archives_recovery"
        : "v1922.corp_archives_to_hq",
      { sourceCardId, stateVersion: host.state.stateVersion + 1 },
    ),
    prompt:
      utility?.filter?.cardType === "ice"
        ? "ICE-Karten aus Archives nach HQ nehmen"
        : utility?.filter?.cardType === "upgrade"
          ? "Upgrade aus Archives nach HQ nehmen"
          : "Archives-Karte nach HQ nehmen",
    kind: "select_cards",
    options: archiveCards.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return { id: `card_${cardId}`, label: definition.title, value: cardId };
    }),
    minSelections: utility?.maxSelections === "all" ? 0 : 1,
    maxSelections,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "v1922_corp_archives_to_hq",
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    ...(!utility?.activatedRecovery
      ? { eligibleCount: archiveCards.length }
      : {}),
  };
}

export function startCorpHqCardToRdChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (
    !host.cards.hasCorpUtilityKind(
      sourceCardId,
      "draw_corp_cards_then_shuffle_hq_card_into_rd",
    )
  )
    throw new Error("Die HQ-zu-R&D-Quelle ist nicht Corporate Shuffle.");
  if (host.state.corp.hq.length === 0)
    throw new Error("HQ enthaelt keine Karte fuer Corporate Shuffle.");
  host.state.pendingChoice = {
    choiceId: `classic_corporate_shuffle_hq_to_rd_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("classic.corporate_shuffle_hq_to_rd", {
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "HQ-Karte in R&D mischen",
    kind: "select_cards",
    options: host.state.corp.hq.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return { id: `card_${cardId}`, label: definition.title, value: cardId };
    }),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "classic_corporate_shuffle_hq_to_rd",
    eligibleCount: host.state.corp.hq.length,
  };
}

function corpHqRetainPrice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
): number {
  const definition = host.cards.definitionFor(sourceCardId);
  const effects = engineCardByDefinitionId(definition.id)
    ?.engine.abilities?.flatMap((ability) =>
      ability.kind === "on_play" ? ability.effects : [],
    )
    .filter((effect) => effect.kind === "corp_discard_hq_with_retain_payment");
  const effect = effects?.length === 1 ? effects[0] : undefined;
  if (
    !effect ||
    !Number.isSafeInteger(effect.retainCostPerCard) ||
    effect.retainCostPerCard < 0
  ) {
    throw new Error("corp_hq_retention_price_unbound");
  }
  return effect.retainCostPerCard;
}

function startCorpHqRetainPaymentChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
  retainCostPerCard: number,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (host.state.corp.hq.length === 0)
    throw new Error("HQ enthaelt keine Karten fuer die Retain-Zahlung.");
  host.state.pendingChoice = {
    choiceId: `runner_successful_hq_run_corp_pay_to_retain_hq_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("runner.successful_hq_run_corp_pay_to_retain_hq", {
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: host.cards.definitionFor(sourceCardId).id,
    prompt: `HQ-Karten für je ${retainCostPerCard} Credits behalten`,
    kind: "select_cards",
    options: host.state.corp.hq.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        metadata: { creditCost: retainCostPerCard },
      };
    }),
    minSelections: 0,
    maxSelections: Math.min(
      host.state.corp.hq.length,
      retainCostPerCard === 0
        ? host.state.corp.hq.length
        : Math.floor(host.state.corp.credits / retainCostPerCard),
    ),
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

export function startCorpDiscardHqWithRetainPaymentChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  input: {
    sourceCardId: CardInstanceId;
    retainCostPerCard: number;
  },
): { publicPayload: HiddenZonePayload } {
  if (input.retainCostPerCard !== corpHqRetainPrice(host, input.sourceCardId))
    throw new Error("corp_hq_retention_source_price_changed");
  if (host.state.corp.hq.length === 0) {
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      v1922RunnerEventAbility: "successful_hq_run_corp_pay_to_retain_hq",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "successful_hq_run_corp_pay_to_retain_hq",
      retainedCount: 0,
      discardedCount: 0,
      paidCredits: 0,
      corpCreditsAfter: host.state.corp.credits,
      sourceDefinitionId: host.cards.definitionFor(input.sourceCardId).id,
    };
    return { publicPayload: host.legalAction.payload ?? {} };
  }
  startCorpHqRetainPaymentChoice(
    host,
    input.sourceCardId,
    input.retainCostPerCard,
  );
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    v1922RunnerEventAbility: "successful_hq_run_corp_pay_to_retain_hq",
    hiddenZoneBarrier: true,
    hiddenZoneAction: "successful_hq_run_corp_pay_to_retain_hq",
    sourceDefinitionId: host.cards.definitionFor(input.sourceCardId).id,
  };
  return { publicPayload: host.legalAction.payload ?? {} };
}

export function startRunnerGripTrashForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: string,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const options = host.state.runner.grip.map((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    return { id: `card_${cardId}`, label: definition.title, value: cardId };
  });
  if (options.length === 0) throw new Error("Keine Karten auf der Hand.");
  host.state.pendingChoice = {
    choiceId: `v1922_runner_grip_trash_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("v1922.runner_grip_trash_gain_credits", {
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Handkarten trashen",
    kind: "select_cards",
    options,
    minSelections: 0,
    maxSelections: Math.min(5, options.length),
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

export function startCardImplementationTrashCardsFromGripForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    max: number;
    gainPerTrashed: number;
  },
): { publicPayload: HiddenZonePayload } {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  assertPositiveSafeInteger(input.max, INVALID_RUNNER_GRIP_TRASH_CHOICE_SOURCE);
  assertPositiveSafeInteger(
    input.gainPerTrashed,
    INVALID_RUNNER_GRIP_TRASH_CHOICE_SOURCE,
  );
  const options = host.state.runner.grip.map((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    return { id: `card_${cardId}`, label: definition.title, value: cardId };
  });
  host.state.pendingChoice = {
    choiceId: `p3_47_runner_grip_trash_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("p3_47.runner_grip_trash_for_credits", {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      max: input.max,
      gainPerTrashed: input.gainPerTrashed,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Handkarten trashen",
    kind: "select_cards",
    options,
    minSelections: 0,
    maxSelections: Math.min(input.max, options.length),
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  const payload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_47_runner_grip_trash_for_credits",
    sourceDefinitionId: input.sourceDefinitionId,
    maxTrashCount: input.max,
    gainPerTrashed: input.gainPerTrashed,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return { publicPayload: payload };
}

export function startRunnerInstalledTrashForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: string,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const installed = runnerInstalledCardIds(host);
  if (installed.length === 0)
    throw new Error("Keine installierten Runner-Karten.");
  host.state.pendingChoice = {
    choiceId: `v1922_runner_installed_trash_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("v1922.runner_installed_trash_gain_credits", {
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Installierte Karten trashen",
    kind: "select_cards",
    options: installed.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return { id: `card_${cardId}`, label: definition.title, value: cardId };
    }),
    minSelections: 0,
    maxSelections: installed.length,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

export function startCardImplementationTrashOwnInstalledCardsForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    min: 0 | 1;
    max: "any";
    gainPerTrashed: number;
  },
): { publicPayload: HiddenZonePayload } {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (input.max !== "any")
    throw new Error("Diese installierte-Karten-Auswahl unterstuetzt nur any.");
  if (input.min !== 0 && input.min !== 1)
    throw new Error(INVALID_RUNNER_INSTALLED_TRASH_CHOICE_SOURCE);
  assertPositiveSafeInteger(
    input.gainPerTrashed,
    INVALID_RUNNER_INSTALLED_TRASH_CHOICE_SOURCE,
  );
  const installed = runnerInstalledCardIds(host);
  host.state.pendingChoice = {
    choiceId: `p3_47_runner_installed_trash_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("p3_47.runner_installed_trash_for_credits", {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      min: input.min,
      gainPerTrashed: input.gainPerTrashed,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Installierte Karten trashen",
    kind: "select_cards",
    options: installed.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return { id: `card_${cardId}`, label: definition.title, value: cardId };
    }),
    minSelections: input.min,
    maxSelections: installed.length,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  const payload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_47_runner_installed_trash_for_credits",
    sourceDefinitionId: input.sourceDefinitionId,
    minTrashCount: input.min,
    gainPerTrashed: input.gainPerTrashed,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return { publicPayload: payload };
}

export function startInstalledCardTrashForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceResourceId: CardInstanceId,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (!host.state.runner.rig.resources.includes(sourceResourceId)) return;
  const eligible = runnerInstalledCardIds(host)
    .filter((cardId) => cardId !== sourceResourceId)
    .sort();
  if (eligible.length === 0) return;
  host.state.pendingChoice = {
    choiceId: `runner_installed_resource_trash_for_credits_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("runner.installed_resource_trash_for_credits", {
      sourceCardId: sourceResourceId,
      creditGain: 2,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Eine andere installierte Karte trashen und 2 Credits nehmen?",
    presentationKey: "resource_trash_for_credits",
    kind: "select_option",
    options: [
      { id: "pass", label: "Nein" },
      ...eligible.map((cardId) => ({
        id: `card_${cardId}`,
        label: host.cards.definitionFor(cardId).title,
        value: cardId,
      })),
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "public",
  };
}

export function startSecretSpendGuessThenTargetedBypassRunHideChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: string,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const maxAmount = Math.max(0, Math.floor(host.state.runner.credits));
  if (maxAmount < 2)
    throw new Error(
      "Die Secret-Spend-Guess-Faehigkeit benoetigt mindestens 2 Credits.",
    );
  host.state.pendingChoice = {
    choiceId: `secret_spend_guess_then_targeted_bypass_run_hide_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource(
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide",
      { sourceCardId, stateVersion: host.state.stateVersion + 1 },
    ),
    prompt: "Credits geheim verstecken.",
    kind: "bid_amount",
    options: Array.from({ length: maxAmount - 1 }, (_, index) => index + 2).map(
      (amount) => ({
        id: `hide_${amount}`,
        label: `${amount}`,
        publicLabel: "Versteckte Credits",
        value: amount,
      }),
    ),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.state.activeSide = "runner";
}

function resolveCorpArchivesToHqChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  const bindings = readChoiceBindings(
    choice?.source,
    "v1922.corp_archives_to_hq",
    "corp.installed_archives_recovery",
  );
  if (!choice || !bindings)
    throw new Error("Es ist keine V1.9.22-Archives-Choice offen.");
  const { sourceCardId } = bindings;
  if (!sourceCardId || !isCorpArchivesToHqSource(host, sourceCardId))
    throw new Error(
      "Die V1.9.22-Archives-Choice gehoert nicht zu Off-Site Backups.",
    );
  const utility = corpArchivesToHqUtility(host, sourceCardId);
  if (utility?.activatedRecovery) {
    const source = host.state.cardInstances[sourceCardId];
    if (
      !source?.rezzed ||
      !source.faceup ||
      source.owner !== "corp" ||
      source.controller !== "corp" ||
      source.maintenance === true ||
      source.zone.side !== "corp" ||
      source.zone.zone !== "serverRoot" ||
      !host.state.corp.servers.some((s) => s.root.includes(sourceCardId)) ||
      host.state.activeSide !== "corp"
    )
      throw Error("activated_archives_recovery_source_changed");
  }
  const selectedIds = selectedChoiceCardIds(choice, requirePlayerAction(host));
  const selectedSet = new Set(selectedIds);
  const maxSelections = utility?.maxSelections === "all" ? Infinity : 1;
  if (
    selectedIds.length > maxSelections ||
    selectedSet.size !== selectedIds.length ||
    selectedIds.some(
      (cardId) =>
        !host.state.corp.archives.includes(cardId) ||
        !corpArchivesToHqFilterMatches(host, cardId, utility),
    )
  )
    throw new Error("Die gewaehlten Archives-Karten sind ungueltig.");
  host.state.corp.archives = host.state.corp.archives.filter(
    (cardId) => !selectedSet.has(cardId),
  );
  for (const selectedId of selectedIds.slice().reverse()) {
    host.state.corp.hq.unshift(selectedId);
    host.state.cardInstances[selectedId] = {
      ...host.cards.mustInstance(selectedId),
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    };
  }
  delete host.state.pendingChoice;
  const payload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "v1922_corp_archives_to_hq",
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    movedCount: selectedIds.length,
    ...(utility?.activatedRecovery ? { installedArchivesRecovery: true } : {}),
    ...(utility?.revealToRunner
      ? {
          archivesRevealCount: selectedIds.length,
          archivesRevealDefinitionIds: selectedIds
            .map((cardId) => host.cards.definitionFor(cardId).id)
            .join(","),
          archivesRevealTitles: selectedIds
            .map((cardId) => host.cards.definitionFor(cardId).title)
            .join(", "),
        }
      : {}),
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return {
    handled: true,
    stateChanged: true,
    movedCardIds: selectedIds,
    resolvedPayload: payload,
  };
}

function resolveCorpHqCardToRdChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  const bindings = readChoiceBindings(
    choice?.source,
    "classic.corporate_shuffle_hq_to_rd",
  );
  if (!choice || !bindings)
    throw new Error("Es ist keine Corporate-Shuffle-HQ-Choice offen.");
  const { sourceCardId } = bindings;
  if (
    !sourceCardId ||
    !host.cards.hasCorpUtilityKind(
      sourceCardId,
      "draw_corp_cards_then_shuffle_hq_card_into_rd",
    )
  )
    throw new Error("Die Corporate-Shuffle-Choice gehoert nicht zur Karte.");
  const selectedId = selectedChoiceCardIds(
    choice,
    requirePlayerAction(host),
  )[0];
  if (!selectedId || !host.state.corp.hq.includes(selectedId))
    throw new Error("Die gewaehlte HQ-Karte ist ungueltig.");
  const sourceDefinitionId = host.cards.definitionFor(sourceCardId).id;
  const shuffleResult = host.callbacks.shuffleCorpCardIntoRd?.(
    selectedId,
    sourceDefinitionId,
  );
  if (!shuffleResult)
    throw new Error("Corporate Shuffle kann keine HQ-Karte in R&D mischen.");
  delete host.state.pendingChoice;
  const payload = {
    ...shuffleResult.publicPayload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "classic_corporate_shuffle_hq_to_rd",
    hiddenZoneMutationKind: "shuffle",
    hiddenZoneAffectedCardCount: 1,
    hiddenZoneContentsChanged: true,
    hiddenZoneOrderChanged: true,
    hiddenZoneChangesHq: true,
    hiddenZoneChangesRd: true,
    sourceDefinitionId,
    movedCount: 1,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return {
    handled: true,
    stateChanged: true,
    movedCardIds: [selectedId],
    resolvedPayload: payload,
  };
}

function resolveCorpHqRetainPaymentChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  if (
    !choice ||
    !isChoiceSourceOf(
      choice.source,
      "runner.successful_hq_run_corp_pay_to_retain_hq",
    )
  )
    throw new Error("Es ist keine HQ-Retain-Zahlungs-Choice offen.");
  if (!host.callbacks.hasSuccessfulHqRunThisTurn())
    throw new Error(
      "Die HQ-Retain-Zahlung benoetigt einen erfolgreichen HQ-Run in diesem Zug.",
    );
  const retainedIds = selectedChoiceCardIds(choice, requirePlayerAction(host));
  const retainedSet = new Set(retainedIds);
  if (
    retainedSet.size !== retainedIds.length ||
    retainedIds.some((cardId) => !host.state.corp.hq.includes(cardId))
  )
    throw new Error("Eine gewaehlte HQ-Karte ist nicht legal.");
  const sourceCardId = choice.sourceCardInstanceId;
  if (
    !sourceCardId ||
    choice.source !==
      bindChoiceSource("runner.successful_hq_run_corp_pay_to_retain_hq", {
        sourceCardId,
        stateVersion: choice.stateVersion,
      }) ||
    host.cards.definitionFor(sourceCardId).id !== choice.sourceCardDefinitionId
  ) {
    throw new Error("corp_hq_retention_source_unbound");
  }
  const price = corpHqRetainPrice(host, sourceCardId);
  if (choice.options.some((option) => option.metadata?.creditCost !== price))
    throw new Error("corp_hq_retention_source_price_changed");
  const cost = retainedIds.length * price;
  if (host.state.corp.credits < cost)
    throw new Error("Die Korp kann die behaltenen HQ-Karten nicht bezahlen.");
  const discardedIds = host.state.corp.hq.filter(
    (cardId) => !retainedSet.has(cardId),
  );
  host.callbacks.spendCorpCredits(cost);
  discardedIds.forEach(host.zones.discardCorpHqCard);
  delete host.state.pendingChoice;
  const payload = {
    v1922RunnerEventAbility: "successful_hq_run_corp_pay_to_retain_hq",
    hiddenZoneBarrier: true,
    hiddenZoneAction: "successful_hq_run_corp_pay_to_retain_hq",
    retainedCount: retainedIds.length,
    discardedCount: discardedIds.length,
    paidCredits: cost,
    corpCreditsAfter: host.state.corp.credits,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return {
    handled: true,
    stateChanged: true,
    retainedCount: retainedIds.length,
    discardedCount: discardedIds.length,
    paidCredits: cost,
    resolvedPayload: payload,
  };
}

function resolveRunnerGripTrashForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  if (!choice)
    throw new Error(
      "Für V1.9.22 ist keine Auswahl zum Trashen von Handkarten offen.",
    );
  const parameters = runnerGripTrashChoiceParameters(choice);
  const selectedIds = selectedChoiceCardIds(choice, requirePlayerAction(host));
  if (selectedIds.length > parameters.max)
    throw new Error("Es wurden zu viele Handkarten ausgewählt.");
  const selectedSet = new Set(selectedIds);
  if (
    selectedSet.size !== selectedIds.length ||
    selectedIds.some((cardId) => !host.state.runner.grip.includes(cardId))
  )
    throw new Error("Die Auswahl enthält ungültige Handkarten.");
  for (const cardId of selectedIds) moveRunnerGripCardToHeap(host, cardId);
  const gainedCredits = selectedIds.length * parameters.gainPerTrashed;
  if (gainedCredits > 0) host.callbacks.gainRunnerCredits(gainedCredits);
  delete host.state.pendingChoice;
  const payload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: parameters.hiddenZoneAction,
    trashedCount: selectedIds.length,
    gainedCredits,
    runnerCreditsAfter: host.state.runner.credits,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return {
    handled: true,
    stateChanged: true,
    trashedCardIds: selectedIds,
    gainedCredits,
    resolvedPayload: payload,
  };
}

function resolveRunnerInstalledTrashForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  if (!choice)
    throw new Error("Es ist keine V1.9.22-Installed-Trash-Choice offen.");
  const parameters = runnerInstalledTrashChoiceParameters(choice);
  const selectedIds = selectedChoiceCardIds(choice, requirePlayerAction(host));
  if (selectedIds.length < parameters.min)
    throw new Error("Es wurden zu wenige installierte Karten ausgewaehlt.");
  const installed = runnerInstalledCardIds(host);
  const selectedSet = new Set(selectedIds);
  if (
    selectedSet.size !== selectedIds.length ||
    selectedIds.some((cardId) => !installed.includes(cardId))
  )
    throw new Error("Die Installed-Auswahl enthaelt ungueltige Karten.");
  for (const cardId of selectedIds) moveRunnerInstalledCardToHeap(host, cardId);
  const actuallyTrashed = selectedIds.filter(
    (id) => !host.state.runner.grip.includes(id),
  );
  const gainedCredits = actuallyTrashed.length * parameters.gainPerTrashed;
  if (gainedCredits > 0) host.callbacks.gainRunnerCredits(gainedCredits);
  delete host.state.pendingChoice;
  const payload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: parameters.hiddenZoneAction,
    trashedCount: actuallyTrashed.length,
    gainedCredits,
    runnerCreditsAfter: host.state.runner.credits,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return {
    handled: true,
    stateChanged: true,
    trashedCardIds: actuallyTrashed,
    gainedCredits,
    resolvedPayload: payload,
  };
}

function resolveInstalledResourceTrashForCreditsChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  const bindings = readChoiceBindings(
    choice?.source,
    "runner.installed_resource_trash_for_credits",
  );
  if (!choice || !bindings)
    throw new Error("Es ist keine Ressourcen-Trash-fuer-Credits-Choice offen.");
  const sourceResourceId = bindings.sourceCardId;
  if (
    !sourceResourceId ||
    !host.state.runner.rig.resources.includes(sourceResourceId)
  )
    throw new Error("Die ausloesende Ressource ist nicht mehr installiert.");
  const sourceDefinition = host.cards.definitionFor(sourceResourceId);
  const gainCredits =
    host.cards.installedResourceTrashCreditGain(sourceResourceId);
  const selectedId =
    selectedChoiceIds(requirePlayerAction(host).selectedChoices)[0] ?? "pass";
  if (selectedId !== "pass") {
    const option = choice.options.find(
      (candidate) => candidate.id === selectedId,
    );
    const cardId = typeof option?.value === "string" ? option.value : "";
    if (!cardId) throw new Error("Die gewaehlte Karte ist ungueltig.");
    if (cardId === sourceResourceId)
      throw new Error(
        "Die ausloesende Ressource kann sich nicht selbst trashen.",
      );
    if (!runnerInstalledCardIds(host).includes(cardId))
      throw new Error("Die gewaehlte Karte ist nicht mehr installiert.");
    const trashedDefinition = host.cards.definitionFor(cardId);
    host.zones.trashRunnerInstalledCardToHeap(cardId);
    host.callbacks.gainRunnerCredits(gainCredits);
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      installedResourceTrashForCreditsTriggered: true,
      trashForCreditsSourceCardId: sourceResourceId,
      sourceDefinitionId: sourceDefinition.id,
      trashedCardId: cardId,
      trashedCardDefinitionId: trashedDefinition.id,
      trashedCardTitle: trashedDefinition.title,
      creditsGained: gainCredits,
      gainedCredits: gainCredits,
    };
    delete host.state.pendingChoice;
    return {
      handled: true,
      stateChanged: true,
      trashedCardIds: [cardId],
      gainedCredits: gainCredits,
    };
  }
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    installedResourceTrashForCreditsTriggered: false,
    trashForCreditsSourceCardId: sourceResourceId,
    sourceDefinitionId: sourceDefinition.id,
  };
  delete host.state.pendingChoice;
  return { handled: true, stateChanged: false };
}

function resolveSecretSpendGuessThenTargetedBypassRunChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): HiddenZoneNonSearchChoiceHandlerResult {
  const choice = host.state.pendingChoice;
  const sourceCardId = readChoiceBindings(
    choice?.source,
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide",
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess",
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target",
  )?.sourceCardId;
  if (!choice || !sourceCardId)
    throw new Error("Es ist keine Secret-Spend-Guess-Choice offen.");
  const sourceDefinitionId = host.cards.definitionFor(sourceCardId).id;
  const playerAction = requirePlayerAction(host);
  if (
    isChoiceSourceOf(
      choice.source,
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide",
    )
  ) {
    const hiddenAmount = selectedBidAmount(choice, playerAction);
    if (hiddenAmount < 2 || hiddenAmount > host.state.runner.credits)
      throw new Error("Der Secret-Spend-Guess-Betrag ist nicht legal.");
    host.state.secretSpendGuessRunSecret = {
      sourceCardId,
      hiddenAmount,
    };
    host.state.pendingChoice = secretSpendGuessChoice(host, sourceCardId);
    host.state.activeSide = "corp";
    const payload = {
      sourceDefinitionId,
      secretSpendGuessRunStep: "runner_hidden_amount_selected",
      hiddenZoneBarrier: true,
    };
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      ...payload,
    };
    return { handled: true, stateChanged: true, resolvedPayload: payload };
  }
  if (
    isChoiceSourceOf(
      choice.source,
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess",
    )
  ) {
    const secret = host.state.secretSpendGuessRunSecret;
    if (!secret || secret.sourceCardId !== sourceCardId)
      throw new Error(
        "Die Secret-Spend-Guess-Choice hat keinen geheimen Betrag.",
      );
    const guess = selectedBidAmount(choice, playerAction);
    const correct = guess === secret.hiddenAmount;
    if (correct) {
      host.state.runner.credits = Math.max(
        0,
        host.state.runner.credits - secret.hiddenAmount,
      );
      delete host.state.secretSpendGuessRunSecret;
      delete host.state.pendingChoice;
      host.state.activeSide = "runner";
      const payload = {
        sourceDefinitionId,
        secretSpendGuessRunGuessCorrect: true,
        secretHiddenAmountRevealed: secret.hiddenAmount,
        secretGuessAmount: guess,
        runnerCreditsAfter: host.state.runner.credits,
        hiddenZoneBarrier: true,
      };
      host.legalAction.payload = {
        ...(host.legalAction.payload ?? {}),
        ...payload,
      };
      return {
        handled: true,
        stateChanged: true,
        paidCredits: secret.hiddenAmount,
      };
    }
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      sourceDefinitionId,
      secretSpendGuessRunGuessCorrect: false,
      secretHiddenAmountRevealed: secret.hiddenAmount,
      secretGuessAmount: guess,
      hiddenZoneBarrier: true,
    };
    startSecretSpendGuessTargetedBypassRunTargetChoice(host, sourceCardId);
    return { handled: true, stateChanged: true };
  }
  if (
    isChoiceSourceOf(
      choice.source,
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target",
    )
  ) {
    const selectedId = selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    const option = choice.options.find(
      (candidate) => candidate.id === selectedId,
    );
    const value = typeof option?.value === "string" ? option.value : "";
    const [serverId = "", iceId = ""] = value.split("|") as [
      Exclude<ServerId, "new_remote">,
      CardInstanceId,
    ];
    const server = host.servers.mustServer(serverId);
    const position = option?.metadata?.targetIcePosition;
    if (
      option?.metadata?.targetServerId !== serverId ||
      typeof position !== "number" ||
      !Number.isSafeInteger(position) ||
      position < 0 ||
      server.ice[position] !== iceId
    )
      throw new Error(
        "Das Secret-Spend-Guess-ICE-Ziel ist nicht mehr installiert.",
      );
    delete host.state.secretSpendGuessRunSecret;
    delete host.state.pendingChoice;
    const payload = {
      sourceDefinitionId,
      secretSpendGuessRunGuessCorrect: false,
      autoPassChosenIce: true,
      secretSpendGuessRun: true,
      hiddenZoneBarrier: true,
      serverId,
      chosenIcePosition: server.ice.indexOf(iceId),
    };
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      ...payload,
    };
    host.callbacks.startRunWithAutoPass(server.id, iceId);
    return {
      handled: true,
      stateChanged: true,
      selectedTargetId: `${server.id}|${iceId}`,
      resolvedPayload: payload,
    };
  }
  throw new Error("Unbekannte Secret-Spend-Guess-Choice.");
}

function startSecretSpendGuessTargetedBypassRunTargetChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
): void {
  const slots = installedIceSlots(host);
  if (slots.length === 0) {
    delete host.state.secretSpendGuessRunSecret;
    delete host.state.pendingChoice;
    host.state.activeSide = "runner";
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
      secretSpendGuessRunGuessCorrect: false,
      secretSpendGuessRunNoIceTarget: true,
      hiddenZoneBarrier: true,
    };
    return;
  }
  host.state.pendingChoice = {
    choiceId: `secret_spend_guess_then_targeted_bypass_run_target_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource(
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target",
      { sourceCardId, stateVersion: host.state.stateVersion + 1 },
    ),
    prompt: "Fort und ICE fuer Auto-Pass waehlen.",
    kind: "select_cards",
    options: slots.map((slot) => {
      const fallback = `${host.servers.publicServerLabel(slot.serverId) ?? slot.serverId} ICE ${slot.index + 1}`;
      const labels = host.servers.iceChoiceLabelForSide(
        slot.cardId,
        "runner",
        fallback,
      );
      return {
        id: `ice_${slot.serverId}.${slot.index.toString(36)}`,
        label:
          labels.label === fallback
            ? fallback
            : `${labels.label} (${fallback})`,
        publicLabel: fallback,
        value: `${slot.serverId}|${slot.cardId}`,
        metadata: {
          targetServerId: slot.serverId,
          targetIcePosition: slot.index,
        },
      };
    }),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.state.activeSide = "runner";
}

function secretSpendGuessChoice(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
): ChoiceRequest {
  const maxAmount = Math.max(2, Math.floor(host.state.runner.credits));
  return {
    choiceId: `secret_spend_guess_then_targeted_bypass_run_guess_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource(
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess",
      { sourceCardId, stateVersion: host.state.stateVersion + 1 },
    ),
    prompt: "Versteckte Credits raten.",
    kind: "bid_amount",
    options: Array.from({ length: maxAmount - 1 }, (_, index) => {
      const amount = index + 2;
      return {
        id: `guess_${amount}`,
        label: `${amount}`,
        publicLabel: "Geratene Credits",
        value: amount,
      };
    }),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

function runnerGripTrashChoiceParameters(choice: ChoiceRequest): {
  max: number;
  gainPerTrashed: number;
  hiddenZoneAction: string;
} {
  if (isChoiceSourceOf(choice.source, "p3_47.runner_grip_trash_for_credits")) {
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "p3_47.runner_grip_trash_for_credits",
    );
    if (bindings?.stateVersion !== choice.stateVersion)
      throw new Error(INVALID_RUNNER_GRIP_TRASH_CHOICE_SOURCE);
    const { max, gainPerTrashed } = bindings;
    if (max <= 0 || gainPerTrashed <= 0)
      throw new Error(INVALID_RUNNER_GRIP_TRASH_CHOICE_SOURCE);
    return {
      max,
      gainPerTrashed,
      hiddenZoneAction: "p3_47_runner_grip_trash_for_credits",
    };
  }
  return {
    max: 5,
    gainPerTrashed: 2,
    hiddenZoneAction: "v1922_runner_grip_trash_gain_credits",
  };
}

function runnerInstalledTrashChoiceParameters(choice: ChoiceRequest): {
  min: number;
  gainPerTrashed: number;
  hiddenZoneAction: string;
} {
  if (
    isChoiceSourceOf(choice.source, "p3_47.runner_installed_trash_for_credits")
  ) {
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "p3_47.runner_installed_trash_for_credits",
    );
    if (bindings?.stateVersion !== choice.stateVersion)
      throw new Error(INVALID_RUNNER_INSTALLED_TRASH_CHOICE_SOURCE);
    const { min, gainPerTrashed } = bindings;
    if ((min !== 0 && min !== 1) || gainPerTrashed <= 0)
      throw new Error(INVALID_RUNNER_INSTALLED_TRASH_CHOICE_SOURCE);
    return {
      min,
      gainPerTrashed,
      hiddenZoneAction: "p3_47_runner_installed_trash_for_credits",
    };
  }
  return {
    min: 0,
    gainPerTrashed: 3,
    hiddenZoneAction: "v1922_runner_installed_trash_gain_credits",
  };
}

function assertPositiveSafeInteger(value: number, errorCode: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(errorCode);
}

function moveRunnerGripCardToHeap(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  cardId: CardInstanceId,
): void {
  trashRunnerGripCardToHeap(host.state, cardId, (id) =>
    host.zones.removeFromAllZones(id),
  );
}

function moveRunnerInstalledCardToHeap(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  cardId: CardInstanceId,
): void {
  if (runnerHardwareTrashReplacement(host.state, cardId)) {
    host.zones.trashRunnerInstalledCardToHeap(cardId);
    return;
  }
  host.zones.removeFromAllZones(cardId);
  host.state.runner.heap.push(cardId);
  host.state.cardInstances[cardId] = {
    ...host.cards.mustInstance(cardId),
    faceup: true,
    zone: { side: "runner", zone: "heap" },
  };
}

function runnerInstalledCardIds(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): CardInstanceId[] {
  return [
    ...host.state.runner.rig.programs,
    ...host.state.runner.rig.hardware,
    ...host.state.runner.rig.resources,
  ];
}

function installedIceSlots(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): NonSearchInstalledIceSlot[] {
  const slots: NonSearchInstalledIceSlot[] = [];
  for (const server of host.state.corp.servers) {
    for (let index = 0; index < server.ice.length; index += 1) {
      slots.push({
        server,
        serverId: server.id,
        index,
        cardId: server.ice[index]!,
      });
    }
  }
  return slots;
}

function isCorpArchivesToHqSource(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: string,
): sourceCardId is CardInstanceId {
  if (!sourceCardId) return false;
  return host.cards.hasCorpUtilityKind(sourceCardId, "corp_archives_to_hq");
}

function corpArchivesToHqUtility(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  sourceCardId: CardInstanceId,
): CorpArchivesToHqUtility | undefined {
  const utility = host.cards.corpUtilityForCard?.(sourceCardId);
  return utility?.kind === "corp_archives_to_hq" ? utility : undefined;
}

function corpArchivesToHqFilterMatches(
  host: HiddenZoneNonSearchChoiceHandlerHost,
  cardId: CardInstanceId,
  utility: CorpArchivesToHqUtility | undefined,
): boolean {
  return (
    !utility?.filter ||
    host.cards.definitionFor(cardId).type === utility.filter.cardType
  );
}

function selectedChoiceCardIds(
  choice: ChoiceRequest,
  playerAction: PlayerAction,
): CardInstanceId[] {
  return selectedChoiceIds(playerAction.selectedChoices).map((optionId) => {
    const option = choice.options.find(
      (candidate) => candidate.id === optionId,
    );
    if (typeof option?.value !== "string")
      throw new Error("Die gewaehlte Kartenoption ist ungueltig.");
    return option.value;
  });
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

function requirePlayerAction(
  host: HiddenZoneNonSearchChoiceHandlerHost,
): PlayerAction {
  if (!host.playerAction) throw new Error("PlayerAction fehlt fuer Choice.");
  return host.playerAction;
}
