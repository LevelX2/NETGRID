import { quoteCorpRootInstallRezCredits } from "../payment/corp-rez-cost";
import { requiresFortReplacementRezWindow } from "../turn/root-rez-timing";
import type {
  CardInstanceId,
  ChoiceRequest,
  CorpArchivesRootInstallQuote,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { definitionFor } from "../state/card-server-lookup";
import { nextCanonicalRemoteServerId } from "../state/remote-server-id";
import { corpNewDataFortCreationLocked } from "../turn/corp-data-fort-lock";
import { buildCorpRootRezAction } from "../turn/corp-root-rez-action";
import { quoteCorpRootRezCost } from "../payment";
import { projectArchivesRootPostInstallRezCost } from "../payment/archives-root-post-install-rez-quote";
import { installedRootRezCreditOutcomeFacts } from "../payment/root-rez-credit-outcome";
import { selectedChoiceIds } from "../choices/choice-validation";
import { rezCard, type RezCardHost } from "../rez/rez-card";
import {
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "./install-card";

export type CorpArchivesRootInstallOption = Pick<
  CorpArchivesRootInstallQuote,
  | "targetCardInstanceId"
  | "targetDefinitionId"
  | "targetServerId"
  | "normalInstallCredits"
  | "mandatoryRezOnInstall"
  | "normalRezCostQuote"
  | "normalRezCreditOutcome"
>;

/** Pure enumeration through the same root/unique/fort/payment predicates as normal installation. */
export function corpArchivesRootInstallOptions(
  host: InstallCardHost,
): CorpArchivesRootInstallOption[] {
  const { state } = host;
  const options: CorpArchivesRootInstallOption[] = [];
  const nextId = nextCanonicalRemoteServerId(state.corp.servers);
  const nextServer: CorpServer | undefined =
    nextId && !corpNewDataFortCreationLocked(state)
      ? { id: nextId, label: "Neuer Remote", kind: "remote", ice: [], root: [] }
      : undefined;
  for (const cardId of state.corp.archives) {
    const instance = state.cardInstances[cardId];
    if (
      !instance ||
      instance.owner !== "corp" ||
      instance.controller !== "corp" ||
      !instance.faceup ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "archives"
    )
      continue;
    const definition = host.cards.definitionFor(cardId);
    if (definition.type !== "asset" && definition.type !== "upgrade") continue;

    const mandatoryRezOnInstall =
      host.servers.rootInstallRezzesOnInstall(definition);
    for (const server of [
      ...state.corp.servers,
      ...(nextServer ? [nextServer] : []),
    ]) {
      const normalInstallCredits = mandatoryRezOnInstall
        ? quoteCorpRootInstallRezCredits(
            state,
            cardId,
            server === nextServer ? "new_remote" : server.id,
          )
        : 0;
      if (
        !Number.isSafeInteger(normalInstallCredits) ||
        normalInstallCredits < 0 ||
        state.corp.credits < normalInstallCredits
      )
        continue;
      if (!host.servers.canInstallCorpRootCardInServer(definition, server))
        continue;
      options.push({
        targetCardInstanceId: cardId,
        targetDefinitionId: definition.id,
        targetServerId: server === nextServer ? "new_remote" : server.id,
        normalInstallCredits,
        mandatoryRezOnInstall,
        ...projectArchivesRootPostInstallRezCost(
          state,
          cardId,
          server === nextServer ? "new_remote" : server.id,
          mandatoryRezOnInstall,
        ),
      });
    }
  }
  return options;
}

export function assertCorpArchivesRootInstallQuote(
  host: InstallCardHost,
  action: LegalAction,
): CorpArchivesRootInstallQuote {
  const quote = action.corpArchivesRootInstallQuote;
  if (
    !quote ||
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== host.state.timingPoint ||
    host.state.phase !== "corp_action_phase" ||
    host.state.timingPoint !== "corp_action.main" ||
    host.state.activeSide !== "corp" ||
    host.state.run ||
    quote.schemaVersion !== "corp-archives-root-install-v1" ||
    quote.actionId !== action.actionId ||
    quote.sourceCardInstanceId !== action.source ||
    action.abilityRef?.sourceCardInstanceId !== quote.sourceCardInstanceId ||
    quote.sourceCapabilityKey !==
      action.payload?.cardImplementationAbilityKey ||
    quote.expiresAtStateVersion !== host.state.stateVersion ||
    action.payload?.cardId !== action.source ||
    action.payload.targetCardId !== quote.targetCardInstanceId ||
    action.payload.serverId !== quote.targetServerId
  )
    throw new Error(
      "ARCHIVES_INSTALL_QUOTE_BINDING: Die Quellen- oder Zielbindung ist ungültig.",
    );
  const source = host.state.cardInstances[quote.sourceCardInstanceId];
  if (
    !source ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "scoreArea" ||
    !host.state.corp.scoreArea.includes(source.instanceId) ||
    !activatedAbilityBindingsForDefinition(
      host.cards.definitionFor(source.instanceId),
    ).some(
      (binding) =>
        binding.capabilityKey === quote.sourceCapabilityKey &&
        binding.sourceAbilityId === action.abilityRef?.sourceAbilityId &&
        binding.ability.kind === "activated" &&
        binding.ability.timing === "corp_main" &&
        binding.ability.effects.length === 1 &&
        binding.ability.effects[0]?.kind ===
          "install_corp_root_from_faceup_archives",
    )
  )
    throw new Error(
      "ARCHIVES_INSTALL_QUOTE_BINDING: Die eigene gewertete Quelle fehlt.",
    );
  const current = corpArchivesRootInstallOptions(host).find(
    (option) =>
      option.targetCardInstanceId === quote.targetCardInstanceId &&
      option.targetServerId === quote.targetServerId,
  );
  if (
    !current ||
    current.targetDefinitionId !== quote.targetDefinitionId ||
    current.normalInstallCredits !== quote.normalInstallCredits ||
    current.mandatoryRezOnInstall !== quote.mandatoryRezOnInstall ||
    JSON.stringify(current.normalRezCostQuote) !==
      JSON.stringify(quote.normalRezCostQuote) ||
    JSON.stringify(current.normalRezCreditOutcome) !==
      JSON.stringify(quote.normalRezCreditOutcome)
  )
    throw new Error(
      "ARCHIVES_INSTALL_TARGET_DRIFT: Das normale Installationsprofil ist nicht mehr legal.",
    );
  return quote;
}

/** Called after the activation's own click/counter payment; never charges a second click. */
export function installCorpRootFromFaceupArchives(
  host: InstallCardHost,
  action: LegalAction,
): { publicPayload: Record<string, string | number | boolean> } {
  const quote = assertCorpArchivesRootInstallQuote(host, action);
  const installedServer = installCorpRootCardFromEffect(
    host,
    action,
    quote.targetCardInstanceId,
    quote.targetServerId,
  );
  const target = host.state.cardInstances[quote.targetCardInstanceId];
  const installedServerId =
    target?.zone.side === "corp" && target.zone.zone === "serverRoot"
      ? target.zone.serverId
      : undefined;
  // Install lifecycle (including legal trash triggers) runs before the optional rez.
  if (
    target?.owner === "corp" &&
    target.controller === "corp" &&
    !target.rezzed &&
    target.zone.side === "corp" &&
    target.zone.zone === "serverRoot" &&
    host.state.corp.servers
      .find((server) => server.id === installedServerId)
      ?.root.includes(target.instanceId)
  ) {
    const continuation: Extract<
      import("@netgrid/shared").ChoiceContinuation,
      { family: "corp_archives_root_install_rez" }
    > = {
      family: "corp_archives_root_install_rez",
      originActionId: action.actionId,
      sourceCardInstanceId: quote.sourceCardInstanceId,
      sourceCardDefinitionId: definitionFor(
        host.state,
        quote.sourceCardInstanceId,
      ).id,
      sourceCapabilityKey: quote.sourceCapabilityKey,
      targetCardInstanceId: target.instanceId,
      targetCardDefinitionId: target.definitionId,
      targetServerId: target.zone.serverId,
      createdAtStateVersion: host.state.stateVersion + 1,
    };
    openCorpArchivesRootRezChoice(host.state, continuation);
  }
  return {
    publicPayload: {
      archivesRootInstalled: true,
      sourceDefinitionId: definitionFor(host.state, quote.sourceCardInstanceId)
        .id,
      targetCardDefinitionId: quote.targetDefinitionId,
      targetCardInstanceId: quote.targetCardInstanceId,
      serverId: installedServer.id,
      serverLabel: installedServer.label,
      installCreditsPaid: quote.normalInstallCredits,
    },
  };
}

/** A private mandatory install selection preserves the exact original paid
 * installation, rather than pretending to be a second activated ability. */
export function archivesRootRezOriginMatches(
  state: GameState,
  action: LegalAction,
  continuation: Extract<
    import("@netgrid/shared").ChoiceContinuation,
    { family: "corp_archives_root_install_rez" }
  >,
): boolean {
  return (
    action.actionId === continuation.originActionId &&
    action.type === "activated_card_ability" &&
    action.side === "corp" &&
    action.source === continuation.sourceCardInstanceId &&
    action.payload?.targetCardId === continuation.targetCardInstanceId &&
    action.payload.cardImplementationAbilityKey ===
      continuation.sourceCapabilityKey
  );
}

/** Requote the optional rez after all mandatory install selections have finished. */
export function openCorpArchivesRootRezChoice(
  state: GameState,
  continuation: Extract<
    import("@netgrid/shared").ChoiceContinuation,
    { family: "corp_archives_root_install_rez" }
  >,
): void {
  if (state.pendingChoice) throw Error("ARCHIVES_INSTALL_NESTED_CHOICE");
  const target = state.cardInstances[continuation.targetCardInstanceId];
  if (
    !target ||
    target.definitionId !== continuation.targetCardDefinitionId ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverRoot" ||
    target.zone.serverId !== continuation.targetServerId
  )
    throw Error("ARCHIVES_INSTALL_REZ_TARGET_DRIFT");
  const rezQuote = quoteCorpRootRezCost(state, target.instanceId);
  const creditOutcome = installedRootRezCreditOutcomeFacts(
    state,
    target.instanceId,
    rezQuote.finalCredits,
  );
  state.pendingChoice = {
    choiceId: `corp.archives_root_rez:${continuation.originActionId}:${state.stateVersion + 1}`,
    source: "corp.archives_root_install_rez",
    presentationKey: "corp_archives_root_rez",
    side: "corp",
    kind: "select_option",
    sourceCardInstanceId: continuation.sourceCardInstanceId,
    sourceCardDefinitionId: continuation.sourceCardDefinitionId,
    continuation: {
      ...continuation,
      createdAtStateVersion: state.stateVersion + 1,
    },
    prompt: "Die gerade installierte Karte zu normalen Kosten rezzen?",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "private_to_side",
    options: [
      ...(rezQuote.canPay && !requiresFortReplacementRezWindow(target.definitionId)
        ? [
            {
              id: "rez",
              label: "Zu normalen Kosten rezzen",
              value: "rez",
              metadata: {
                cardTitle: definitionFor(state, target.instanceId).title,
                creditCost: rezQuote.finalCredits,
                targetCardInstanceId: target.instanceId,
                targetServerId: target.zone.serverId,
              },
              corpArchivesRootRezQuote: {
                targetCardId: target.instanceId,
                targetDefinitionId: target.definitionId,
                targetServerId: target.zone.serverId,
                expiresAtStateVersion: state.stateVersion + 1,
                regularCreditsAvailable: state.corp.credits,
                costs: structuredClone(rezQuote.costs),
                costPayload: { ...rezQuote.publicPayload },
                ...(creditOutcome ? { creditOutcome } : {}),
              },
            },
          ]
        : []),
      { id: "decline", label: "Ungerezzt lassen", value: "decline" },
    ],
  };
}

/** Unique resolves before this optional rez. Requote the actual surviving target. */
export function resumeCorpArchivesRootRezAfterUnique(
  state: GameState,
  choice: ChoiceRequest,
  originAction: LegalAction,
  trashedIds: readonly CardInstanceId[],
): void {
  const continuation = choice.continuation;
  if (
    choice.source !== "corp.archives_root_install_rez" ||
    continuation?.family !== "corp_archives_root_install_rez" ||
    !archivesRootRezOriginMatches(state, originAction, continuation)
  )
    throw Error("ARCHIVES_UNIQUE_CONTINUATION_BINDING_INVALID");
  // Its installation succeeded, then Unique legally trashed this exact copy.
  if (trashedIds.includes(continuation.targetCardInstanceId)) return;
  openCorpArchivesRootRezChoice(state, continuation);
}

export type CorpArchivesRootRezHost = {
  state: GameState;
  rez: RezCardHost;
  resolveRootRez: (cardId: CardInstanceId, action: LegalAction) => void;
};

/** Revalidates the exact source, installed target, quote, selection and normal rez owner. */
export function resolveCorpArchivesRootRezChoice(
  host: CorpArchivesRootRezHost,
  action: LegalAction,
  playerAction: PlayerAction,
): boolean {
  const { state } = host;
  const choice = state.pendingChoice;
  if (choice?.source !== "corp.archives_root_install_rez") return false;
  const continuation = choice.continuation;
  if (
    continuation?.family !== "corp_archives_root_install_rez" ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    continuation.createdAtStateVersion !== state.stateVersion ||
    state.phase !== "corp_action_phase" ||
    state.timingPoint !== "corp_action.main" ||
    state.activeSide !== "corp" ||
    state.run
  )
    throw new Error("ARCHIVES_REZ_CONTINUATION: Die Fortsetzung ist ungültig.");
  const source = state.cardInstances[continuation.sourceCardInstanceId];
  const target = state.cardInstances[continuation.targetCardInstanceId];
  if (
    !source ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.definitionId !== continuation.sourceCardDefinitionId ||
    !state.corp.scoreArea.includes(source.instanceId) ||
    !activatedAbilityBindingsForDefinition(
      definitionFor(state, source.instanceId),
    ).some(
      (binding) =>
        binding.capabilityKey === continuation.sourceCapabilityKey &&
        binding.ability.timing === "corp_main" &&
        binding.ability.effects.some(
          (effect) => effect.kind === "install_corp_root_from_faceup_archives",
        ),
    ) ||
    !target ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    target.rezzed ||
    target.definitionId !== continuation.targetCardDefinitionId ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverRoot" ||
    target.zone.serverId !== continuation.targetServerId ||
    !state.corp.servers
      .find((server) => server.id === continuation.targetServerId)
      ?.root.includes(target.instanceId)
  )
    throw new Error(
      "ARCHIVES_REZ_SOURCE_TARGET_DRIFT: Quelle oder Installationsziel hat sich geändert.",
    );
  const selections = selectedChoiceIds(playerAction.selectedChoices);
  if (
    selections.length !== 1 ||
    playerAction.selectedChoices?.choiceId !== choice.choiceId
  )
    throw new Error("ARCHIVES_REZ_SELECTION: Die Auswahl ist ungültig.");
  const selected = choice.options.find((option) => option.id === selections[0]);
  if (!selected || selected.selectable === false)
    throw new Error("ARCHIVES_REZ_SELECTION: Die Option fehlt.");
  if (selected.id === "decline") {
    delete state.pendingChoice;
    return true;
  }
  const bound = selected.corpArchivesRootRezQuote;
  const current = quoteCorpRootRezCost(state, target.instanceId);
  const outcome = installedRootRezCreditOutcomeFacts(
    state,
    target.instanceId,
    current.finalCredits,
  );
  if (
    selected.id !== "rez" ||
    !bound ||
    bound.targetCardId !== target.instanceId ||
    bound.targetDefinitionId !== target.definitionId ||
    bound.targetServerId !== continuation.targetServerId ||
    bound.expiresAtStateVersion !== state.stateVersion ||
    bound.regularCreditsAvailable !== state.corp.credits ||
    !current.canPay ||
    JSON.stringify(bound.costs) !== JSON.stringify(current.costs) ||
    JSON.stringify(bound.costPayload) !==
      JSON.stringify(current.publicPayload) ||
    JSON.stringify(bound.creditOutcome) !== JSON.stringify(outcome)
  )
    throw new Error(
      "ARCHIVES_REZ_QUOTE_DRIFT: Die normalen Rezkosten sind nicht mehr gebunden.",
    );
  const rezAction = buildCorpRootRezAction(
    state,
    target.instanceId,
    "Installierte Karte rezzen",
  );
  if (!rezAction)
    throw new Error(
      "ARCHIVES_REZ_UNPAYABLE: Die normalen Rezkosten sind nicht bezahlbar.",
    );
  delete state.pendingChoice;
  rezCard(host.rez, target.instanceId, true, rezAction, {
    runContinuation: "none",
    originAction: action,
  });
  host.resolveRootRez(target.instanceId, rezAction);
  action.payload = {
    ...action.payload,
    ...rezAction.payload,
    archivesInstalledCardRezzed: true,
  };
  if (rezAction.resolvedEffects)
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...rezAction.resolvedEffects,
    ];
  return true;
}
