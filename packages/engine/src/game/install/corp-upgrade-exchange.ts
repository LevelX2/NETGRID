import { quoteCorpRootInstallRezCredits } from "../payment/corp-rez-cost";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardDefinition,
  type CardInstanceId,
  type ChoiceOption,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { shuffleStateIds } from "../state/draw-random";
import { cleanupEmptyRemotes } from "../state/zone-mutation";
import { fixedPlayCostCredits } from "../payment/play-cost";
import {
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "./install-card";
type OperationActionBuilder = (
  state: GameState,
  side: "corp",
  type: "play_operation",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

export const UPGRADE_EXCHANGE_SOURCE = "corp.exchange_rezzed_upgrade_from_rd";
type Sequence = NonNullable<GameState["corpUpgradeExchange"]>;
export type UpgradeExchangeHostFactory = (state: GameState) => InstallCardHost;

export function upgradeExchangePredecessors(
  state: GameState,
): CardInstanceId[] {
  return state.corp.servers.flatMap((server) =>
    server.root.filter((id) => {
      const card = state.cardInstances[id],
        definition = definitionFor(state, id);
      return (
        card?.owner === "corp" &&
        card.controller === "corp" &&
        card.rezzed &&
        card.zone.side === "corp" &&
        card.zone.zone === "serverRoot" &&
        card.zone.serverId === server.id &&
        definition.type === "upgrade" &&
        definition.subtypes.length > 0
      );
    }),
  );
}

export function upgradeExchangeOperationActions(
  state: GameState,
  build: OperationActionBuilder,
  sourceId: CardInstanceId,
  definition: CardDefinition,
): LegalAction[] {
  const capability = engineCardByDefinitionId(definition.id)?.engine
    .corpUtility;
  if (capability?.kind !== "exchange_rezzed_upgrade_from_rd")
    throw Error("upgrade_exchange_capability_missing");
  return upgradeExchangePredecessors(state).map((id) => {
    const server = state.corp.servers.find((s) => s.root.includes(id))!;
    const action = build(
      state,
      "corp",
      "play_operation",
      "Upgrade austauschen",
      sourceId,
      [{ clicks: 1, credits: fixedPlayCostCredits(definition) }],
      {
        cardId: sourceId,
        targetCardId: id,
        targetServerId: server.id,
        upgradeExchangePredecessorDefinitionId: definitionFor(state, id).id,
        corpUtilityAbility: capability.kind,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: capability.capabilityKey,
        cardImplementationAbilityId: canonicalCapabilityId(
          definition.id,
          capability.capabilityKey,
        ),
      },
    );
    action.abilityRef = {
      sourceCardInstanceId: sourceId,
      sourceAbilityId: canonicalCapabilityId(
        definition.id,
        capability.capabilityKey,
      ),
    };
    return action;
  });
}

function requireSequence(state: GameState): Sequence {
  const s = state.corpUpgradeExchange;
  if (
    !s ||
    engineCardByDefinitionId(s.sourceDefinitionId)?.engine.corpUtility?.kind !==
      "exchange_rezzed_upgrade_from_rd" ||
    state.cardInstances[s.sourceId]?.definitionId !== s.sourceDefinitionId ||
    !state.corp.archives.includes(s.sourceId)
  )
    throw Error("upgrade_exchange_source_binding_invalid");
  return s;
}

function report(action: LegalAction, s: Sequence, status: string): void {
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "upgrade_exchange",
    upgradeExchangeSourceDefinitionId: s.sourceDefinitionId,
    upgradeExchangePredecessorDefinitionId: s.predecessorDefinitionId,
    upgradeExchangeServerId: s.serverId,
    upgradeExchangeStatus: status,
    upgradeExchangeCreditsPaid: s.creditsPaid,
    ...(s.replacementRezzed !== undefined
      ? { upgradeExchangeRezzed: s.replacementRezzed }
      : {}),
  };
}

function interrupted(state: GameState): boolean {
  return !!(
    state.pendingChoice ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow
  );
}

/** Shared predecessor transition for offer pricing, preparation and execution. */
function removePredecessor(host: InstallCardHost, action: LegalAction): void {
  const s = requireSequence(host.state);
  if (
    !upgradeExchangePredecessors(host.state).includes(s.predecessorId) ||
    definitionFor(host.state, s.predecessorId).id !==
      s.predecessorDefinitionId ||
    !host.state.corp.servers
      .find((f) => f.id === s.serverId)
      ?.root.includes(s.predecessorId)
  )
    throw Error("upgrade_exchange_predecessor_drift");
  s.stage = "install";
  host.zones.trashCorpInstalledCardToArchives(s.predecessorId, action);
}

/** Price only after the actual leave transition, including hosted cards and lost modifiers. */
export function upgradeExchangeOptions(
  state: GameState,
  action: LegalAction,
  hostForState: UpgradeExchangeHostFactory,
): ChoiceOption[] {
  const s = requireSequence(state);
  if (s.stage !== "search")
    throw Error("upgrade_exchange_search_stage_invalid");
  const predecessor = definitionFor(state, s.predecessorId);
  const projected = cloneGameStateForAction(state);
  delete projected.pendingChoice;
  const host = hostForState(projected);
  removePredecessor(host, structuredClone(action));
  // Existing shared-subtype upgrades have no ambiguous leave choices.
  // Never claim affordability through an unresolved leave response.
  if (interrupted(projected) || projected.winner)
    throw Error("upgrade_exchange_leave_projection_unresolved");
  const server = projected.corp.servers.find((f) => f.id === s.serverId);
  if (!server) throw Error("upgrade_exchange_fort_lost");
  return [...state.corp.rd].sort().flatMap((id) => {
    const instance = state.cardInstances[id],
      definition = definitionFor(state, id);
    if (
      instance?.owner !== "corp" ||
      instance.controller !== "corp" ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "rd" ||
      definition.type !== "upgrade" ||
      definition.title === predecessor.title ||
      !predecessor.subtypes.some((subtype) =>
        host.cards.cardHasSubtype(definition, subtype),
      ) ||
      !host.servers.canInstallCorpRootCardInServer(definition, server)
    )
      return [];
    const credits = host.servers.rootInstallRezzesOnInstall(definition)
      ? quoteCorpRootInstallRezCredits(projected, id, server.id)
      : 0;
    if (!Number.isSafeInteger(credits) || credits < 0)
      throw Error("upgrade_exchange_cost_invalid");
    if (projected.corp.credits < credits) return [];
    return [
      {
        id: id,
        value: id,
        label: definition.title,
        publicLabel: "Upgrade aus F&E",
        metadata: {
          targetCardInstanceId: id,
          targetDefinitionId: definition.id,
          sourceCardInstanceId: s.predecessorId,
          sourceDefinitionId: s.predecessorDefinitionId,
          targetServerId: s.serverId,
          creditCost: credits,
          secondaryAmount:
            Number(host.corp.isRegionUpgrade(definition)) *
            server.root.filter((c) =>
              host.corp.isRegionUpgrade(host.cards.definitionFor(c)),
            ).length,
        },
      },
    ];
  });
}

export function startUpgradeExchange(
  state: GameState,
  action: LegalAction,
  hostForState: UpgradeExchangeHostFactory,
): void {
  const predecessorId = action.payload?.targetCardId;
  const sourceId = action.payload?.cardId;
  const server = state.corp.servers.find((s) =>
    s.root.includes(String(predecessorId)),
  );
  if (
    state.corpUpgradeExchange ||
    state.pendingChoice ||
    state.run ||
    typeof sourceId !== "string" ||
    typeof predecessorId !== "string" ||
    !server ||
    !upgradeExchangePredecessors(state).includes(predecessorId) ||
    action.payload?.targetServerId !== server.id
  )
    throw Error("upgrade_exchange_start_invalid");
  const s: Sequence = {
    sourceId,
    sourceDefinitionId: definitionFor(state, sourceId).id,
    predecessorId,
    predecessorDefinitionId: definitionFor(state, predecessorId).id,
    serverId: server.id,
    stage: "search",
    creditsPaid: 0,
  };
  state.corpUpgradeExchange = s;
  const options = upgradeExchangeOptions(state, action, hostForState);
  state.pendingChoice = {
    choiceId: `upgrade_exchange_${sourceId}_${state.stateVersion + 1}`,
    source: UPGRADE_EXCHANGE_SOURCE,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: s.sourceDefinitionId,
    side: "corp",
    kind: "select_cards",
    presentationKey: "corp_upgrade_exchange",
    prompt: "Bis zu 1 bezahlbaren Ersatz aus F&E wählen.",
    minSelections: 0,
    maxSelections: 1,
    options,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  report(action, s, "search");
}

/** Used by current-option quotes and native resolution; no second payment/click. */
export function installUpgradeExchangeSelection(
  host: InstallCardHost,
  action: LegalAction,
  cardId: CardInstanceId,
): void {
  const s = requireSequence(host.state);
  const definition = host.cards.definitionFor(cardId);
  s.replacementId = cardId;
  action.payload = {
    ...action.payload,
    publicRevealKind: "reveal",
    publicRevealDefinitionIds: String(definition.id),
    publicRevealTitles: definition.title,
  };
  removePredecessor(host, action);
  resumeUpgradeExchange(host, action);
}

export function resumeUpgradeExchange(
  host: InstallCardHost,
  action: LegalAction,
): void {
  const state = host.state,
    s = state.corpUpgradeExchange;
  if (!s || s.stage === "search" || interrupted(state)) return;
  if (s.stage === "install") {
    if (!s.replacementId || !state.corp.rd.includes(s.replacementId))
      throw Error("upgrade_exchange_replacement_missing");
    const definition = host.cards.definitionFor(s.replacementId);
    const server = host.servers.mustServer(s.serverId);
    if (!host.servers.canInstallCorpRootCardInServer(definition, server))
      throw Error("upgrade_exchange_install_drift");
    const before = state.corp.credits;
    installCorpRootCardFromEffect(host, action, s.replacementId, s.serverId);
    s.stage = "complete";
    s.creditsPaid = before - state.corp.credits;
    s.replacementRezzed = state.cardInstances[s.replacementId]!.rezzed;
    action.payload = {
      ...action.payload,
      publicRevealKind: "reveal",
      publicRevealDefinitionIds: String(definition.id),
      publicRevealTitles: definition.title,
      upgradeExchangeReplacementDefinitionId: definition.id,
      revealedInstalledCardInstanceId: s.replacementId,
      revealedInstalledCardDefinitionId: definition.id,
      revealedInstalledServerId: s.serverId,
    };
    report(action, s, "installed");
    if (interrupted(state)) return;
  }
  finish(state, action, s);
}

function finish(state: GameState, action: LegalAction, s: Sequence): void {
  state.corp.rd = shuffleStateIds(state, state.corp.rd, [
    RandomPurposeCode.CorpUpgradeExchangeShuffle,
    s.sourceId,
    state.stateVersion,
  ]);
  report(action, s, s.replacementId ? "complete" : "declined");
  if (s.replacementId)
    action.payload = {
      ...action.payload,
      upgradeExchangeReplacementDefinitionId: definitionFor(
        state,
        s.replacementId,
      ).id,
    };
  delete state.corpUpgradeExchange;
  cleanupEmptyRemotes(state);
}

export function resolveUpgradeExchange(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  hostForState: UpgradeExchangeHostFactory,
): void {
  const s = requireSequence(state),
    c = state.pendingChoice;
  if (
    s.stage !== "search" ||
    !c ||
    c.source !== UPGRADE_EXCHANGE_SOURCE ||
    c.side !== "corp" ||
    action.side !== "corp" ||
    c.sourceCardInstanceId !== s.sourceId ||
    c.sourceCardDefinitionId !== s.sourceDefinitionId ||
    c.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== c.choiceId
  )
    throw Error("upgrade_exchange_choice_binding_invalid");
  const ids = selectedChoiceIds(player.selectedChoices);
  if (ids.length > 1) throw Error("upgrade_exchange_selection_invalid");
  if (!ids.length) {
    delete state.pendingChoice;
    finish(state, action, s);
    return;
  }
  const offered = c.options.find((o) => o.id === ids[0]);
  const current = upgradeExchangeOptions(state, action, hostForState).find(
    (o) => o.id === ids[0],
  );
  if (
    !offered ||
    !current ||
    JSON.stringify(offered) !== JSON.stringify(current)
  )
    throw Error("upgrade_exchange_offer_drift");
  delete state.pendingChoice;
  installUpgradeExchangeSelection(
    hostForState(state),
    action,
    String(current.value),
  );
}
