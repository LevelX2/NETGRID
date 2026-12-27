import { decisionDerivedValue } from "../../decision-derived-cache";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";

import { readIceSaleQuote } from "../../actions/corp-ice-sale-quote";
import type { CorpIceSaleQuote } from "@netgrid/shared";

export function assessCorpIceLiquidation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  // Several beneficiaries may ask about the same legal offer. The residual
  // board assessment belongs to this decision and this exact quote only.
  const assessments = decisionDerivedValue(
    input,
    assessCorpIceLiquidation,
    () => new Map<LegalAction, ReturnType<typeof inspectCurrentSale>>(),
  );
  const prior = assessments.get(action);
  if (prior) return prior;
  const assessment = inspectCurrentSale(input, action);
  assessments.set(action, assessment);
  return assessment;
}

function inspectCurrentSale(
  input: AiDecisionInput,
  action: LegalAction,
): {
  status: "not_applicable" | "preserved" | "blocked" | "unknown";
  reason: string;
} {
  const source = input.playerView.servers
    .flatMap((s) =>
      s.id === "archives" ? (s.archivesInstalledRoot ?? []) : s.root,
    )
    .find((c) => c.instanceId === action.source);
  const ability = source?.definitionId
    ? planningCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
        (a) =>
          a.kind === "activated" &&
          a.capabilityKey === action.payload?.cardImplementationAbilityKey,
      )
    : undefined;
  const effect = ability?.effects.find(
    (e) => e.kind === "trash_own_rezzed_ice_for_credits",
  );
  if (!effect)
    return typeof action.payload?.targetCardId === "string" &&
      typeof action.payload?.gainedCredits === "number" &&
      input.playerView.servers.some((s) =>
        s.ice.some((c) => c.instanceId === action.payload?.targetCardId),
      )
      ? { status: "unknown", reason: "missing_liquidation_capability" }
      : { status: "not_applicable", reason: "not_ice_liquidation" };
  const server = input.playerView.servers.find((s) =>
    s.ice.some((c) => c.instanceId === action.payload?.targetCardId),
  );
  if (
    !server ||
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.payload?.gainedCredits !== effect.gainCredits
  )
    return { status: "unknown", reason: "missing_current_liquidation_binding" };
  const q = readIceSaleQuote(action, (c) => c);
  if (
    !q ||
    q.stage !== "sell" ||
    q.sourceDefinitionId !== source?.definitionId ||
    q.proceeds !== effect.gainCredits ||
    !source.rezzed ||
    !input.playerView.servers.some(
      (s) => s.id === q.targetServerId && s.root.includes(source),
    )
  )
    return { status: "unknown", reason: "unbound_sale_source" };
  if (!q.complete) return { status: "unknown", reason: q.reason };
  const path = q.choices[0]!;
  if (path.credits !== input.playerView.own.credits + effect.gainCredits)
    return { status: "unknown", reason: "sale_income_not_guaranteed" };
  return residualProtection(input, q, path);
}

// Project only the consequences of the already admitted current sale.
// Neither the physical layer nor the fort identifier belongs in the evaluator.
export function currentIceSaleConsequences(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = action.corpIceSaleQuote;
  if (q?.stage !== "sell") return;
  if (!q.complete) throw Error("corp_ice_sale:missing_current_projection");
  const path = q.choices[0]!;
  const position = input.playerView.servers
    .find((s) => s.id === path.server)
    ?.ice.findIndex((c) => c.instanceId === path.ice);
  const remaining = path.board.servers.find((s) => s.id === path.server)?.ice;
  if (position === undefined || position < 0 || !remaining)
    throw Error("corp_ice_sale:unbound_current_layer");
  return {
    position,
    proceeds: q.proceeds,
    remaining: remaining.map((c) =>
      c.rezzed
        ? {
            strength: c.effectiveRunQuote!.effectiveStrength,
            subroutines: c.effectiveRunQuote!.subroutines.length,
          }
        : null,
    ),
  };
}

// Only a freshly bound sale can fund a plan. The conditional forecast
// tells the strategy which preparations could still lead to a safe sale.
export function inspectIceSaleLayers(
  input: AiDecisionInput,
  action: LegalAction,
  definition: number,
) {
  const layers = input.playerView.servers.flatMap((s) =>
    s.ice.length < 2 ? [] : s.ice.filter((c) => c.known && c.rezzed),
  );
  if (!layers.length) return;
  const q = readIceSaleQuote(action, (c) => c);
  if (
    !q ||
    q.stage === "sell" ||
    q.sourceDefinitionId !== definition ||
    !actionMatchesCurrentDecision(input, action)
  )
    throw Error("corp_ice_sale:missing_setup_projection");
  const paths = q.complete
    ? q.choices
        .filter((t) => layers.some((c) => c.instanceId === t.ice))
        .map((t) => ({ t, result: residualProtection(input, q, t) }))
    : [];
  const viable = paths.filter(({ result }) => result.status === "preserved");
  const currentProtection: "preserved" | "blocked" | "unknown" = viable.length
    ? "preserved"
    : !paths.length || paths.some(({ result }) => result.status === "unknown")
      ? "unknown"
      : "blocked";
  return {
    eligibleLayers: layers.length,
    currentProtection,
    projectedSales: paths.length,
    protectedSales: viable.length,
    creditsAfterSale: viable.length
      ? Math.max(...viable.map((x) => x.t.credits))
      : null,
    clicksAfterSale: viable.length
      ? Math.min(...viable.map((x) => x.t.clicks))
      : null,
  };
}

// Private targets only. The evaluator receives counts and consequences.
export function protectedSaleTargets(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = readIceSaleQuote(action, (c) => c);
  if (!q || q.stage === "sell" || !actionMatchesCurrentDecision(input, action))
    throw Error("corp_ice_sale:missing_setup_projection");
  if (!q.complete) return [];
  return q.choices.filter(
    (t) => residualProtection(input, q, t).status === "preserved",
  );
}

type Complete = Extract<CorpIceSaleQuote, { complete: true }>;
function residualProtection(
  input: AiDecisionInput,
  q: Complete,
  t: Complete["choices"][number],
): { status: "unknown" | "blocked" | "preserved"; reason: string } {
  const view = input.playerView,
    server = view.servers.find((s) => s.id === t.server);
  const unknown = {
    status: "unknown",
    reason: "unbound_post_sale_path",
  } as const;
  if (
    !server ||
    !server.ice.some((c) => c.instanceId === t.ice && c.known && c.rezzed) ||
    server.ice.some((c) => c.rezzed && !c.effectiveRunQuote) ||
    t.clicks !== view.own.clicks - q.setupClicks - q.saleClicks
  )
    return unknown;
  if (server.ice.length === 1)
    return { status: "blocked", reason: "last_defense_layer" };
  const remaining = t.board.servers.find((s) => s.id === t.server)?.ice;
  if (!remaining) return unknown;
  for (const before of view.servers) {
    const after = t.board.servers.find((s) => s.id === before.id);
    const expected = before.ice.filter((c) => c.instanceId !== t.ice);
    if (
      !after ||
      after.ice.length !== expected.length ||
      after.ice.some((c, i) => {
        const prior = expected[i]!;
        return (
          c.instanceId !== prior.instanceId ||
          c.definitionId !== prior.definitionId ||
          c.rezzed !== prior.rezzed ||
          (before.id !== t.server &&
            c.rezzed &&
            JSON.stringify(c.effectiveRunQuote) !==
              JSON.stringify(prior.effectiveRunQuote))
        );
      })
    )
      return unknown;
  }
  if (
    t.board.runnerRig.length !== view.opponent.rig?.length ||
    t.board.runnerRig.some(
      (c, i) =>
        c.instanceId !== view.opponent.rig?.[i]?.instanceId ||
        c.definitionId !== view.opponent.rig?.[i]?.definitionId,
    )
  )
    return unknown;
  const opponent = input.playerView.opponent;
  if (
    opponent.rig === undefined ||
    input.playerView.runnerNextTurnCreditClicks === undefined
  )
    return { status: "unknown", reason: "missing_runner_preparation_facts" };
  const protection = assessCorpScoreProtection({
    serverIce: remaining,
    runnerRig: t.board.runnerRig,
    runnerSetAside: input.playerView.specialZones?.setAside ?? [],
    ...(opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: opponent.memoryUsed }
      : {}),
    ...(opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: opponent.memoryLimit }
      : {}),
    runnerCredits: opponent.credits,
    ...(input.playerView.activeSide === "corp" &&
    input.playerView.phase !== "run"
      ? {
          runnerCreditPoolHorizon: "next_runner_turn" as const,
          runnerPublicPreparedBreakers:
            visibleRunnerHeapBreakerPreparations(input),
        }
      : {}),
    runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
      t.board.runnerRig,
      input.playerView.runnerNextTurnCreditClicks,
    ),
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return protection.knowledge === "unknown"
    ? { status: "unknown", reason: protection.unknownReason }
    : protection.protectsScore
      ? {
          status: "preserved",
          reason: "remaining_projected_path_blocks_prepared_runner",
        }
      : { status: "blocked", reason: "remaining_path_allows_access" };
}
