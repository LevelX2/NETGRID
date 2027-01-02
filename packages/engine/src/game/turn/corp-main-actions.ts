import { restrictedInstallPaidWindow, restrictedInstallPaidOption } from "../../mechanics/restricted-install-paid-window";
import {
  currentRestrictedActionGrant,
  RESTRICTED_ACTION_GRANT_KEYS,
  restrictedInstallPayload,
  restrictedGrantAllowsInstall,
} from "../state/restricted-action-grants";
import {
  archiveServiceMarkerCount,
  ARCHIVE_SERVICE_REMOVAL,
} from "../state/archive-service";
import { scoredAgendaHostedOperationIds } from "../../mechanics/corp-operation-origin";
import { scoredAgendaHostOperationAllowancePayload } from "../corp/scored-agenda/score-host-operations";
import { mainRootSupportActions } from "../install/corp-sysop-root-support";
import { quoteCorpProgramInstallMarkerTrash } from "../install/corp-program-install-marker";
import { runnerCorpTrashProhibition } from "../install/runner-corp-trash-prohibition";
import { paidFortIceStrengthEndTurnActions } from "../corp/scored-agenda/paid-fort-ice-strength";
import { corpOperationCreditAvailability } from "../payment/corp-operation-surcharge";
import { quoteCorpRootInstallRezCredits } from "../payment/corp-rez-cost";
import { corpIceReservePrepareActions } from "../install/corp-ice-reserve";
import { normalHqIceInstallIndexes } from "../install/corp-ice-placement";
import { basicAdvanceQuote } from "../../mechanics/corp-development";
import { agendaScoreRestrictionMet } from "../../mechanics/agenda-scoring-restrictions";
import { normalAdvanceMenuActions } from "./normal-advance-menu-actions";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  CorpServer,
  CounterType,
  GameState,
  LegalAction,
  ServerId,
  Side,
} from "@netgrid/shared";
import type {
  CardCorpUtilityImplementation,
  CardScoredAgendaImplementation,
} from "../../ability-engine/definition-types";
import type { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { obligationDebtTerms } from "../../mechanics/obligation-debt";
import type { ScoredAgendaAbilityLegalActionResult } from "../corp/scored-agenda-abilities";
import type { CorpSpecialDamageAbilityLegalActionResult } from "../corp/special-damage-abilities";
import type { CostQuote } from "../payment/cost-quote";
import type { definitionFor, mustInstance } from "../state/card-server-lookup";
import type { purgeableRunnerVirusCounterTotal } from "./turn-basic-execution";
import type { serverChoiceDisplayLabel } from "../view/server-view";
import type { buildLegalAction, makeActionId } from "./action-builders";
import type {
  buildCorpDrawAction,
  buildCorpEndTurnAction,
  buildCorpGainCreditAction,
  buildCorpPurgeVirusAction,
} from "./corp-basic-actions";
import type { buildCorpTrashNewDataFortCreationLockActions } from "./corp-data-fort-lock";
import type {
  buildCorpNewRemoteIceInstallAction,
  buildCorpNewRemoteRootInstallAction,
  buildCorpServerIceInstallAction,
  buildCorpServerRootInstallAction,
  CorpIceInstallCostDetails,
} from "./corp-install-actions";
import { deterministicOnPlayResourcePayload } from "../../ability-engine/card-implementation-runtime-shared";
import { basicTagActionCosts } from "./basic-tag-action-costs";
import {
  onPlayAbilityBindingForDefinition,
  onPlayAbilityBindingPayload,
} from "../../ability-engine/card-capability-binding";
import { canInstallCorpIceInServer } from "../install/corp-ice-install-restrictions";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import {
  fixedPlayCostCredits,
  minimumPlayCostCredits,
} from "../payment/play-cost";
import { corpUtilityPlayClickCost } from "../play/corp-operation-resolution";
import { buildCorpRootRezAction } from "./corp-root-rez-action";
import { persistentFortCounterExpose } from "../mechanics/fort-counter-exposure";
import {
  corpZoneTransitionProjectionPayload,
  quoteCorporateShuffleZoneTransition,
  quoteHqShuffleRedrawZoneTransition,
} from "../hidden-zone/corp-zone-transition-projection";
import { quoteCorpScoreRecovery } from "../hidden-zone/corp-score-recovery-quote";
import { quoteCorpHostedCreditBankCycle } from "../payment/hosted-credit-bank-cycle-quote";
import { corpScoreMandatoryDrawHorizonPayload } from "../corp/score-mandatory-draw-horizon";
import { corpScoreCreditOutcomeQuotePayload } from "../corp/scored-agenda/score-credit-outcome";
import { corpScoreBadPublicityOutcomePayload } from "../corp/scored-agenda/score-bad-publicity-outcome";
import { operationFreeRezRunQuotePayload } from "../view/visible-post-rez-run-quote";
import { operationPaidRezRunQuotePayload } from "../view/operation-paid-rez-run-quote";
import { quoteCorpOperationIceRezPayment } from "../payment/corp-ice-rez-payment";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";

export type CorpMainActionGenerationHost = {
  state: GameState;
  actions: {
    buildLegalAction: typeof buildLegalAction;
    makeActionId: typeof makeActionId;
    buildEndTurnAction: typeof buildCorpEndTurnAction;
    buildForgoActionDebtAction: (state: GameState) => LegalAction;
    buildPurgeableRunnerVirusPurgeAction: (state: GameState) => LegalAction;
    buildPurgeVirusAction: typeof buildCorpPurgeVirusAction;
    buildGainCreditAction: typeof buildCorpGainCreditAction;
    buildDrawAction: typeof buildCorpDrawAction;
    buildTrashNewDataFortCreationLockActions: typeof buildCorpTrashNewDataFortCreationLockActions;
    buildNewRemoteIceInstallAction: typeof buildCorpNewRemoteIceInstallAction;
    buildServerIceInstallAction: typeof buildCorpServerIceInstallAction;
    buildNewRemoteRootInstallAction: typeof buildCorpNewRemoteRootInstallAction;
    buildServerRootInstallAction: typeof buildCorpServerRootInstallAction;
  };
  cards: {
    definitionFor: typeof definitionFor;
    mustInstance: typeof mustInstance;
    isUniqueCard: (definition: CardDefinition) => boolean;
    hasInstalledUniqueCardDefinition: (
      state: GameState,
      side: Side,
      definitionId: CardDefinitionId,
    ) => boolean;
    cardImplementationForDefinitionId: typeof cardImplementationForDefinitionId;
    rezzedCorpRootCardIds: (state: GameState) => CardInstanceId[];
    corpInstalledCardIds: (state: GameState) => CardInstanceId[];
  };
  agenda: {
    effectiveAgendaDifficulty: (
      state: GameState,
      agendaId: CardInstanceId,
    ) => number;
    scoredAgendaKindForDefinition: (
      definition: CardDefinition,
    ) => CardScoredAgendaImplementation["kind"] | undefined;
    serverChoiceDisplayLabel: typeof serverChoiceDisplayLabel;
    bindScoredAgendaAbilityActions: (
      state: GameState,
    ) => (agendaId: CardInstanceId) => ScoredAgendaAbilityLegalActionResult;
  };
  counters: {
    totalCounters: (state: GameState, counterType: CounterType) => number;
    purgeableRunnerVirusCounterTotal: typeof purgeableRunnerVirusCounterTotal;
    spyCountersForServer: (
      state: GameState,
      serverId: CorpServer["id"],
    ) => number;
  };
  corp: {
    corpActionDebtPending: (state: GameState) => number;
    filterActionsForRestrictedExtraActions?: (
      state: GameState,
      side: Side,
      actions: LegalAction[],
    ) => LegalAction[];
    activeObligationCount: (state: GameState) => number;
    canPlayCorpOperation: (
      state: GameState,
      definition: CardDefinition,
    ) => boolean;
    cardImplementationOperationLegalActions: (
      state: GameState,
      cardId: CardInstanceId,
      definition: CardDefinition,
    ) => LegalAction[];
    corpUtilityImplementationForDefinition: (
      definitionId: CardDefinitionId,
    ) => CardCorpUtilityImplementation | undefined;
    hardwareTrashByCounterLegalActions: (
      state: GameState,
      cardId: CardInstanceId,
      definition: CardDefinition,
    ) => LegalAction[];
    corpAgendaPointTotal: (state: GameState) => number;
    hasCorpUtilityKind: (
      state: GameState,
      cardId: CardInstanceId,
      kind: CardCorpUtilityImplementation["kind"],
    ) => boolean;
  };
  runner: {
    isConcealedRunnerResource: (
      state: GameState,
      cardId: CardInstanceId,
    ) => boolean;
    hiddenRunnerResourceSlotId: (
      state: GameState,
      cardId: CardInstanceId,
    ) => CardInstanceId;
  };
  install: {
    corpNewDataFortCreationLocked: (state: GameState) => boolean;
    corpIceInstallTotalCost: (
      state: GameState,
      cardId: CardInstanceId,
      server: CorpServer,
    ) => CorpIceInstallCostDetails;
    canInstallCorpRootCardInServer: (
      state: GameState,
      definition: CardDefinition,
      server: CorpServer,
      nodeToReplace?: CardInstanceId,
    ) => boolean;
    canInstallCorpRootCardInNewRemote: (definition: CardDefinition) => boolean;
    isRegionUpgrade: (definition: CardDefinition) => boolean;
    corpRegionUpgradeIdsInServer: (
      state: GameState,
      server: CorpServer,
    ) => CardInstanceId[];
    corpRootAgendaOrNodeCapacityInServer: (
      state: GameState,
      server: CorpServer,
    ) => number;
    corpRootAssetIdsInServer: (
      state: GameState,
      server: CorpServer,
    ) => CardInstanceId[];
    corpRootMainCardIdsInServer: (
      state: GameState,
      server: CorpServer,
    ) => CardInstanceId[];
    isInstalledCorpCardAdvanceable: (
      state: GameState,
      cardId: CardInstanceId,
      definition?: CardDefinition,
    ) => boolean;
  };
  rez: {
    rootInstallRezzesOnInstall: (definition: CardDefinition) => boolean;
    rezCostForCard: (state: GameState, cardId: CardInstanceId) => number;
    quoteCorpRootRezCost: (
      state: GameState,
      cardId: CardInstanceId,
    ) => CostQuote;
    rezCostReductionSourceDefinitionIdsFor: (
      state: GameState,
      cardId: CardInstanceId,
      definition: CardDefinition,
    ) => CardDefinitionId[];
    isObligationDebtDefinition: (definitionId: CardDefinitionId) => boolean;
  };
  abilities: {
    bindTraceDamageActions: (
      state: GameState,
    ) => (actions: LegalAction[], sourceCardId: CardInstanceId) => void;
    bindSpecialDamageActions: (
      state: GameState,
    ) => (
      sourceCardId: CardInstanceId,
    ) => CorpSpecialDamageAbilityLegalActionResult;
  };
  specialZones: {
    specialZoneHarnessActions: (state: GameState, side: Side) => LegalAction[];
    edgerunnerTempsInstallActionsRemaining: (state: GameState) => number;
  };
};

function corpOperationCapabilityBinding(
  definition: CardDefinition,
  sourceCardInstanceId: CardInstanceId,
):
  | {
      abilityRef: NonNullable<LegalAction["abilityRef"]>;
      payload: Record<string, string | number | boolean>;
    }
  | undefined {
  const binding = onPlayAbilityBindingForDefinition(definition);
  if (!binding) return undefined;
  return {
    abilityRef: {
      sourceCardInstanceId,
      sourceAbilityId: binding.sourceAbilityId,
    },
    payload: onPlayAbilityBindingPayload(binding),
  };
}

import { installedArchivesRecoveryActions } from "../hidden-zone/installed-archives-recovery";
import { maintenanceRepairActions } from "../access/maintenance-access-protection";

/** Shared HQ install destinations and prices. The appropriate caller pays any action cost. */
export function buildCorpHqInstallActions(
  host: CorpMainActionGenerationHost,
  onlySource?: CardInstanceId,
  forGrantedInstall = false,
): LegalAction[] {
  const { definitionFor } = host.cards;
  const state = host.state;
  const buildCorpNewRemoteIceInstallAction =
    host.actions.buildNewRemoteIceInstallAction;
  const buildCorpServerIceInstallAction =
    host.actions.buildServerIceInstallAction;
  const buildCorpNewRemoteRootInstallAction =
    host.actions.buildNewRemoteRootInstallAction;
  const buildCorpServerRootInstallAction =
    host.actions.buildServerRootInstallAction;
  const corpIceInstallTotalCost = host.install.corpIceInstallTotalCost;
  const canInstallCorpRootCardInServer =
    host.install.canInstallCorpRootCardInServer;
  const isRegionUpgrade = host.install.isRegionUpgrade;
  const corpRegionUpgradeIdsInServer =
    host.install.corpRegionUpgradeIdsInServer;
  const corpRootAgendaOrNodeCapacityInServer =
    host.install.corpRootAgendaOrNodeCapacityInServer;
  const corpRootAssetIdsInServer = host.install.corpRootAssetIdsInServer;
  const corpRootMainCardIdsInServer = host.install.corpRootMainCardIdsInServer;
  const rootInstallRezzesOnInstall = host.rez.rootInstallRezzesOnInstall;
  const newDataFortCreationLocked =
    host.install.corpNewDataFortCreationLocked(state);
  const actions: LegalAction[] = [];
  // A granted install is a private choice, not a strategic normal-action
  // quote. Use the same legality/price checks without recursively projecting
  // every destination's future run and scoring line.
  const grant = (
    id: CardInstanceId,
    serverId: ServerId,
    placement: "ice" | "root",
    label: string,
    credits: number,
    placementPayload: LegalAction["payload"] = {},
  ) =>
    host.actions.buildLegalAction(
      state,
      "corp",
      "install_card",
      label,
      id,
      [credits > 0 ? { credits } : {}],
      { cardId: id, serverId, placement, ...placementPayload },
    );
  for (const id of onlySource === undefined
    ? state.corp.hq
    : state.corp.hq.includes(onlySource)
      ? [onlySource]
      : []) {
    const definition = definitionFor(state, id);
    if (definition.type === "ice") {
      if (
        !newDataFortCreationLocked &&
        canInstallCorpIceInServer(definition, {
          id: "new_remote",
          kind: "remote",
        })
      )
        actions.push(
          forGrantedInstall
            ? grant(
                id,
                "new_remote",
                "ice",
                "ICE vor neuem Remote installieren",
                0,
              )
            : buildCorpNewRemoteIceInstallAction(state, id),
        );
      for (const server of state.corp.servers) {
        if (!canInstallCorpIceInServer(definition, server)) continue;
        const {
          baseCost,
          additionalCost,
          reduction,
          reductionSourceDefinitionIds,
          increaseSourceDefinitionIds,
          totalCost,
        } = corpIceInstallTotalCost(state, id, server);
        if (state.corp.credits < totalCost) continue;
        const indexes = normalHqIceInstallIndexes(state, id, server.ice.length);
        for (const index of indexes)
          actions.push(
            forGrantedInstall
              ? grant(
                  id,
                  server.id,
                  "ice",
                  `ICE vor ${server.label} installieren`,
                  totalCost,
                  indexes.length > 1 ? { iceInstallIndex: index } : {},
                )
              : buildCorpServerIceInstallAction(
                  state,
                  id,
                  server,
                  {
                    baseCost,
                    additionalCost,
                    reduction,
                    ...(reductionSourceDefinitionIds
                      ? { reductionSourceDefinitionIds }
                      : {}),
                    ...(increaseSourceDefinitionIds
                      ? { increaseSourceDefinitionIds }
                      : {}),
                    totalCost,
                  },
                  indexes.length > 1 ? index : undefined,
                ),
          );
      }
    }
    if (
      definition.type === "agenda" ||
      definition.type === "asset" ||
      definition.type === "upgrade"
    ) {
      const rootRezOnInstall = rootInstallRezzesOnInstall(definition);
      const regionInstallCost = rootRezOnInstall
        ? quoteCorpRootInstallRezCredits(state, id, "new_remote")
        : 0;
      if (
        state.corp.credits >= regionInstallCost &&
        !newDataFortCreationLocked &&
        host.install.canInstallCorpRootCardInNewRemote(definition)
      ) {
        actions.push(
          forGrantedInstall
            ? grant(
                id,
                "new_remote",
                "root",
                "Karte in neuem Remote installieren",
                regionInstallCost,
              )
            : buildCorpNewRemoteRootInstallAction(state, id, regionInstallCost),
        );
      }
      for (const server of state.corp.servers) {
        const regionInstallCost = rootRezOnInstall
          ? quoteCorpRootInstallRezCredits(state, id, server.id)
          : 0;
        if (state.corp.credits < regionInstallCost) continue;
        const rootFull =
          server.kind === "remote" &&
          definition.type !== "upgrade" &&
          corpRootMainCardIdsInServer(state, server).length >=
            corpRootAgendaOrNodeCapacityInServer(state, server);
        const nodeInstallTargets =
          definition.type === "asset" && rootFull
            ? corpRootAssetIdsInServer(state, server)
            : [undefined];
        for (const nodeToReplace of nodeInstallTargets) {
          if (
            !canInstallCorpRootCardInServer(
              state,
              definition,
              server,
              nodeToReplace,
            )
          )
            continue;
          actions.push(
            forGrantedInstall
              ? grant(
                  id,
                  server.id,
                  "root",
                  `Karte in ${server.label} installieren`,
                  regionInstallCost,
                  {
                    ...(definition.type === "agenda" && rootFull
                      ? { rootReplacement: "asset_to_agenda" }
                      : {}),
                    ...(nodeToReplace
                      ? {
                          rootReplacement: "asset_to_asset",
                          replacedRootCardId: nodeToReplace,
                        }
                      : {}),
                  },
                )
              : buildCorpServerRootInstallAction(
                  state,
                  id,
                  server,
                  regionInstallCost,
                  {
                    replacesRootAsset: definition.type === "agenda" && rootFull,
                    replacesRegion:
                      isRegionUpgrade(definition) &&
                      corpRegionUpgradeIdsInServer(state, server).length > 0,
                    ...(nodeToReplace
                      ? {
                          nodeToReplace,
                          ...(nodeInstallTargets.length > 1
                            ? {
                                replacementPosition:
                                  server.root.indexOf(nodeToReplace) + 1,
                              }
                            : {}),
                        }
                      : {}),
                  },
                ),
          );
        }
      }
    }
  }
  return actions;
}

export type CorpMainOfferScope = "all" | "board_continuation";

export function buildCorpMainActions(
  host: CorpMainActionGenerationHost,
  onlyRootRezSourceId?: CardInstanceId,
  scope: CorpMainOfferScope = "all",
): LegalAction[] {
  const state = host.state;
  const action = host.actions.buildLegalAction;
  const makeActionId = host.actions.makeActionId;
  const buildCorpEndTurnAction = host.actions.buildEndTurnAction;
  const endActions = () =>
    paidFortIceStrengthEndTurnActions(state, buildCorpEndTurnAction(state));
  if (state.corpTurnFlags?.paidFortIceStrengthEndWindow) return endActions();
  const buildCorpForgoActionDebtAction =
    host.actions.buildForgoActionDebtAction;
  const buildPurgeableRunnerVirusPurgeAction =
    host.actions.buildPurgeableRunnerVirusPurgeAction;
  const buildCorpPurgeVirusAction = host.actions.buildPurgeVirusAction;
  const buildCorpGainCreditAction = host.actions.buildGainCreditAction;
  const buildCorpDrawAction = host.actions.buildDrawAction;
  const buildCorpTrashNewDataFortCreationLockActions =
    host.actions.buildTrashNewDataFortCreationLockActions;
  const definitionFor = host.cards.definitionFor;
  const mustInstance = host.cards.mustInstance;
  const isUniqueCard = host.cards.isUniqueCard;
  const hasInstalledUniqueCardDefinition =
    host.cards.hasInstalledUniqueCardDefinition;
  const cardImplementationForDefinitionId =
    host.cards.cardImplementationForDefinitionId;
  const effectiveAgendaDifficulty = host.agenda.effectiveAgendaDifficulty;
  const scoredAgendaKindForDefinition =
    host.agenda.scoredAgendaKindForDefinition;
  const serverChoiceDisplayLabel = host.agenda.serverChoiceDisplayLabel;
  const totalCounters = host.counters.totalCounters;
  const purgeableRunnerVirusCounterTotal =
    host.counters.purgeableRunnerVirusCounterTotal;
  const spyCountersForServer = host.counters.spyCountersForServer;
  const corpActionDebtPending = host.corp.corpActionDebtPending;
  const filterActionsForRestrictedExtraActions =
    host.corp.filterActionsForRestrictedExtraActions ??
    ((_state: GameState, _side: "corp", candidateActions: LegalAction[]) =>
      candidateActions);
  const activeObligationCount = host.corp.activeObligationCount;
  const canPlayCorpOperation = host.corp.canPlayCorpOperation;
  const corpUtilityImplementationForDefinition =
    host.corp.corpUtilityImplementationForDefinition;
  const hardwareTrashByCounterLegalActions =
    host.corp.hardwareTrashByCounterLegalActions;
  const isConcealedRunnerResource = host.runner.isConcealedRunnerResource;
  const hiddenRunnerResourceSlotId = host.runner.hiddenRunnerResourceSlotId;
  const isInstalledCorpCardAdvanceable =
    host.install.isInstalledCorpCardAdvanceable;
  const quoteCorpRootRezCost = host.rez.quoteCorpRootRezCost;
  const specialZoneHarnessActions = host.specialZones.specialZoneHarnessActions;
  const edgerunnerTempsInstallActionsRemaining =
    host.specialZones.edgerunnerTempsInstallActionsRemaining;

  const rootRezAction = (
    id: CardInstanceId,
    serverLabel: string,
    definition = definitionFor(state, id),
  ): LegalAction | undefined => {
    if (
      (definition.type !== "asset" && definition.type !== "upgrade") ||
      mustInstance(state.cardInstances, id).rezzed
    )
      return undefined;
    return buildCorpRootRezAction(state, id, `Karte in ${serverLabel} rezzen`, {
      quote: quoteCorpRootRezCost,
      action,
    });
  };

  const actions: LegalAction[] = [];
  if (state.actionEconomy?.pendingOffer?.side === "corp") {
    if (onlyRootRezSourceId !== undefined) return [];
    const offer = state.actionEconomy.pendingOffer;
    return [
      action(
        state,
        "corp",
        "trigger_ability",
        "Zusätzliche Aktion annehmen",
        offer.sourceCardInstanceId,
        [],
        {
          actionEconomyAbility: "accept_extra_action_offer",
          cardId: offer.sourceCardInstanceId,
          sourceDefinitionId: offer.sourceDefinitionId,
          restrictedActionFamily: offer.restriction,
          scoreConversionCapability: "gain_action_capacity",
          gainActionsAmount: 1,
          actionCapacityTiming: "immediate",
          actionCapacityReliability: "guaranteed",
          actionCapacityExpiresAt: "side_turn_end",
          ...optionalExtraActionOfferProjection(offer.restriction),
          ...(offer.dieRoll ? { dieRoll: offer.dieRoll } : {}),
        },
      ),
      action(
        state,
        "corp",
        "trigger_ability",
        "Zusätzliche Aktion ablehnen",
        offer.sourceCardInstanceId,
        [],
        {
          actionEconomyAbility: "decline_extra_action_offer",
          cardId: offer.sourceCardInstanceId,
          sourceDefinitionId: offer.sourceDefinitionId,
          restrictedActionFamily: offer.restriction,
          ...(offer.dieRoll ? { dieRoll: offer.dieRoll } : {}),
        },
      ),
    ];
  }
  const installWindow = restrictedInstallPaidWindow(state);
  if (installWindow && installWindow.priority !== "corp") return [];
  if (!installWindow && state.corp.clicks > 0 && corpActionDebtPending(state) > 0)
    return onlyRootRezSourceId === undefined
      ? [buildCorpForgoActionDebtAction(state)]
      : [];
  if (onlyRootRezSourceId !== undefined) {
    const server = state.corp.servers.find((entry) =>
      entry.root.includes(onlyRootRezSourceId),
    );
    if (!server) return [];
    const rez = rootRezAction(onlyRootRezSourceId, server.label);
    if (!rez) return [];
    if (installWindow) return restrictedInstallPaidOption(rez) ? [rez] : [];
    if (state.corp.clicks <= 0) return [rez];
    if (edgerunnerTempsInstallActionsRemaining(state) > 0) return [];
    return filterActionsForRestrictedExtraActions(state, "corp", [rez]);
  }
  if (!installWindow)
    actions.push(...corpIceReservePrepareActions(state), ...installedArchivesRecoveryActions(state));
  for (const server of state.corp.servers) {
    for (const id of server.root) {
      const definition = definitionFor(state, id);
      if (
        definition.type === "agenda" &&
        effectiveAgendaDifficulty(state, id) <=
          mustInstance(state.cardInstances, id).advancementCounters &&
        agendaScoreRestrictionMet(state, id)
      ) {
        if (
          scoredAgendaKindForDefinition(definition) ===
          "choose_fort_ice_strength_bonus"
        ) {
          for (const targetServer of state.corp.servers) {
            actions.push(
              action(
                state,
                "corp",
                "score_agenda",
                `${definition.title} scoren und ${serverChoiceDisplayLabel(
                  state,
                  targetServer.id,
                )} wählen`,
                id,
                [],
                {
                  cardId: id,
                  selectedServerId: targetServer.id,
                  ...corpScoreMandatoryDrawHorizonPayload(state, id),
                  ...corpScoreCreditOutcomeQuotePayload(state, id),
                  ...corpScoreBadPublicityOutcomePayload(state, id),
                },
              ),
            );
          }
        } else {
          actions.push(
            action(
              state,
              "corp",
              "score_agenda",
              `Agenda in ${server.label} scoren`,
              id,
              [],
              {
                cardId: id,
                ...scoredAgendaHostOperationAllowancePayload(state,id,effectiveAgendaDifficulty(state,id)),
                ...corpScoreMandatoryDrawHorizonPayload(state, id),
                ...corpScoreCreditOutcomeQuotePayload(state, id),
                ...corpScoreBadPublicityOutcomePayload(state, id),
              },
            ),
          );
        }
      }
    }
  }
  if (installWindow || state.corp.clicks <= 0) {
    // Rezzing does not spend an action. This window remains open until the
    // Corp explicitly ends the turn, including after its last click.
    for (const server of state.corp.servers) {
      for (const id of server.root) {
        const rezAction = rootRezAction(id, server.label);
        if (rezAction) actions.push(rezAction);
      }
    }
    // No HQ placement, operations or basic actions between installations.
    if (installWindow) {
      appendCorpInstalledAbilityActions(host, actions);
      return actions.filter(restrictedInstallPaidOption);
    }
    // Paid abilities retain their ordinary window after the final action.
    // The common ability owner independently checks every printed cost.
    const pushPaidAbilities = host.abilities.bindTraceDamageActions(state);
    for (const id of host.cards.rezzedCorpRootCardIds(state).sort())
      pushPaidAbilities(actions, id);
    const scoredAgendaActions: LegalAction[] = [];
    appendCorpScoredAgendaActions(host, scoredAgendaActions, pushPaidAbilities);
    actions.push(
      ...scoredAgendaActions.filter((candidate) =>
        candidate.costs.every((cost) => (cost.clicks ?? 0) === 0),
      ),
      ...endActions(),
    );
    return actions;
  }
  if (purgeableRunnerVirusCounterTotal(state) > 0) {
    actions.push(buildPurgeableRunnerVirusPurgeAction(state));
  }
  if (state.corp.clicks >= 3 && totalCounters(state, "virus") > 0) {
    actions.push(buildCorpPurgeVirusAction(state));
  }
  const fortCounterExpose = persistentFortCounterExpose;
  if (
    state.corp.clicks >= fortCounterExpose.corpRemoveAbility.clicks &&
    corpGeneralCreditAvailability(state) >=
      fortCounterExpose.corpRemoveAbility.credits
  ) {
    for (const server of state.corp.servers) {
      const count = spyCountersForServer(state, server.id);
      if (count <= 0) continue;
      actions.push(
        action(
          state,
          "corp",
          "trigger_ability",
          `Spy-Counter in ${server.label} entfernen`,
          "game_rule",
          [
            {
              clicks: fortCounterExpose.corpRemoveAbility.clicks,
              credits: fortCounterExpose.corpRemoveAbility.credits,
            },
          ],
          {
            serverId: server.id,
            corpAbility: "remove_spy_counter",
            counterType: fortCounterExpose.counter.type,
            removedCounterAmount: fortCounterExpose.corpRemoveAbility.amount,
          },
        ),
      );
    }
  }
  const service = state.archiveService;
  if (service && archiveServiceMarkerCount(state) > 0 &&
      state.corp.clicks >= service.rule.corpRemovalClicks &&
      corpGeneralCreditAvailability(state) >= service.rule.corpRemovalCredits) {
    actions.push(action(state, "corp", "trigger_ability", "Dienstmarker im Archiv entfernen", "game_rule",
      [{clicks:service.rule.corpRemovalClicks,credits:service.rule.corpRemovalCredits}],
      {corpAbility:ARCHIVE_SERVICE_REMOVAL,serverId:"archives",archiveServiceMarkersBefore:service.markers,sourceDefinitionId:service.sourceDefinitionId},
    ));
  }
  actions.push(buildCorpGainCreditAction(state));
  const debtTerms =
    activeObligationCount(state) > 0 ? obligationDebtTerms() : undefined;
  if (
    debtTerms &&
    corpGeneralCreditAvailability(state) >= debtTerms.removeDebtCost
  ) {
    actions.push(
      action(
        state,
        "corp",
        "trigger_ability",
        `${debtTerms.sourceTitle}: ${debtTerms.removeDebtCost} Credits zahlen und ${debtTerms.agendaPointsOnRemove} Agenda-Punkt scoren`,
        "game_rule",
        [{ clicks: 1, credits: debtTerms.removeDebtCost }],
        {
          obligationDebtAbility: "remove_obligation",
          obligationDebtCreditCost: debtTerms.removeDebtCost,
          obligationDebtScoreAgendaPoints: debtTerms.agendaPointsOnRemove,
          obligationDebtCountBefore: activeObligationCount(state),
        },
      ),
    );
  }
  if (state.corp.rd.length > 0) actions.push(buildCorpDrawAction(state));
  const taggedResourceCost = basicTagActionCosts().trashResource;
  if (
    state.runner.tags > 0 &&
    corpGeneralCreditAvailability(state) >= taggedResourceCost.credits
  ) {
    for (const id of state.runner.rig.resources) {
      if (runnerCorpTrashProhibition(state, id, "corp")) continue;
      const hiddenResource = isConcealedRunnerResource(state, id);
      const resourceSlotId = hiddenResource
        ? hiddenRunnerResourceSlotId(state, id)
        : id;
      const definition = hiddenResource ? undefined : definitionFor(state, id);
      actions.push(
        action(
          state,
          "corp",
          "trash_resource",
          hiddenResource
            ? "Verdeckte Runner-Resource trashen"
            : `${definition?.title ?? "Resource"} trashen`,
          "basic_action",
          [{ ...taggedResourceCost }],
          hiddenResource
            ? {
                cardId: resourceSlotId,
                resourceSlotId,
                hiddenResourceSlotId: resourceSlotId,
                hiddenRunnerResource: true,
                redactedKind: "hidden_runner_resource",
              }
            : { cardId: id, resourceId: id },
          {
            targetRequirements: [
              {
                id: "resource",
                kind: "card",
                side: "runner",
                zoneScope: ["runner.rig.resources"],
                visibility: "public",
              },
            ],
          },
        ),
      );
    }
  }
  for (const id of state.runner.rig.resources.slice().sort()) {
    if (isConcealedRunnerResource(state, id)) continue;
    const definition = definitionFor(state, id);
    const corpTrashAbility = cardImplementationForDefinitionId(
      definition.id,
    )?.corpTrashInstalledRunnerSource;
    if (
      !corpTrashAbility ||
      corpTrashAbility.timing !== "corp_main" ||
      corpTrashAbility.target !== "source" ||
      corpGeneralCreditAvailability(state) < corpTrashAbility.cost.credits ||
      (corpTrashAbility.kind === "corp_trash_installed_runner_resource" &&
        runnerCorpTrashProhibition(state, id, "corp"))
    ) {
      continue;
    }
    const sourceCapability = engineCardByDefinitionId(definition.id)?.engine
      .corpTrashInstalledRunnerSource;
    if (!sourceCapability)
      throw Error("corp_source_resource_trash_canonical_capability_missing");
    const sourceAbilityId = canonicalCapabilityId(
      definition.id,
      sourceCapability.capabilityKey,
    );
    actions.push(
      action(
        state,
        "corp",
        "trigger_ability",
        corpTrashAbility.kind === "corp_return_installed_runner_resource"
          ? `${definition.title} auf die Hand zurückgeben`
          : `${definition.title} trashen`,
        id,
        [
          {
            clicks: corpTrashAbility.cost.clicks,
            credits: corpTrashAbility.cost.credits,
          },
        ],
        {
          cardId: id,
          corpAbility: "trash_installed_runner_resource_source",
          abilityKind: corpTrashAbility.kind,
          sourceDefinitionId: definition.id,
          trashCostPaid: corpTrashAbility.cost.credits,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: sourceCapability.capabilityKey,
          cardImplementationAbilityId: sourceAbilityId,
        },
        {
          abilityRef: { sourceCardInstanceId: id, sourceAbilityId },
          targetRequirements: [
            {
              id: "runnerResourceSource",
              kind: "card",
              side: "runner",
              zoneScope: ["runner.rig.resources"],
              visibility: "public",
            },
          ],
        },
      ),
    );
  }
  actions.push(...buildCorpTrashNewDataFortCreationLockActions(state));
  // Restricted actions may depend on the existence of an installation
  // (notably a forced grant). Always enumerate their complete menu.
  const includeHqInstalls =
    scope === "all" ||
    !!state.actionEconomy?.grants?.length ||
    edgerunnerTempsInstallActionsRemaining(state) > 0;
  for (const id of [...state.corp.hq, ...scoredAgendaHostedOperationIds(state)]) {
    const definition = definitionFor(state, id);
    const operationMinimumPlayCost =
      definition.type === "operation"
        ? minimumPlayCostCredits(definition)
        : undefined;
    if (
      definition.type === "operation" &&
      operationMinimumPlayCost !== undefined &&
      corpOperationCreditAvailability(state) >= operationMinimumPlayCost &&
      canPlayCorpOperation(state, definition)
    ) {
      const corpUtility = corpUtilityImplementationForDefinition(definition.id);
      if (corpUtility?.kind === "installed_hardware_trash_by_counter") {
        actions.push(
          ...hardwareTrashByCounterLegalActions(state, id, definition),
        );
        continue;
      }
      const implementationActions =
        host.corp.cardImplementationOperationLegalActions(
          state,
          id,
          definition,
        );
      const implementationOwnsLegalActionProjection =
        cardImplementationOwnsCorpOperationLegalActionProjection(
          host.cards.cardImplementationForDefinitionId(definition.id),
        );
      if (
        implementationActions.length > 0 ||
        implementationOwnsLegalActionProjection
      ) {
        actions.push(...implementationActions);
        continue;
      }
      const operationCapabilityBinding = corpOperationCapabilityBinding(
        definition,
        id,
      );
      const operationAction = action(
        state,
        "corp",
        "play_operation",
        `${definition.title} spielen`,
        id,
        [
          {
            clicks: corpUtility ? corpUtilityPlayClickCost(corpUtility) : 1,
            credits: fixedPlayCostCredits(definition),
          },
        ],
        {
          cardId: id,
          ...deterministicOnPlayResourcePayload(definition, "corp", state),
          ...operationCapabilityBinding?.payload,
        },
        operationCapabilityBinding
          ? { abilityRef: operationCapabilityBinding.abilityRef }
          : undefined,
      );
      if (
        corpUtility?.kind === "draw_corp_cards_then_shuffle_hq_card_into_rd"
      ) {
        operationAction.payload = {
          ...(operationAction.payload ?? {}),
          ...corpZoneTransitionProjectionPayload(
            quoteCorporateShuffleZoneTransition(
              state,
              operationAction,
              id,
              definition.id,
              corpUtility.drawCount,
            ),
          ),
        };
      }
      const scoreRecoveryQuote = quoteCorpScoreRecovery(
        state,
        operationAction,
        corpUtility,
        definitionFor,
      );
      if (scoreRecoveryQuote)
        operationAction.corpScoreRecoveryQuote = scoreRecoveryQuote;
      actions.push(operationAction);
    }
    if (includeHqInstalls && state.corp.hq.includes(id))
      actions.push(...buildCorpHqInstallActions(host, id));
  }
  const advanceQuote = basicAdvanceQuote(state);
  for (const server of state.corp.servers) {
    for (const id of server.root) {
      const definition = definitionFor(state, id);
      if (isInstalledCorpCardAdvanceable(state, id, definition)) {
        if (corpGeneralCreditAvailability(state) >= advanceQuote.credits) {
          const basic = action(
            state,
            "corp",
            "advance_card",
            `${definition.title} in ${server.label} advancen`,
            id,
            [{ clicks: 1, credits: advanceQuote.credits }],
            { cardId: id, ...advanceQuote.payload },
          );
          actions.push(basic, ...normalAdvanceMenuActions(state, basic));
        }
      }
      const rezAction = rootRezAction(id, server.label, definition);
      if (rezAction) actions.push(rezAction);
    }
  }
  appendCorpInstalledAbilityActions(host, actions);
  actions.push(...specialZoneHarnessActions(state, "corp"));
  actions.push(...endActions());
  if (edgerunnerTempsInstallActionsRemaining(state) > 0) {
    const grant = currentRestrictedActionGrant(
      state,
      "corp",
      RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall,
    );
    const sourceDefinitionId = grant?.sourceDefinitionId;
    const purgeConversion = grant?.conversions?.find(
      (conversion) => conversion.actionType === "purge_virus_counters",
    );
    if (!grant || !sourceDefinitionId)
      throw new Error(
        "Restricted install actions require their typed source definition.",
      );
    actions.push(
      action(
        state,
        "corp",
        "trigger_ability",
        "Edgerunner, Inc., Temps beenden",
        "game_rule",
        [],
        {
          actionEconomyAbility: "decline_edgerunner_temps_install_actions",
          sourceDefinitionId,
          ...restrictedInstallPayload(grant),
        },
      ),
    );
    return filterActionsForRestrictedExtraActions(
      state,
      "corp",
      actions
        .filter(
          (candidate) =>
            (candidate.type === "install_card" &&
              restrictedGrantAllowsInstall(
                grant,
                candidate,
                definitionFor(state, candidate.source).type,
              )) ||
            (candidate.type === "purge_virus_counters" &&
              purgeConversion !== undefined &&
              grant.remainingActions === purgeConversion.requiredActions) ||
            candidate.type === "end_turn" ||
            candidate.payload?.actionEconomyAbility ===
              "decline_edgerunner_temps_install_actions",
        )
        .map((candidate) => {
          if (
            candidate.type !== "install_card" &&
            candidate.type !== "purge_virus_counters"
          )
            return candidate;
          const payload = {
            ...candidate.payload,
            ...restrictedInstallPayload(grant),
            ...(candidate.type === "install_card"
              ? {
                  v1922EdgerunnerTempsInstallAction: true,
                  actionCapacityRestriction: "install_only",
                }
              : {
                  v1922EdgerunnerTempsPurgeAction: true,
                  actionCapacityRestriction: "forfeit_all_three_for_purge",
                  actionCapacityConversionRequiredActions:
                    purgeConversion!.requiredActions,
                }),
            actionCapacityAllowedActionType: candidate.type,
            actionCapacityReliability: "guaranteed",
            actionCapacityExpiresAt: grant.cleanupTiming,
          };
          return {
            ...candidate,
            payload,
            actionId: makeActionId(
              candidate.type,
              candidate.side,
              payload,
              candidate.source,
            ),
          };
        }),
    );
  }
  actions.push(...maintenanceRepairActions(state));
  return filterActionsForRestrictedExtraActions(state, "corp", actions).map(
    (candidate) => {
      const payment = quoteCorpOperationIceRezPayment(state, candidate);
      if (payment) candidate.corpIceRezPaymentQuote = payment;
      const quote = quoteCorpHostedCreditBankCycle(state, candidate);
      const freeRez = operationFreeRezRunQuotePayload(state, candidate);
      const paidRez = operationPaidRezRunQuotePayload(state, candidate);
      return quote || freeRez || paidRez
        ? {
            ...candidate,
            payload: {
              ...candidate.payload,
              ...(quote
                ? { hostedCreditBankCycleQuoteJson: JSON.stringify(quote) }
                : {}),
              ...freeRez,
              ...paidRez,
            },
          }
        : candidate;
    },
  );
}

function appendCorpInstalledAbilityActions(
  host: CorpMainActionGenerationHost,
  actions: LegalAction[],
): void {
  const state = host.state;
  const action = host.actions.buildLegalAction;
  const definitionFor = host.cards.definitionFor;
  const rezzedCorpRootCardIds = host.cards.rezzedCorpRootCardIds;
  const corpInstalledCardIds = host.cards.corpInstalledCardIds;
  const hasCorpUtilityKind = host.corp.hasCorpUtilityKind;
  const rezzedRootIds = rezzedCorpRootCardIds(state);
  const pushIceAbilityActions = host.abilities.bindTraceDamageActions(state);
  for (const id of state.corp.servers.flatMap(({ ice }) => ice)) {
    const source = state.cardInstances[id];
    if (source?.rezzed && !source.maintenance && source.controller === "corp" &&
        host.cards.cardImplementationForDefinitionId(source.definitionId)?.abilities?.some((ability) =>
          ability.kind === "activated" && ability.timing === "corp_main" &&
          ability.effects.some((effect) => effect.kind === "remove_all_counters_from_source_ice")))
      pushIceAbilityActions(actions, id);
  }
  if (rezzedRootIds.length === 0 && state.corp.scoreArea.length === 0) return;
  const pushTraceDamageActions = host.abilities.bindTraceDamageActions(state);
  let buildSpecialDamageActions:
    | ReturnType<
        CorpMainActionGenerationHost["abilities"]["bindSpecialDamageActions"]
      >
    | undefined;
  for (const assetId of rezzedRootIds.sort()) {
    const definition = definitionFor(state, assetId);
    actions.push(...mainRootSupportActions(state, assetId));
    for (const target of state.runner.rig.programs) {
      const quote = quoteCorpProgramInstallMarkerTrash(state, assetId, target);
      if (!quote || runnerCorpTrashProhibition(state, target, "corp")) continue;
      const targetTitle = definitionFor(state, target).title;
      actions.push(action(
        state, "corp", "trigger_ability",
        `${definition.title}: ${targetTitle} trashen`,
        assetId,
        [quote.cost],
        {
          cardId: assetId,
          targetCardId: target,
          sourceDefinitionId: quote.sourceDefinitionId,
          targetCardDefinitionId: quote.targetDefinitionId,
          corpAbility: "trash_software_marked_program",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: quote.capabilityKey,
          cardImplementationAbilityId: quote.sourceAbilityId,
        },
        {
          targetRequirements: [{
            id: "program",
            kind: "card",
            side: "runner",
            zoneScope: ["runner.rig.programs"],
            visibility: "public",
          }],
          abilityRef: { sourceCardInstanceId: assetId, sourceAbilityId: quote.sourceAbilityId },
        },
      ));
    }
    pushTraceDamageActions(actions, assetId);
    buildSpecialDamageActions ??=
      host.abilities.bindSpecialDamageActions(state);
    const specialDamageActions = buildSpecialDamageActions(assetId);
    if (specialDamageActions.handled)
      actions.push(...specialDamageActions.actions);
    if (
      hasCorpUtilityKind(
        state,
        assetId,
        "shuffle_hq_into_rd_then_draw_same_count",
      )
    ) {
      const shuffleRedrawAction = action(
        state,
        "corp",
        "gain_credit",
        `${definition.title}: HQ in R&D mischen und ziehen`,
        assetId,
        [{ clicks: 1 }],
        { cardId: assetId, v1917AssetAbility: "rescheduler_hq_shuffle_draw" },
      );
      const quote = quoteHqShuffleRedrawZoneTransition(
        state,
        shuffleRedrawAction,
        assetId,
        definition.id,
      );
      shuffleRedrawAction.payload = {
        ...(shuffleRedrawAction.payload ?? {}),
        ...corpZoneTransitionProjectionPayload(quote),
      };
      actions.push(shuffleRedrawAction);
    }
    if (hasCorpUtilityKind(state, assetId, "move_installed_corp_card_to_hq")) {
      for (const targetCardId of corpInstalledCardIds(state).sort()) {
        const targetDefinition = definitionFor(state, targetCardId);
        actions.push(
          action(
            state,
            "corp",
            "gain_credit",
            `${definition.title}: ${targetDefinition.title} nach HQ nehmen`,
            assetId,
            [{ clicks: 1 }],
            {
              cardId: assetId,
              v1951CorpUtilityAbility: "corp_installed_card_to_hq",
              targetCardId,
            },
          ),
        );
      }
    }
  }
  appendCorpScoredAgendaActions(host, actions, pushTraceDamageActions);
}

function appendCorpScoredAgendaActions(
  host: CorpMainActionGenerationHost,
  actions: LegalAction[],
  pushTraceDamageActions: ReturnType<
    CorpMainActionGenerationHost["abilities"]["bindTraceDamageActions"]
  >,
): void {
  const state = host.state;
  if (state.corp.scoreArea.length === 0) return;
  const buildScoredAgendaActions =
    host.agenda.bindScoredAgendaAbilityActions(state);
  for (const agendaId of state.corp.scoreArea.slice().sort()) {
    const scoredAgendaAbilityActions = buildScoredAgendaActions(agendaId);
    if (scoredAgendaAbilityActions.handled) {
      actions.push(...scoredAgendaAbilityActions.actions);
      continue;
    }
    pushTraceDamageActions(actions, agendaId);
  }
}

function optionalExtraActionOfferProjection(
  restriction: NonNullable<GameState["actionEconomy"]>["pendingOffer"] extends
    | { restriction: infer Restriction }
    | undefined
    ? Restriction
    : never,
): {
  actionCapacityRestriction: "unrestricted" | "install_only" | "run_only";
  actionCapacityAllowedActionType?: string;
} {
  if (restriction === "corp_install")
    return {
      actionCapacityRestriction: "install_only",
      actionCapacityAllowedActionType: "install_card",
    };
  if (restriction === "gain_credit")
    return {
      actionCapacityRestriction: "unrestricted",
      actionCapacityAllowedActionType: "gain_credit",
    };
  if (restriction === "draw_card")
    return {
      actionCapacityRestriction: "unrestricted",
      actionCapacityAllowedActionType: "draw_card",
    };
  if (restriction === "start_run" || restriction === "start_run_remote")
    return {
      actionCapacityRestriction: "run_only",
      actionCapacityAllowedActionType: "start_run",
    };
  return { actionCapacityRestriction: "unrestricted" };
}

function cardImplementationOwnsCorpOperationLegalActionProjection(
  implementation:
    | {
        abilities?: readonly {
          effects?: readonly { kind?: string }[];
          playSelection?: "choose_one";
        }[];
      }
    | undefined,
): boolean {
  return (
    implementation?.abilities?.some(
      (ability) =>
        ability.playSelection === "choose_one" ||
        ability.effects?.some(
          (effect) =>
            effect.kind === "free_rez_installed_ice_with_counters" ||
            effect.kind === "rez_installed_ice_with_credit_reduction",
        ),
    ) === true
  );
}
