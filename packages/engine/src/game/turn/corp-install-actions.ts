import { corpRootDepartureQuote } from "../install/corp-root-departure";
import type {
  CardInstanceId,
  CorpAgendaInstallScoreHorizonPayload,
  CorpServer,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION } from "@netgrid/shared";
import { effectiveAgendaDifficulty } from "../../ability-engine/effective-values";
import {
  corpIcePostInstallRezProjectionPayload,
  projectCorpIceRezCostAfterInstall,
} from "../payment";
import {
  definitionFor,
  serverDifficultyIncreaseFromRunCounters,
} from "../view/card-view";
import { guaranteedNextCorpTurnFlexibleClicks } from "../turn/corp-future-action-budget";
import { buildLegalAction } from "./action-builders";
import { visibleCorpIcePostInstallRunQuote } from "../view/visible-post-rez-run-quote";
import { withHostedCreditReservePreparation } from "../economy/hosted-credit-reserve-quote";
import { corpIcePlacementRunProjectionPayload } from "../view/corp-ice-placement-run-projection";
import { projectRootRezCostAfterInstall } from "../payment/root-support-post-install-rez-quote";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export type CorpInstallServerRef = Pick<CorpServer, "id" | "label">;

export type CorpIceInstallCostDetails = {
  baseCost: number;
  additionalCost: number;
  reduction: number;
  reductionSourceDefinitionIds?: string;
  increaseSourceDefinitionIds?: string;
  totalCost: number;
};

export type CorpRootInstallOptions = {
  replacesRootAsset?: boolean;
  replacesRegion?: boolean;
  nodeToReplace?: CardInstanceId;
  replacementPosition?: number;
};

export function buildCorpNewRemoteIceInstallAction(
  state: GameState,
  cardId: CardInstanceId,
): LegalAction {
  const rezProjection = projectCorpIceRezCostAfterInstall(
    state,
    cardId,
    "new_remote",
  );
  const runProjection = rezProjection.complete
    ? visibleCorpIcePostInstallRunQuote(
        state,
        cardId,
        "new_remote",
        rezProjection.projectedServerId,
      )
    : undefined;
  const action = buildLegalAction(
    state,
    "corp",
    "install_card",
    "ICE vor neuem Remote installieren",
    cardId,
    [{ clicks: 1 }],
    {
      cardId,
      serverId: "new_remote",
      placement: "ice",
      ...corpIcePostInstallRezProjectionPayload(rezProjection),
      ...(runProjection?.complete
        ? {
            postInstallEffectiveRunQuoteJson: JSON.stringify(
              runProjection.effectiveRunQuote,
            ),
          }
        : {}),
    },
  );
  return withIcePostInstallFortQuote(state, action);
}

export function buildCorpServerIceInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  server: CorpInstallServerRef,
  cost: CorpIceInstallCostDetails,
  iceInstallIndex?: number,
): LegalAction {
  const rezProjection = projectCorpIceRezCostAfterInstall(
    state,
    cardId,
    server.id,
  );
  const runProjection = rezProjection.complete
    ? visibleCorpIcePostInstallRunQuote(
        state,
        cardId,
        server.id,
        rezProjection.projectedServerId,
        iceInstallIndex,
      )
    : undefined;
  const action = buildLegalAction(
    state,
    "corp",
    "install_card",
    `ICE vor ${server.label} installieren`,
    cardId,
    [{ clicks: 1, ...(cost.totalCost > 0 ? { credits: cost.totalCost } : {}) }],
    {
      cardId,
      serverId: server.id,
      placement: "ice",
      ...(iceInstallIndex !== undefined ? { iceInstallIndex } : {}),
      iceInstallBaseCost: cost.baseCost,
      iceInstallAdditionalCost: cost.additionalCost,
      iceInstallReduction: cost.reduction,
      ...(cost.reductionSourceDefinitionIds
        ? {
            iceInstallReductionSourceDefinitionIds:
              cost.reductionSourceDefinitionIds,
          }
        : {}),
      ...(cost.increaseSourceDefinitionIds
        ? {
            iceInstallIncreaseSourceDefinitionIds:
              cost.increaseSourceDefinitionIds,
          }
        : {}),
      iceInstallTotalCost: cost.totalCost,
      ...corpIcePostInstallRezProjectionPayload(rezProjection),
      ...(runProjection?.complete
        ? {
            postInstallEffectiveRunQuoteJson: JSON.stringify(
              runProjection.effectiveRunQuote,
            ),
          }
        : {}),
    },
  );
  return withIcePostInstallFortQuote(state, action);
}

function withIcePostInstallFortQuote(
  state: GameState,
  action: LegalAction,
): LegalAction {
  const projection = corpIcePlacementRunProjectionPayload(state, action);
  return projection
    ? {
        ...action,
        payload: {
          ...action.payload,
          ...projection,
        },
      }
    : action;
}

export function buildCorpNewRemoteRootInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  installCost: number,
): LegalAction {
  const rootRez = projectRootRezCostAfterInstall(state, cardId, "new_remote");
  return buildLegalAction(
    state,
    "corp",
    "install_card",
    "Karte in neuem Remote installieren",
    cardId,
    [{ clicks: 1, ...(installCost > 0 ? { credits: installCost } : {}) }],
    {
      cardId,
      serverId: "new_remote",
      placement: "root",
      ...(rootRez ? corpIcePostInstallRezProjectionPayload(rootRez) : {}),
      ...corpAgendaInstallScoreHorizonPayload(state, cardId, "new_remote"),
    },
  );
}

export function buildCorpServerRootInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  server: CorpInstallServerRef,
  installCost: number,
  options: CorpRootInstallOptions = {},
): LegalAction {
  const rootRez = projectRootRezCostAfterInstall(state, cardId, server.id);
  const departingIds = options.nodeToReplace
    ? [options.nodeToReplace]
    : options.replacesRootAsset
      ? (state.corp.servers.find((s) => s.id === server.id)?.root ?? []).filter(
          (id) => definitionFor(state, id).type === "asset",
        )
      : [];
  const rootDepartureDrawCount = departingIds.reduce(
    (sum, id) =>
      sum + (corpRootDepartureQuote(state, id, "overwrite")?.amount ?? 0),
    0,
  );
  return withHostedCreditReservePreparation(
    state,
    buildLegalAction(
      state,
      "corp",
      "install_card",
      `Karte in ${server.label} installieren`,
      cardId,
      [{ clicks: 1, ...(installCost > 0 ? { credits: installCost } : {}) }],
      {
        cardId,
        serverId: server.id,
        placement: "root",
        ...(rootRez ? corpIcePostInstallRezProjectionPayload(rootRez) : {}),
        ...(options.replacesRootAsset
          ? { rootReplacement: "asset_to_agenda" }
          : {}),
        ...(options.nodeToReplace
          ? {
              rootReplacement: "asset_to_asset",
              replacedRootCardId: options.nodeToReplace,
              ...(options.replacementPosition !== undefined
                ? {
                    replacedRootCardTitle: definitionFor(
                      state,
                      options.nodeToReplace,
                    ).title,
                    replacedRootCardPosition: options.replacementPosition,
                  }
                : {}),
            }
          : {}),
        ...(rootDepartureDrawCount > 0
          ? {
              rootDepartureDrawCount,
              rootDepartureDrawDeckout:
                rootDepartureDrawCount > state.corp.rd.length,
            }
          : {}),
        ...(options.replacesRegion ? { regionReplacementWarning: true } : {}),
        ...corpAgendaInstallScoreHorizonPayload(state, cardId, server.id),
      },
    ),
  );
}

function corpAgendaInstallScoreHorizonPayload(
  state: GameState,
  cardId: CardInstanceId,
  targetServerId: ServerId,
): CorpAgendaInstallScoreHorizonPayload | Record<string, never> {
  const instance = state.cardInstances[cardId];
  if (!instance) return {};
  const definition = definitionFor(state, cardId);
  if (definition.type !== "agenda") return {};

  const projectedState =
    targetServerId === "new_remote"
      ? state
      : projectAgendaIntoExistingServer(state, cardId, targetServerId);
  const advancementRequirement = effectiveAgendaDifficulty(
    {
      definitionFor,
      serverDifficultyIncreaseFromRunCounters,
    },
    projectedState,
    cardId,
  );
  const maximumCurrentTurnAdvances = Math.min(
    advancementRequirement,
    Math.max(0, Math.floor(state.corp.clicks) - 1),
  );
  const remainingAdvancesAfterCurrentTurn = Math.max(
    0,
    advancementRequirement - maximumCurrentTurnAdvances,
  );
  const nextCorpTurnGuaranteedFlexibleClicks =
    guaranteedNextCorpTurnFlexibleClicks(state);
  const binding = {
    agendaInstallScoreHorizonQuoteSchemaVersion:
      CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
    agendaInstallScoreHorizonQuoteCardId: cardId,
    agendaInstallScoreHorizonQuoteTargetServerId: targetServerId,
    agendaInstallScoreHorizonQuoteExpiresAtStateVersion: state.stateVersion,
    agendaInstallScoreHorizonQuoteAdvancementRequirement:
      advancementRequirement,
    agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances:
      maximumCurrentTurnAdvances,
    agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn:
      remainingAdvancesAfterCurrentTurn,
    agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks:
      nextCorpTurnGuaranteedFlexibleClicks,
    ...(cardImplementationForDefinitionId(definition.id)?.scoreRestriction
      ?.kind === "not_installed_this_turn"
      ? {
          agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn:
            true as const,
        }
      : {}),
  } as const;
  if (
    remainingAdvancesAfterCurrentTurn > nextCorpTurnGuaranteedFlexibleClicks
  ) {
    return {
      ...binding,
      agendaInstallScoreHorizonQuoteComplete: false,
      agendaInstallScoreHorizonQuoteReason: "not_completable_by_next_corp_turn",
    };
  }
  return {
    ...binding,
    agendaInstallScoreHorizonQuoteComplete: true,
  };
}

function projectAgendaIntoExistingServer(
  state: GameState,
  cardId: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
): GameState {
  const instance = state.cardInstances[cardId]!;
  return {
    ...state,
    cardInstances: {
      ...state.cardInstances,
      [cardId]: {
        ...instance,
        zone: { side: "corp", zone: "serverRoot", serverId },
      },
    },
    corp: {
      ...state.corp,
      servers: state.corp.servers.map((server) =>
        server.id === serverId && !server.root.includes(cardId)
          ? { ...server, root: [...server.root, cardId] }
          : server,
      ),
    },
  };
}
