import {
  activeCorpScoredTitleDifficultySources,
  corpHasScoredAgendaTitle,
} from "../../mechanics/corp-scored-agenda-history";
import { remainingScoredAgendaPoints } from "../state/corp-agenda-point-cost";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../ability-engine/definition-types";
import { agendaScoreRestrictionMet } from "../../mechanics/agenda-scoring-restrictions";
import { startScoredAgendaStartDrawChoice } from "./scored-agenda/scored-agenda-start-draw-choice-sequence";
import { applyScoredAgendaDirectEffects } from "./scored-agenda/scored-agenda-direct-effect-registry";
import type {
  ScoredAgendaFlowHost,
  ScoredAgendaFlowResult,
  ScoredAgendaPayload,
} from "./scored-agenda/scored-agenda-flow-host";
import { resolveScoredAgendaFlowChoice } from "./scored-agenda/scored-agenda-flow-choice-registry";
import { resolveScoredAgendaScoreTime } from "./scored-agenda/scored-agenda-score-time-registry";
import {
  offerRunnerScoreBonusResponse,
  resolveRunnerScoreBonusResponse,
} from "./scored-agenda/runner-score-bonus-interrupt";

export { startScoredAgendaStartDrawChoice };
export type {
  ScoredAgendaFlowHost,
  ScoredAgendaFlowResult,
  ScoredAgendaPayload,
} from "./scored-agenda/scored-agenda-flow-host";

export function scoreAgenda(
  host: ScoredAgendaFlowHost,
  cardId: CardInstanceId,
): ScoredAgendaFlowResult {
  const state = host.state;
  const legalAction = host.legalAction;
  const onCorpTurn = state.activeSide === "corp";
  const definition = host.cards.definitionFor(cardId);
  if (definition.type !== "agenda")
    throw new Error("Nur Agendas koennen gescored werden.");
  const instanceBefore = host.cards.mustInstance(cardId);
  const requiredDifficulty = host.cards.effectiveAgendaDifficulty(cardId);
  if (instanceBefore.advancementCounters < requiredDifficulty)
    throw new Error("Agenda hat nicht genug Advancements.");
  if (!agendaScoreRestrictionMet(state, cardId))
    throw new Error("agenda_score_restricted_this_turn");
  if (
    legalAction &&
    instanceBefore.zone.side === "corp" &&
    instanceBefore.zone.zone === "serverRoot"
  ) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      scoredFromServerId: instanceBefore.zone.serverId,
    };
  }
  if (legalAction?.type === "score_agenda" && legalAction.side === "corp") {
    const titleSources = activeCorpScoredTitleDifficultySources(state);
    if (titleSources.length > 0) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        sameTitleScoreDifficultySourceDefinitionIds: titleSources
          .map(({ sourceDefinitionId }) => sourceDefinitionId)
          .join(","),
        sameTitleScoreDifficultyIncrease: titleSources.reduce(
          (sum, { modifier }) => sum + modifier.amount, 0,
        ),
        sameTitleScorePreviouslyScored: corpHasScoredAgendaTitle(state, definition),
        sameTitleScoreActualRequirement: requiredDifficulty,
      };
    }
  }
  const wasAsset = host.cards.effectiveHasSubtype(cardId, "asset");
  const scoredAgendaSubtypesBefore = [
    ...new Set(
      state.corp.scoreArea.flatMap((id) => {
        const prior = host.cards.definitionFor(id);
        return prior.type === "agenda" ? prior.subtypes : [];
      }),
    ),
  ];
  host.zones.removeFromAllZones(cardId);
  state.corp.scoreArea.push(cardId);
  state.cardInstances[cardId] = {
    ...host.cards.mustInstance(cardId),
    controller: "corp",
    faceup: true,
    rezzed: true,
    zone: { side: "corp", zone: "scoreArea" },
    scoredAtStateVersion: state.stateVersion + 1,
  };
  if (host.cards.hasSubtype(definition, "black_ops")) {
    host.flags.markScoredBlackOpsAgendaThisTurn();
  }
  // The printed points are earned even if the Runner cancels the bonus.
  if (
    onCorpTurn &&
    legalAction?.type === "score_agenda" &&
    legalAction.side === "corp"
  )
    legalAction.payload = {
      ...legalAction.payload,
      corpScoredAssetAgenda: wasAsset,
      corpAgendaPointsAtScore: remainingScoredAgendaPoints(
        definition.agendaPoints,
        host.cards.mustInstance(cardId),
      ),
    };
  if (
    legalAction &&
    offerRunnerScoreBonusResponse(host, {
      agendaBefore: instanceBefore,
      requiredDifficulty,
      scoredAgendaSubtypesBefore,
      scoreAction: { ...legalAction, payload: { ...legalAction.payload } },
    })
  ) {
    return {
      handled: true,
      stateChanged: true,
      agendaInstanceId: cardId,
      agendaDefinitionId: definition.id,
      ...(state.pendingChoice ? { pendingChoice: state.pendingChoice } : {}),
    };
  }
  return finishScoreBonus(
    host,
    cardId,
    definition,
    instanceBefore,
    requiredDifficulty,
    scoredAgendaSubtypesBefore,
  );
}

function finishScoreBonus(
  host: ScoredAgendaFlowHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  instanceBefore: CardInstance,
  requiredDifficulty: number,
  scoredAgendaSubtypesBefore: readonly string[],
): ScoredAgendaFlowResult {
  const { state, legalAction } = host;
  const bonusPoolBefore = state.corpBonusAgendaPoints ?? 0;
  const scoredAgenda = host.cards.scoredAgendaForDefinition(definition);
  const directEffectResult = applyScoredAgendaDirectEffects({
    host,
    cardId,
    definition,
    instanceBefore,
    requiredDifficulty,
    scoredAgenda,
    legalAction,
  });
  const bonusAgendaPoints = directEffectResult.bonusAgendaPoints ?? 0;
  const overadvancedBy = directEffectResult.overadvancedBy ?? 0;
  host.effects.executeOnScore(definition, cardId);
  startScoreTimeChoices(
    host,
    cardId,
    definition,
    instanceBefore,
    requiredDifficulty,
    scoredAgenda,
    scoredAgendaSubtypesBefore,
  );
  if (typeof legalAction?.payload?.corpAgendaPointsAtScore === "number")
    legalAction.payload.corpAgendaPointsAtScore =
      remainingScoredAgendaPoints(
        definition.agendaPoints,
        host.cards.mustInstance(cardId),
      ) + Math.max(0, (state.corpBonusAgendaPoints ?? 0) - bonusPoolBefore);
  host.zones.cleanupEmptyRemotes();
  const result: ScoredAgendaFlowResult = {
    handled: true,
    stateChanged: true,
    agendaInstanceId: cardId,
    agendaDefinitionId: definition.id,
    bonusAgendaPoints,
    overadvancedBy,
  };
  if (state.pendingChoice) result.pendingChoice = state.pendingChoice;
  if (legalAction?.payload)
    result.resolvedPayload = legalAction.payload as ScoredAgendaPayload;
  return result;
}

function startScoreTimeChoices(
  host: ScoredAgendaFlowHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  instanceBefore: CardInstance,
  requiredDifficulty: number,
  scoredAgenda: CardScoredAgendaImplementation | undefined,
  scoredAgendaSubtypesBefore: readonly string[],
): void {
  const legalAction = host.legalAction;
  if (!legalAction) return;
  if (
    scoredAgenda &&
    resolveScoredAgendaScoreTime({
      host,
      cardId,
      definition,
      instanceBefore,
      requiredDifficulty,
      scoredAgendaSubtypesBefore,
      legalAction,
      scoredAgenda,
    })
  )
    return;
}

export function handleScoredAgendaFlowChoice(
  host: ScoredAgendaFlowHost,
): ScoredAgendaFlowResult {
  const response = resolveRunnerScoreBonusResponse(host);
  if (response) {
    if (!response.prevented) {
      const { receipt } = response;
      const agenda = receipt.agendaBefore.instanceId;
      const originAction: import("@netgrid/shared").LegalAction = {
        ...receipt.scoreAction,
        payload: { ...receipt.scoreAction.payload },
        resolvedEffects: [],
      };
      if (!host.continueScoreWithAction)
        throw Error("SCORE_BONUS_OWNER_MISSING");
      finishScoreBonus(
        host.continueScoreWithAction(originAction),
        agenda,
        host.cards.definitionFor(agenda),
        receipt.agendaBefore,
        receipt.requiredDifficulty,
        receipt.scoredAgendaSubtypesBefore,
      );
      if (host.legalAction) {
        host.legalAction.payload = {
          ...host.legalAction.payload,
          ...originAction.payload,
          ...(typeof originAction.payload?.corpAgendaPointsAtScore ===
            "number" &&
          typeof receipt.scoreAction.payload?.corpAgendaPointsAtScore ===
            "number"
            ? {
                corpDeferredScoreBonus:
                  originAction.payload.corpAgendaPointsAtScore -
                  receipt.scoreAction.payload.corpAgendaPointsAtScore,
              }
            : {}),
        };
        (host.legalAction.resolvedEffects ??= []).push(
          ...(originAction.resolvedEffects ?? []),
        );
      }
    } else {
      host.zones.cleanupEmptyRemotes();
    }
    return { handled: true, stateChanged: true };
  }
  if (resolveScoredAgendaFlowChoice(host)) {
    const result: ScoredAgendaFlowResult = {
      handled: true,
      stateChanged: true,
    };
    if (host.legalAction?.payload)
      result.resolvedPayload = host.legalAction.payload as ScoredAgendaPayload;
    return result;
  }
  return { handled: false };
}
