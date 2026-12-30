import type {
  CardDefinition,
  CardInstanceId,
  LegalAction,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import { applySequencePayloadPatch } from "./scored-agenda-sequence-types";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import { scoreCreditSwingOutcome } from "./score-credit-outcome";
import { appendScoreCreditEffect } from "./score-credit-gain";

type ScoreCreditSwingScoredAgenda = Extract<
  CardScoredAgendaImplementation,
  { kind: "score_credit_swing_if_corp_credit_threshold_met" }
>;

export function resolveScoreCreditSwingOnScore(
  host: ScoredAgendaFlowHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  legalAction: LegalAction | undefined,
  scoredAgenda: ScoreCreditSwingScoredAgenda,
): void {
  const corpCreditsBefore = host.state.corp.credits;
  const threshold = scoredAgenda.threshold;
  const gainAmount = scoredAgenda.gainAmount;
  const { thresholdMet } = scoreCreditSwingOutcome(
    corpCreditsBefore,
    scoredAgenda,
  );
  const credited = thresholdMet
    ? host.credits.gainCorpCredits(cardId, gainAmount)
    : 0;
  if (!thresholdMet) host.credits.loseAllCorpCredits();
  if (legalAction) {
    applySequencePayloadPatch(legalAction, {
      scoreCreditSwingThreshold: threshold,
      scoreCreditSwingCreditsBefore: corpCreditsBefore,
      scoreCreditSwingThresholdMet: thresholdMet,
      ...(credited !== undefined ? { onScoreGainCredits: credited } : {}),
      onScoreLostAllCredits: !thresholdMet,
      corpCreditsAfter: host.state.corp.credits,
    });
    if (credited === undefined) return;
    if (thresholdMet) {
      appendScoreCreditEffect(legalAction, {
        effectId: `${definition.id}.score.credit_swing.gain_credits`,
        kind: "gain_credits",
        amount: credited,
        definition,
      });
    } else if (corpCreditsBefore > 0) {
      appendScoreCreditEffect(legalAction, {
        effectId: `${definition.id}.score.credit_swing.lose_credits`,
        kind: "lose_credits",
        amount: corpCreditsBefore,
        definition,
      });
    }
  }
}
