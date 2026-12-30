import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  LegalAction,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import { markScoredAgendaInstallRezCreditAvailableOnScore } from "./scored-agenda-install-rez-credit-sequence";
import { resolveScoreCreditSwingOnScore } from "./score-credit-swing-sequence";
import { applyDirectScoreEconomyEffects } from "./direct-score-economy-effects";
import { applyOveradvanceScoreEffects } from "./overadvance-score-effects";
import { applySequencePayloadPatch } from "./scored-agenda-sequence-types";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import { clearPurgeableRunnerVirusCounters } from "../../turn/turn-basic-execution";

export type ScoredAgendaDirectEffectContext = {
  host: ScoredAgendaFlowHost;
  cardId: CardInstanceId;
  definition: CardDefinition;
  instanceBefore: CardInstance;
  requiredDifficulty: number;
  legalAction: LegalAction | undefined;
  scoredAgenda: CardScoredAgendaImplementation | undefined;
};

export type ScoredAgendaDirectEffectResult = {
  bonusAgendaPoints?: number;
  overadvancedBy?: number;
};

export type ScoredAgendaDirectEffectResolver = {
  id: string;
  kind?: CardScoredAgendaImplementation["kind"];
  mode: "agenda_kind" | "definition_fallback";
  resolveOnScore: (
    context: ScoredAgendaDirectEffectContext,
  ) => ScoredAgendaDirectEffectResult | void;
};

export const SCORED_AGENDA_DIRECT_EFFECT_RESOLVERS: readonly ScoredAgendaDirectEffectResolver[] =
  [
    {
      id: "overadvance_score_effects",
      mode: "definition_fallback",
      resolveOnScore: (context) =>
        applyOveradvanceScoreEffects(
          context.host,
          context.cardId,
          context.instanceBefore,
          context.requiredDifficulty,
          context.scoredAgenda,
          context.legalAction,
        ),
    },
    {
      id: "fixed_bonus_agenda_points_score_effect",
      kind: "fixed_bonus_agenda_points_on_score",
      mode: "agenda_kind",
      resolveOnScore: ({ host, cardId, legalAction, scoredAgenda }) => {
        if (scoredAgenda?.kind !== "fixed_bonus_agenda_points_on_score") return;
        host.counters.setCardCounter(cardId, "agenda", scoredAgenda.amount);
        if (legalAction) {
          applySequencePayloadPatch(legalAction, {
            fixedBonusAgendaPoints: scoredAgenda.amount,
            bonusAgendaPoints: scoredAgenda.amount,
          });
        }
        return { bonusAgendaPoints: scoredAgenda.amount };
      },
    },
    {
      id: "gain_credits_on_score_effect",
      kind: "gain_credits_on_score",
      mode: "agenda_kind",
      resolveOnScore: (context) =>
        applyDirectScoreEconomyEffects(
          context.host,
          context.cardId,
          context.definition,
          context.scoredAgenda,
          context.legalAction,
        ),
    },
    {
      id: "gain_credits_per_scored_agenda_point_on_score_effect",
      kind: "gain_credits_per_scored_agenda_point_on_score",
      mode: "agenda_kind",
      resolveOnScore: (context) =>
        applyDirectScoreEconomyEffects(
          context.host,
          context.cardId,
          context.definition,
          context.scoredAgenda,
          context.legalAction,
        ),
    },
    {
      id: "add_counters_on_score_effect",
      kind: "add_counters_on_score",
      mode: "agenda_kind",
      resolveOnScore: (context) =>
        applyDirectScoreEconomyEffects(
          context.host,
          context.cardId,
          context.definition,
          context.scoredAgenda,
          context.legalAction,
        ),
    },
    {
      id: "start_draw_skip_fund_on_score",
      kind: "corp_start_turn_spend_counter_to_skip_base_draw",
      mode: "agenda_kind",
      resolveOnScore: ({
        host,
        cardId,
        legalAction,
        scoredAgenda,
        definition,
      }) => {
        if (
          scoredAgenda?.kind !==
          "corp_start_turn_spend_counter_to_skip_base_draw"
        )
          return;
        const amount = scoredAgenda.countersOnScore;
        if (!Number.isSafeInteger(amount) || amount <= 0)
          throw Error("score_draw_skip_counter_count_invalid");
        host.counters.addCardCounter(cardId, scoredAgenda.counterType, amount);
        if (legalAction)
          legalAction.resolvedEffects = [
            ...(legalAction.resolvedEffects ?? []),
            {
              effectId: `score.draw_skip_counters.${definition.id}`,
              kind: "counter_change",
              visibility: "public",
              side: "corp",
              reason: "mandatory_draw_skip_funded",
              amount,
              counterType: scoredAgenda.counterType,
              addedCounterAmount: amount,
              remainingCounters: host.counters.cardCounter(
                cardId,
                scoredAgenda.counterType,
              ),
              sourceDefinitionId: definition.id,
              sourceTitle: definition.title,
            },
          ];
      },
    },
    {
      id: "scored_agenda_install_rez_credit_score_effect",
      kind: "scored_agenda_credit_until_install_or_rez",
      mode: "agenda_kind",
      resolveOnScore: ({ host, cardId, legalAction, scoredAgenda }) => {
        if (scoredAgenda?.kind !== "scored_agenda_credit_until_install_or_rez")
          return;
        markScoredAgendaInstallRezCreditAvailableOnScore(
          host,
          cardId,
          legalAction,
        );
      },
    },
    {
      id: "score_credit_swing_threshold_effect",
      kind: "score_credit_swing_if_corp_credit_threshold_met",
      mode: "agenda_kind",
      resolveOnScore: ({
        host,
        cardId,
        definition,
        legalAction,
        scoredAgenda,
      }) => {
        if (
          scoredAgenda?.kind !==
          "score_credit_swing_if_corp_credit_threshold_met"
        )
          return;
        resolveScoreCreditSwingOnScore(
          host,
          cardId,
          definition,
          legalAction,
          scoredAgenda,
        );
      },
    },
    {
      id: "purge_runner_virus_counters_and_prevent_next_effect",
      kind: "purge_runner_virus_counters_and_prevent_next",
      mode: "agenda_kind",
      resolveOnScore: ({ host, legalAction, scoredAgenda }) => {
        if (
          scoredAgenda?.kind !== "purge_runner_virus_counters_and_prevent_next"
        )
          return;
        const removed = clearPurgeableRunnerVirusCounters(host.state);
        const existing = Math.max(
          0,
          Math.floor(host.state.corpRunnerVirusCounterPreventionCharges ?? 0),
        );
        host.state.corpRunnerVirusCounterPreventionCharges =
          existing + Math.max(0, Math.floor(scoredAgenda.preventCount));
        if (legalAction) {
          applySequencePayloadPatch(legalAction, {
            runnerVirusCountersPurged: removed.total,
            runnerVirusCounterPurgeSummary: removed.publicSummary,
            runnerVirusCounterPreventionChargesAdded: scoredAgenda.preventCount,
            corpRunnerVirusCounterPreventionChargesAfter:
              host.state.corpRunnerVirusCounterPreventionCharges,
          });
        }
      },
    },
  ];

export function findScoredAgendaDirectEffectResolvers(
  scoredAgenda: CardScoredAgendaImplementation | undefined,
): readonly ScoredAgendaDirectEffectResolver[] {
  return SCORED_AGENDA_DIRECT_EFFECT_RESOLVERS.filter(
    (resolver) =>
      resolver.mode === "definition_fallback" ||
      (resolver.kind !== undefined && resolver.kind === scoredAgenda?.kind),
  );
}

export function applyScoredAgendaDirectEffects(
  context: ScoredAgendaDirectEffectContext,
): ScoredAgendaDirectEffectResult {
  const result: ScoredAgendaDirectEffectResult = {
    bonusAgendaPoints: 0,
    overadvancedBy: 0,
  };
  for (const resolver of findScoredAgendaDirectEffectResolvers(
    context.scoredAgenda,
  )) {
    const resolverResult = resolver.resolveOnScore(context);
    if (resolverResult?.bonusAgendaPoints !== undefined) {
      result.bonusAgendaPoints =
        (result.bonusAgendaPoints ?? 0) + resolverResult.bonusAgendaPoints;
    }
    if (resolverResult?.overadvancedBy !== undefined) {
      result.overadvancedBy = resolverResult.overadvancedBy;
    }
  }
  return result;
}
