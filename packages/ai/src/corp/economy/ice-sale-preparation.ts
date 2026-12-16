import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { actionCreditCost } from "../../runtime/action-cost";
import { corpReservedScoreServerIds } from "../../runtime/corp-scoreline/score-hand-support";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { inspectIceSaleLayers } from "../defense/corp-ice-liquidation";
import { readEconomyInstallationPrice } from "./economy-signals";
import type { CorpEconomyDevelopmentSignal } from "./economy-types";

// Only the current setup step is an executable offer. A future sale requires
// a new action, a funding need and a fresh defense assessment on that board.
export function iceSalePreparations(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CorpPlanDomain,
): CorpEconomyDevelopmentSignal[] {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    view.own.clicks <= 0
  )
    return [];
  const owns = (id: number | undefined, signal: string) =>
    id !== undefined &&
    AI_HINTS_BY_CARD.get(id)?.functionSignals?.includes(signal);
  const roots = view.servers.flatMap((s) =>
    s.id === "archives" ? (s.archivesInstalledRoot ?? []) : s.root,
  );
  const source = (c: (typeof roots)[number]) =>
    c.known && owns(c.definitionId, "economy.own_rezzed_ice_liquidation");
  const inPlay = roots.filter(source);
  if (inPlay.some((c) => c.rezzed)) return [];
  const cards = inPlay.length ? inPlay : view.own.gripOrHq.filter(source);
  if (!cards.length) return [];

  const reserved = corpReservedScoreServerIds(input, domain.scoreProjects);
  const signals: CorpEconomyDevelopmentSignal[] = [];
  for (const card of cards) {
    const id = card.definitionId!;
    const sale = planningCardByDefinitionId(id)?.engine.abilities?.find(
      (a) =>
        a.kind === "activated" &&
        a.timing === "corp_main" &&
        a.costs.length === 1 &&
        a.costs[0]?.kind === "action" &&
        a.effects.length === 1 &&
        a.effects[0]?.kind === "trash_own_rezzed_ice_for_credits",
    );
    if (sale?.kind !== "activated") continue;
    const effect = sale.effects[0],
      price = sale.costs[0];
    if (
      effect?.kind !== "trash_own_rezzed_ice_for_credits" ||
      price?.kind !== "action"
    )
      continue;
    const phase = inPlay.length ? "rez" : "install";
    for (const action of input.legalActions) {
      if (
        action.source !== card.instanceId ||
        !actionMatchesCurrentDecision(input, action) ||
        action.type !== (phase === "install" ? "install_card" : "rez_card")
      )
        continue;
      const candidate = candidates.find((c) => c.actionId === action.actionId);
      if (
        !candidate ||
        candidate.sourceCardInstanceId !== card.instanceId ||
        candidate.sourceDefinitionId !== id
      )
        continue;
      const site = action.payload?.serverId;
      let rezCredits = actionCreditCost(action);
      if (phase === "install") {
        if (
          typeof site !== "string" ||
          reserved.has(site) ||
          action.payload?.placement !== "root"
        )
          continue;
        if (
          site !== "new_remote" &&
          !view.servers.some((s) => s.id === site && s.root.length === 0)
        )
          continue;
        if (
          typeof action.payload?.corpEconomyRootInstallationPriceJson !==
          "string"
        )
          throw Error("corp_ice_sale:missing_setup_price");
        const quote = readEconomyInstallationPrice(
          input,
          action,
          candidate,
          card,
          site,
        );
        if (!quote) continue;
        rezCredits = quote.rezCredits;
      }
      const layers = inspectIceSaleLayers(input, action, id);
      if (!layers) continue;
      const setupCreditCost =
        rezCredits + (phase === "install" ? actionCreditCost(action) : 0);
      signals.push({
        kind: "develop_campaign",
        phase,
        sourceInstanceId: card.instanceId,
        sourceDefinitionId: id,
        needId: "prepare-ice-sale:" + action.actionId,
        actionIds: [action.actionId],
        urgentForScore: false,
        evidenceCode: "corp_prepare_conditional_ice_sale",
        cadence: { kind: "ice_sale_preparation", maximumSetupExecutions: 1 },
        payback: {
          projectedCredits: 0,
          setupCreditCost,
          projectedNetCredits: 0 - setupCreditCost,
          horizonTurns: 0,
        },
        completion: {
          kind: "source_phase_reached",
          expectedState:
            phase === "install" ? "installed_unrezzed" : "installed_rezzed",
        },
        liquidation: {
          ...layers,
          saleClicks: price.amount,
          conditionalCredits: effect.gainCredits,
          recoveryInHand: view.own.gripOrHq.some(
            (c) => c.known && owns(c.definitionId, "ice.corp_recovery"),
          ),
          remainingRez: phase === "install" ? rezCredits : 0,
        },
      });
    }
  }
  return signals;
}
