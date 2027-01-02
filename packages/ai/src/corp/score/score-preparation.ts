import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";
import { knownCorpRdDefinitionCounts } from "../defense/corp-central-defense-facts-adapter";
import {
  campaignIceProtection,
  type FortBreachCost,
} from "../defense/corp-server-protection-reserve";
import { termBudget } from "../../corp-deck-playbook";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { visibleInstalledRoot } from "../../visible-installed-root";

const cache = Symbol("next score preparation");

// A repeatable, single-target effect can save an action. A split placement,
// extra cost, or an operation in hand does not certify this infrastructure.
function placement(card: VisibleCard) {
  if (!card.definitionId || card.type !== "asset") return;
  const abilities = planningCardByDefinitionId(card.definitionId)?.engine
    .abilities;
  if (abilities?.length !== 1) return;
  const a = abilities[0]!;
  if (
    a.kind !== "activated" ||
    a.timing !== "corp_main" ||
    a.effects.length !== 1 ||
    a.costs.some((c) => c.kind !== "credit" && c.kind !== "action")
  )
    return;
  const effect = a.effects[0]!;
  if (
    effect.kind !== "distribute_advancement_counters" ||
    effect.target !== "installed_advanceable_cards" ||
    effect.distribution !== "single_target"
  )
    return;
  const clicks = a.costs.reduce(
    (n, c) => n + (c.kind === "action" ? c.amount : 0),
    0,
  );
  const credits = a.costs.reduce(
    (n, c) => n + (c.kind === "credit" ? c.amount : 0),
    0,
  );
  if (clicks === 1 && effect.amount > clicks)
    return { credits, markers: effect.amount };
}

interface Preparation {
  target: number;
  hits: number;
  stock: number;
  protected: boolean;
  price: number;
  ready: number;
  reserve: number;
  cost: number;
}

// A known agenda is one opportunity, regardless of the number of copies.
// Only the unknown mandatory draw uses the composition of R&D.
function demand(
  input: AiDecisionInput,
  installed: VisibleCard[],
  clicks: number,
) {
  const needs: number[] = [];
  if (installed.length) {
    for (const card of installed) {
      if (!card.advancementRequirement) continue;
      const remaining =
        card.advancementRequirement - (card.advancementCounters ?? 0);
      if (remaining > 1) needs.push(remaining);
    }
    return { needs, count: 1 };
  }
  const eligible = (id: number, requirement: number) =>
    requirement >= clicks &&
    !AI_HINTS_BY_CARD.get(id)?.functionSignals?.includes(
      "score.requires_prior_install",
    );
  const held = input.playerView.own.gripOrHq.filter((c) => c.type === "agenda");
  if (held.length) {
    for (const c of held)
      if (
        c.definitionId &&
        c.advancementRequirement &&
        eligible(c.definitionId, c.advancementRequirement)
      )
        needs.push(c.advancementRequirement);
    return { needs, count: 1 };
  }
  const stock = knownCorpRdDefinitionCounts(input);
  if (!stock) return;
  let count = 0;
  for (const [id, copies] of stock) {
    count += copies;
    if (!copies) continue;
    const card = planningCardFactsByDefinitionId(id);
    if (
      card?.type !== "agenda" ||
      !card.advancementRequirement ||
      !eligible(id, card.advancementRequirement)
    )
      continue;
    for (let i = 0; i < copies; i++) needs.push(card.advancementRequirement);
  }
  if (count === input.playerView.own.stackOrRdCount) return { needs, count };
}

// This is an option, not a quoted future play. Conversion always needs
// a fresh Score path when the target and actual resources are known.
export function scorePreparation(input: AiDecisionInput) {
  return decisionDerivedValue(input, cache, () => {
    const { own, servers } = input.playerView;
    const clicks = own.corpFutureFlexibleClicks?.[0];
    if (
      input.profileId !== "corp-maestro-v0.1-hard" ||
      !clicks ||
      clicks < 2 ||
      !own.stackOrRdCount ||
      own.corpEndTurnCreditObligation?.creditsDue
    )
      return;
    const sites = servers.filter((s) => isRemoteServerId(s.id));
    const roots = sites.flatMap((s) => visibleInstalledRoot(s));
    if (roots.some((c) => placement(c))) return;
    const installed = roots.filter((c) => c.type === "agenda");
    const banks = roots.filter((c) => c.counterBankPreparationQuote);
    // Do not attribute the same future click to multiple installed banks.
    if (banks.length > 1) return;
    const bank = banks[0];
    if (
      !bank &&
      (installed.length || own.gripOrHq.some((c) => c.type === "agenda"))
    )
      return;
    const tools = bank
      ? [bank]
      : own.gripOrHq.filter(
          (c) => c.counterBankPreparationQuote || placement(c),
        );
    if (!tools.length) return;
    const goals = demand(input, installed, clicks);
    if (!goals?.needs.length) return;
    const { needs, count } = goals;
    const minimum = Math.min(...needs);
    const ordinary = clicks - (installed.length ? 1 : 2);
    const funds = termBudget(input, own.credits);
    if (!funds.covered) return;
    const result = new Map<string, Preparation>();
    for (const source of tools)
      for (const site of sites) {
        if (
          !site.ice.length ||
          (bank ? !site.root.includes(bank) : site.root.length > 0)
        )
          continue;
        const transfer = readCorpCounterBankPreparationQuote(
          input,
          source,
          bank ? "installed_root" : "corp_hq",
          site.id,
        );
        const direct = placement(source);
        if ((!direct && !transfer) || source.rezCost === undefined) continue;
        const ready = transfer?.advancementCounters ?? 0;
        const target = transfer ? Math.max(2, minimum - ordinary) : 0;
        const remaining = Math.max(0, target - ready);
        // After placement preserve only a usable transfer. Do not buy new
        // counters instead of advancing the installed target.
        if (
          (installed.length && remaining) ||
          (!bank && transfer && remaining + 1 > own.clicks)
        )
          continue;
        const markers = direct?.markers ?? Math.max(target, ready);
        if (minimum > ordinary + markers) continue;
        const fixed =
          (source.rezzed ? 0 : source.rezCost) +
          remaining +
          (direct?.credits ?? 0);
        const cost = fixed + Math.max(0, minimum - markers);
        if (funds.creditsAfter < cost) continue;
        let breach: FortBreachCost | undefined;
        const proof = campaignIceProtection(
          input,
          site,
          cost + funds.due,
          (t) => {
            breach = t;
          },
          true,
        );
        if (
          !proof ||
          (proof.status !== "funded" &&
            (proof.status !== "contestable" || !breach))
        )
          continue;
        const protectedSite = proof.status === "funded";
        const price = (breach?.cashSpent ?? 0) + (source.trashCost ?? 0);
        if (
          !protectedSite &&
          (!price || remaining > own.clicks - Number(!bank))
        )
          continue;
        const reserve =
          proof.reserved +
          (proof.status === "funded" ? proof.iceCredits : breach!.rez);
        const advances = Math.min(
          ordinary,
          funds.creditsAfter - reserve - fixed,
        );
        if (advances < 0) continue;
        const hits = Math.min(
          count,
          needs.filter((n) => n <= advances + markers).length,
        );
        if (!hits) continue;
        result.set(source.instanceId + ":" + site.id, {
          target,
          hits,
          stock: count,
          protected: protectedSite,
          price,
          ready,
          reserve,
          cost,
        });
      }
    return result;
  });
}
