import type { CardEffectImplementation } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  ChoiceOption,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { drawCorpCards } from "../state/draw-random";
import { corpNewDataFortCreationLocked } from "../turn/corp-data-fort-lock";
import {
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "./install-card";

type Effect = Extract<
  CardEffectImplementation,
  { kind: "install_hq_upgrades_same_fort_then_draw" }
>;
type Sequence = NonNullable<GameState["hqUpgradeInstallSequence"]>;
export const HQ_UPGRADE_INSTALL_SOURCE = "corp.install_hq_upgrades_same_fort";

function assertEffect(effect: Effect): void {
  if (
    !Number.isSafeInteger(effect.maxCards) ||
    effect.maxCards < 1 ||
    !Number.isSafeInteger(effect.drawCount) ||
    effect.drawCount < 1 ||
    effect.installPayment !== "normal" ||
    effect.visibility !== "hidden_info_barrier"
  )
    throw Error("hq_upgrade_install_effect_invalid");
}

export function hqUpgradeInstallOptions(
  host: InstallCardHost,
  sequence?: Sequence,
): ChoiceOption[] {
  const { state, cards, servers, payment } = host;
  const destinations: Array<{ id: ServerId; server: CorpServer }> =
    state.corp.servers
      .filter(
        (s) =>
          (!sequence?.serverId || s.id === sequence.serverId) &&
          (s.kind !== "remote" || s.root.length > 0 || s.ice.length > 0),
      )
      .map((server) => ({ id: server.id, server }));
  if (!sequence?.serverId && !corpNewDataFortCreationLocked(state))
    destinations.push({
      id: "new_remote",
      server: {
        id: "r0",
        kind: "remote",
        label: "Neues Datenfort",
        root: [],
        ice: [],
      },
    });
  const result: ChoiceOption[] = [];
  for (const cardId of [...state.corp.hq].sort()) {
    const card = state.cardInstances[cardId];
    if (
      !card ||
      card.owner !== "corp" ||
      card.controller !== "corp" ||
      card.zone.side !== "corp" ||
      card.zone.zone !== "hq" ||
      (sequence &&
        (!sequence.eligibleCardIds.includes(cardId) ||
          sequence.installedCardIds.includes(cardId)))
    )
      continue;
    const definition = cards.definitionFor(cardId);
    if (
      definition.type !== "upgrade" ||
      (cards.isUniqueCard(definition) &&
        cards.hasInstalledUniqueCardDefinition("corp", definition.id))
    )
      continue;
    const credits = servers.rootInstallRezzesOnInstall(definition)
      ? payment.rezCostForCard(cardId)
      : 0;
    if (!Number.isSafeInteger(credits) || credits < 0)
      throw Error("hq_upgrade_install_cost_invalid");
    if (state.corp.credits < credits) continue;
    for (const { id, server } of destinations) {
      if (!servers.canInstallCorpRootCardInServer(definition, server)) continue;
      result.push({
        id: `install:${cardId}:${id}`,
        value: cardId,
        label: `${definition.title} → ${server.label} (${credits} Credits)`,
        publicLabel: "Upgrade installieren",
        metadata: {
          targetCardInstanceId: cardId,
          targetDefinitionId: definition.id,
          targetServerId: id,
          creditCost: credits,
          // Publicly visible regions replaced by the ordinary install lifecycle.
          secondaryAmount: servers.rootInstallRezzesOnInstall(definition)
            ? server.root.filter((c) =>
                host.corp.isRegionUpgrade(cards.definitionFor(c)),
              ).length
            : 0,
        },
      });
    }
  }
  return result;
}

export function canStartHqUpgradeInstall(
  host: InstallCardHost,
  sourceId: CardInstanceId,
  effect: Effect,
): boolean {
  assertEffect(effect);
  const { state } = host,
    source = state.cardInstances[sourceId];
  return (
    state.activeSide === "corp" &&
    state.phase === "corp_action_phase" &&
    state.timingPoint === "corp_action.main" &&
    !state.run &&
    !state.pendingChoice &&
    !state.hqUpgradeInstallSequence &&
    !!source &&
    source.owner === "corp" &&
    source.controller === "corp" &&
    source.rezzed &&
    !source.maintenance &&
    source.zone.side === "corp" &&
    source.zone.zone === "serverRoot" &&
    state.corp.servers.some((s) => s.root.includes(sourceId)) &&
    hqUpgradeInstallOptions(host).length > 0
  );
}

function report(
  action: LegalAction,
  s: Sequence,
  status: string,
  drawn = 0,
): void {
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "hq_upgrade_install",
    upgradeBuildSourceDefinitionId: s.sourceDefinitionId,
    upgradeBuildStatus: status,
    upgradeBuildInstalledCount: s.installedCardIds.length,
    upgradeBuildCreditsPaid: s.creditsPaid,
    upgradeBuildDrawCount: drawn,
    ...(s.serverId ? { upgradeBuildServerId: s.serverId } : {}),
  };
}

function finishDraw(
  host: InstallCardHost,
  action: LegalAction,
  s: Sequence,
): void {
  if (!s.installedCardIds.length) throw Error("hq_upgrade_install_required");
  s.stage = "drawing";
  s.handSizeBeforeDraw = host.state.corp.hq.length;
  drawCorpCards(host.state, s.drawCount);
  report(action, s, "drawing");
  resumeHqUpgradeInstall(host, action);
}

/** Resumes paid work only after the normal install/draw interruption has finished. */
export function resumeHqUpgradeInstall(
  host: InstallCardHost,
  action: LegalAction,
): void {
  const { state } = host,
    s = state.hqUpgradeInstallSequence;
  if (
    !s ||
    state.pendingChoice ||
    state.pendingCorpDraw ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.imminentEvent
  )
    return;
  if (s.stage === "drawing") {
    if (s.handSizeBeforeDraw === undefined)
      throw Error("hq_upgrade_draw_receipt_missing");
    report(action, s, "complete", state.corp.hq.length - s.handSizeBeforeDraw);
    delete state.hqUpgradeInstallSequence;
    return;
  }
  if (state.winner) {
    delete state.hqUpgradeInstallSequence;
    return;
  }
  const options =
    s.installedCardIds.length < s.maxCards
      ? hqUpgradeInstallOptions(host, s)
      : [];
  if (!options.length) {
    finishDraw(host, action, s);
    return;
  }
  state.pendingChoice = {
    choiceId: `hq_upgrade_${s.sourceId}_${state.stateVersion + 1}_${s.installedCardIds.length}`,
    source: HQ_UPGRADE_INSTALL_SOURCE,
    sourceCardInstanceId: s.sourceId,
    sourceCardDefinitionId: s.sourceDefinitionId,
    presentationKey: "corp_hq_upgrade_install",
    side: "corp",
    kind: "select_option",
    prompt:
      "Upgrade aus HQ installieren; weitere Upgrades bleiben an dasselbe Fort gebunden.",
    minSelections: s.installedCardIds.length ? 0 : 1,
    maxSelections: 1,
    options,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  report(action, s, "choice");
}

export function startHqUpgradeInstall(
  host: InstallCardHost,
  action: LegalAction,
  sourceId: CardInstanceId,
  effect: Effect,
): void {
  if (!canStartHqUpgradeInstall(host, sourceId, effect))
    throw Error("hq_upgrade_install_unavailable");
  host.state.hqUpgradeInstallSequence = {
    originActionId: action.actionId,
    sourceId,
    sourceDefinitionId: host.cards.definitionFor(sourceId).id,
    eligibleCardIds: [...host.state.corp.hq],
    installedCardIds: [],
    maxCards: effect.maxCards,
    drawCount: effect.drawCount,
    creditsPaid: 0,
    stage: "install",
  };
  resumeHqUpgradeInstall(host, action);
}

export function resolveHqUpgradeInstall(
  host: InstallCardHost,
  action: LegalAction,
  player: PlayerAction,
): void {
  const { state } = host,
    s = state.hqUpgradeInstallSequence,
    c = state.pendingChoice;
  if (
    !s ||
    s.stage !== "install" ||
    !c ||
    c.source !== HQ_UPGRADE_INSTALL_SOURCE ||
    c.sourceCardInstanceId !== s.sourceId ||
    c.sourceCardDefinitionId !== s.sourceDefinitionId ||
    c.side !== "corp" ||
    action.side !== "corp" ||
    c.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== c.choiceId
  )
    throw Error("hq_upgrade_install_choice_binding_invalid");
  const ids = selectedChoiceIds(player.selectedChoices);
  if (!ids.length && s.installedCardIds.length > 0) {
    delete state.pendingChoice;
    finishDraw(host, action, s);
    return;
  }
  if (ids.length !== 1) throw Error("hq_upgrade_install_selection_invalid");
  const selected = c.options.find((o) => o.id === ids[0]);
  const current = hqUpgradeInstallOptions(host, s).find((o) => o.id === ids[0]);
  if (
    !selected ||
    !current ||
    JSON.stringify(selected) !== JSON.stringify(current) ||
    typeof current.value !== "string" ||
    !current.metadata?.targetServerId ||
    s.installedCardIds.length >= s.maxCards
  )
    throw Error("hq_upgrade_install_offer_drift");
  delete state.pendingChoice;
  const cardId = current.value;
  const server = installCorpRootCardFromEffect(
    host,
    action,
    cardId,
    current.metadata.targetServerId,
  );
  s.serverId = server.id;
  s.installedCardIds.push(cardId);
  s.creditsPaid += current.metadata.creditCost!;
  report(action, s, "installed");
  // The after-action owner resumes after ordinary installation checkpoints.
}
