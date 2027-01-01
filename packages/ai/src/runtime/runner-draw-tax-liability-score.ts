import {
  projectRunnerDrawTaxes,
  visibleRunnerDrawTaxSourceCosts,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  AiDecisionScoreComponent,
  LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { runnerDrawProjectionFor } from "../actions/action-economy-projection";
import { visibleRunnerDrawTaxSourceCount } from "./ai-feature-server";
import { currentRunnerDrawTaxQuote } from "../actions/runner-draw-tax-quote";

const DRAW_TAX_TAG_LIABILITY_VALUE = -900;

export function runnerDrawTaxLiabilityScoreComponent(
  input: AiDecisionInput,
  action: LegalAction,
  candidate?: ActionSemanticCandidate,
): AiDecisionScoreComponent | undefined {
  if (input.side !== "runner" || action.side !== "runner") return undefined;
  const projection = runnerDrawTaxLiabilityProjection(input, action, candidate);
  if (projection.knowledge === "unknown")
    throw Error(`runner_draw_tax_liability_quote_unknown:${projection.reason}`);
  const projectedTags = projection.projectedTagsAdded;
  if (projectedTags <= 0) return undefined;
  return {
    key: "runner_draw_tax_tag_liability",
    label: "Draw-Tax-Tag-Folgekosten",
    value: DRAW_TAX_TAG_LIABILITY_VALUE * projectedTags,
    reason: [
      `projected_tags:${projectedTags}`,
      `projected_credits_paid:${projection.projectedCreditsPaid}`,
      `current_tags:${Math.max(0, input.playerView.own.tags)}`,
    ].join(";"),
  };
}

export type RunnerDrawTaxLiabilityProjection =
  | {
      knowledge: "known";
      drawCount: number;
      sourceCount: number;
      projectedCreditsPaid: number;
      projectedTagsAdded: number;
      /** Exact signed normal-pool cost of the quoted resource/tax line. */
      liquidCreditCost?: number;
    }
  | {
      knowledge: "unknown";
      reason: string;
      drawCount: number;
      sourceCount: number;
      projectedCreditsPaid?: undefined;
      projectedTagsAdded?: undefined;
    };

/**
 * Side-safe worst-case quote for the visible per-card draw tax. The Engine
 * remains authoritative for each later choice; this projection only lets the
 * already owning plan compare current LegalActions before crossing the draw
 * boundary.
 */
export function runnerDrawTaxLiabilityProjection(
  input: AiDecisionInput,
  action: LegalAction,
  candidate?: ActionSemanticCandidate,
): RunnerDrawTaxLiabilityProjection {
  const quote = currentRunnerDrawTaxQuote(input, action);
  if (quote)
    return quote.complete
      ? {
          knowledge: "known",
          drawCount: quote.drawCount,
          sourceCount: quote.sourceCount,
          projectedCreditsPaid: quote.projectedCreditsPaid,
          projectedTagsAdded: quote.projectedTagsAdded,
          liquidCreditCost:
            quote.creditsBeforeAction -
            quote.creditsAfterResourceEffectsAndTaxes,
        }
      : {
          knowledge: "unknown",
          reason: quote.reason,
          drawCount: drawCountFor(action, candidate),
          sourceCount: visibleRunnerDrawTaxSourceCount(input),
        };
  const explicitTags = payloadNumber(action.payload?.drawTaxProjectedTagsAdded);
  const explicitCredits = payloadNumber(
    action.payload?.drawTaxProjectedCreditsPaid,
  );
  if (explicitTags !== undefined || explicitCredits !== undefined) {
    return {
      knowledge: "known",
      drawCount: drawCountFor(action, candidate),
      sourceCount: nonNegativePayloadNumber(action.payload?.drawTaxSourceCount),
      projectedCreditsPaid: explicitCredits ?? 0,
      projectedTagsAdded: explicitTags ?? 0,
    };
  }

  const drawCount = drawCountFor(action, candidate);
  const sourceCosts =
    drawCount > 0
      ? visibleRunnerDrawTaxSourceCosts(input.playerView.servers)
      : [];
  const sourceCount = sourceCosts.length;
  const actionCreditCost = action.costs.reduce(
    (sum, cost) => sum + Math.max(0, cost.credits ?? 0),
    0,
  );
  const availableCredits = Math.max(
    0,
    (input.playerView.own.credits ?? 0) - actionCreditCost,
  );
  const taxes = projectRunnerDrawTaxes(
    drawCount,
    sourceCosts,
    availableCredits,
  );
  const projectedCreditsPaid = taxes.creditsPaid;
  return {
    knowledge: "known",
    drawCount,
    sourceCount,
    projectedCreditsPaid,
    projectedTagsAdded: taxes.tagsAdded,
  };
}

function drawCountFor(
  action: LegalAction,
  candidate?: ActionSemanticCandidate,
): number {
  const runnerDrawProjection = runnerDrawProjectionFor(action);
  if (runnerDrawProjection) return runnerDrawProjection.projectedGrossDrawCount;
  const payloadDrawCount = [
    action.payload?.drawCardsAmount,
    action.payload?.drawAmount,
    action.payload?.drawCount,
  ]
    .map(payloadNumber)
    .find((value) => value !== undefined && value > 0);
  if (payloadDrawCount !== undefined) return payloadDrawCount;
  const projectedDrawCount = candidate?.economyProjection?.cardsDrawn;
  if (
    typeof projectedDrawCount === "number" &&
    Number.isFinite(projectedDrawCount) &&
    projectedDrawCount > 0
  ) {
    return projectedDrawCount;
  }
  return action.type === "draw_card" && action.source === "basic_action"
    ? 1
    : 0;
}

function payloadNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : undefined;
}

function nonNegativePayloadNumber(value: unknown): number {
  return payloadNumber(value) ?? 0;
}
