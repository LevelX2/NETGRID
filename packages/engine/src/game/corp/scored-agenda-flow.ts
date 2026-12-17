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
  const wasAsset = host.cards.effectiveHasSubtype(cardId, "asset");
  const bonusPoolBefore = state.corpBonusAgendaPoints ?? 0;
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
  if (
    legalAction?.type === "score_agenda" &&
    legalAction.side === "corp" &&
    onCorpTurn
  )
    legalAction.payload = {
      ...legalAction.payload,
      corpScoredAssetAgenda: wasAsset,
      corpAgendaPointsAtScore:
        remainingScoredAgendaPoints(
          definition.agendaPoints,
          host.cards.mustInstance(cardId),
        ) + Math.max(0, (state.corpBonusAgendaPoints ?? 0) - bonusPoolBefore),
    };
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
