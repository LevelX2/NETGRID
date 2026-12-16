import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type {
  CorpCombination,
  CorpCombinationKind,
} from "../simulation/corp-deck-combinations";
import type { CorpStrategicOffer } from "./corp-strategic-offers";

type Place = "hq" | "scored" | "root" | "ice";
type Known = { card: VisibleCard; where: Place; site?: string; index?: number };

function ownMaterial(input: AiDecisionInput) {
  const v = input.playerView;
  const rows: Known[] = [];
  for (const card of v.own.gripOrHq) rows.push({ card, where: "hq" });
  for (const card of v.own.scoreArea) rows.push({ card, where: "scored" });
  for (const server of v.servers) {
    // Archives exposes the discard pile in root, including former rez flags.
    const installed =
      server.id === "archives"
        ? (server.archivesInstalledRoot ?? [])
        : server.root;
    for (const card of installed)
      rows.push({ card, where: "root", site: server.id });
    server.ice.forEach((card, index) =>
      rows.push({ card, index, where: "ice", site: server.id }),
    );
  }
  return rows.filter((x) => x.card.known && x.card.definitionId !== undefined);
}
function signals(x: Known) {
  const hint = AI_HINTS_BY_CARD.get(x.card.definitionId!);
  if (!hint || hint.side !== "corp") throw Error("corp_ability:unbound_source");
  return new Set(hint.functionSignals);
}

function offered(a: LegalAction, kind: CorpCombinationKind) {
  if (kind === "extra_click") return a.type === "play_operation";
  if (a.type !== "activated_card_ability" && a.type !== "play_operation")
    return false;
  const card = a.payload?.cardImplementationAbilityKey;
  return typeof card === "string" && card.length > 0;
}

// A current action on an accelerator still leaves the choice of a particular
// target to its owner. No target, price or result is inferred for a later step.
function supports(a: LegalAction, x: Known, kind: CorpCombinationKind) {
  if (a.source !== x.card.instanceId || !offered(a, kind)) return false;
  if (kind === "extra_click") return x.where === "hq";
  const key = a.payload?.cardImplementationAbilityKey;
  const ability = planningCardByDefinitionId(
    x.card.definitionId!,
  )?.engine.abilities?.find((t) => t.capabilityKey === key);
  return (
    ability?.effects.some(
      (e) =>
        e.kind ===
        (kind === "transfer"
          ? "move_advancement_counters"
          : "distribute_advancement_counters"),
    ) === true
  );
}

type Evidence = "held" | "prepared" | "live";
function readiness(
  kind: CorpCombinationKind,
  source: Known,
  target: Known,
  action: LegalAction,
  site: string | null,
  legal: readonly LegalAction[],
  rows: Known[],
  offer: CorpStrategicOffer,
): Evidence | null {
  const s = source.card,
    t = target.card;
  const from = s.instanceId === action.source;
  const installing = action.type === "install_card";
  const agendaInPlay =
    target.where === "root" || (target.where === "hq" && !from && installing);
  switch (kind) {
    case "discount_scored":
    case "discount_fort": {
      if (from || !agendaInPlay) return null;
      const active =
        kind === "discount_scored"
          ? source.where === "scored"
          : source.where === "root" &&
            s.rezzed &&
            source.site === (target.site ?? site);
      if (!active) return source.where === "hq" ? "held" : null;
      return target.where === "root" && (t.agendaDifficultyModifier ?? 0) < 0
        ? "live"
        : "prepared";
    }
    case "transfer":
    case "placement":
    case "extra_click": {
      if (!agendaInPlay && !(kind === "extra_click" && target.where === "hq"))
        return null;
      if (
        kind === "transfer" &&
        !(
          source.where === "root" &&
          s.rezzed &&
          (s.advancementCounters ?? 0) > 0
        )
      )
        return null;
      if (from) return supports(action, source, kind) ? "live" : null;
      // Test the remaining budget, never spend a credit twice or infer a
      // second legal action in a hypothetical state.
      if (
        legal.some(
          (a) =>
            supports(a, source, kind) &&
            actionCreditCost(a) <=
              offer.forecast.remainingCredits.minimum -
                (offer.forecast.reserve?.requiredCredits ?? 0) &&
            actionClickCost(a) <=
              offer.forecast.remainingClicks.minimum -
                (offer.forecast.reserve?.requiredClicks ?? 0),
        )
      )
        return "prepared";
      return source.where === "hq" ? "held" : null;
    }
    case "installment":
      if (from)
        return action.type === "play_operation" &&
          target.where === "ice" &&
          t.rezzed === false &&
          action.payload?.targetCardId === t.instanceId
          ? "live"
          : null;
      return source.where === "hq" && installing && target.where === "hq"
        ? "held"
        : null;
    case "score_rez":
    case "score_boost":
    case "score_fort":
    case "score_reveal": {
      if (!from) {
        if (!installing || source.where !== "root" || kind === "score_boost")
          return null;
        return "prepared";
      }
      if (target.where !== "ice") return null;
      if (kind === "score_rez" && t.rezzed !== false) return null;
      if (kind === "score_boost" && !t.rezzed) return null;
      return "prepared";
    }
    case "convert_agendas":
      return from && target.where === "hq" ? "prepared" : null;
    case "ice_sale":
      return from &&
        offer.liquidation &&
        target.where === "ice" &&
        t.rezzed &&
        rows.some(
          (r) =>
            r.where === "ice" &&
            r.site === target.site &&
            r.card.instanceId !== t.instanceId,
        )
        ? "prepared"
        : null;
    case "ice_chain": {
      // Only an outer lock directly in front of this rezzed card.
      if (!from || !installing || target.site !== site || !t.rezzed)
        return null;
      return target.index ===
        rows.filter((r) => r.site === site && r.where === "ice").length - 1
        ? "prepared"
        : null;
    }
  }
}

// Keep definition and instance keys on this side of the evaluator boundary.
export function corpAbilityEvidence(
  input: AiDecisionInput,
  links: readonly CorpCombination[],
  binding: { action: string; site: string | null },
  offer: CorpStrategicOffer,
  preferred: CorpCombinationKind | null,
) {
  const a = input.legalActions.find((t) => t.actionId === binding.action);
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, a) ||
    actionClickCost(a) !== offer.immediate.clicks ||
    actionCreditCost(a) !== offer.immediate.credits
  )
    throw Error("corp_ability:action_binding");
  const legal = input.legalActions.filter((t) =>
    actionMatchesCurrentDecision(input, t),
  );
  const rows = ownMaterial(input);
  const chosen = rows.find((x) => x.card.instanceId === a.source);
  const ids = chosen ? signals(chosen) : new Set<string>();
  const held = new Set<CorpCombinationKind>(),
    prepared = new Set<CorpCombinationKind>(),
    live = new Set<CorpCombinationKind>();
  if (chosen)
    for (const link of links) {
      const id = chosen.card.definitionId;
      if (id !== link.source && id !== link.partner) continue;
      for (const other of rows) {
        if (
          other === chosen ||
          a.costs.some(
            (c) =>
              c.trashInstalledCardId === other.card.instanceId ||
              c.derezCardId === other.card.instanceId,
          )
        )
          continue;
        const source = id === link.source ? chosen : other;
        const target = source === chosen ? other : chosen;
        if (
          source.card.definitionId !== link.source ||
          target.card.definitionId !== link.partner
        )
          continue;
        const r = readiness(
          link.kind,
          source,
          target,
          a,
          binding.site,
          legal,
          rows,
          offer,
        );
        if (r === "live") live.add(link.kind);
        if (r === "prepared") prepared.add(link.kind);
        if (r === "held") held.add(link.kind);
      }
    }
  const install = a.type === "install_card",
    rez = a.type === "rez_card" || a.type === "rez_ice";
  const pay = a.payload?.cardImplementationAdvancementCounterCost;
  const competing =
    ids.has("score.transfer_existing_counters") &&
    ids.has("economy.spend_advancement") &&
    typeof pay === "number" &&
    pay > 0 &&
    rows.some(
      (r) =>
        r.where === "root" &&
        r.card.type === "agenda" &&
        legal.some(
          (o) => o.type === "advance_card" && o.source === r.card.instanceId,
        ),
    );
  const losesIncome =
    (install || rez) &&
    rows.some(
      (r) =>
        r.where === "scored" &&
        signals(r).has("economy.lost_on_install_or_rez") &&
        legal.some(
          (o) =>
            o.type === "activated_card_ability" &&
            o.source === r.card.instanceId,
        ),
    );
  const clickPayout =
    ids.has("economy.hosted_action_payout") &&
    a.type === "activated_card_ability" &&
    (offer.funding?.gain ?? 0) > 0;
  const surplusClicks =
    ids.has("score.net_extra_action") && a.type === "play_operation";
  return {
    held: [...held].filter((k) => !live.has(k) && !prepared.has(k)).sort(),
    prepared: [...prepared].filter((k) => !live.has(k)).sort(),
    live: [...live].sort(),
    reviewed:
      preferred !== null && (live.has(preferred) || prepared.has(preferred)),
    sharedCounter: competing,
    expiresIncome: losesIncome,
    clickPayout,
    surplusClicks,
    requiresPriorInstall: install && ids.has("score.requires_prior_install"),
    laterPayout:
      (install || rez) &&
      (ids.has("economy.hosted_turn_payout") ||
        ids.has("economy.hosted_action_payout")),
    scoreIncome: chosen?.card.type === "agenda" && ids.has("score.credit_gain"),
    conditionalStop:
      chosen?.card.type === "ice" && ids.has("corp_ice.conditional_end_run"),
    rezIncome: chosen?.card.type === "ice" && ids.has("economy.rez_income"),
  };
}
export type CorpAbilityEvidence = ReturnType<typeof corpAbilityEvidence>;
