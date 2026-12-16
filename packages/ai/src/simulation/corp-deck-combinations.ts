import type { CardDefinitionId } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { printedSubtypeMatches } from "../corp-deck-functions";
import type { corpDeckInventory } from "./corp-deck-tools";

type Inventory = ReturnType<typeof corpDeckInventory>;
type Row = Inventory["cards"][number];

export type CorpCombinationKind =
  | "discount_scored"
  | "discount_fort"
  | "extra_click"
  | "transfer"
  | "placement"
  | "installment"
  | "score_rez"
  | "score_boost"
  | "score_fort"
  | "score_reveal"
  | "convert_agendas"
  | "ice_sale"
  | "ice_chain";

export type CorpCombination = {
  source: CardDefinitionId;
  partner: CardDefinitionId;
  kind: CorpCombinationKind;
  sourceCopies: number;
  partnerCopies: number;
};

// Compile possible pairs from the private list once. No assertion about a
// hand, available targets, effective prices or the number of playable lines.
export function corpDeckCombinations(inventory: Inventory) {
  const links: CorpCombination[] = [];
  for (const source of inventory.cards) {
    const id = source.cardId;
    const hint = AI_HINTS_BY_CARD.get(id);
    const card = planningCardByDefinitionId(id);
    if (!hint || !card || card.side !== "corp" || hint.cardType !== source.type)
      throw Error("corp_combinations:missing_facts");
    const has = (s: string) => hint.functionSignals?.includes(s);
    const scored = card.engine.scoredAgenda;
    for (const target of inventory.cards) {
      const remaining = target.quantity - Number(id === target.cardId);
      if (remaining <= 0) continue;
      function link(kind: CorpCombinationKind) {
        links.push({
          source: id,
          partner: target.cardId,
          kind,
          sourceCopies: source.quantity,
          partnerCopies: remaining,
        });
      }
      if (target.type === "agenda") {
        if (source.discountTargets.includes(target.cardId)) {
          for (const m of source.agendaDiscounts) {
            if (
              m.subtype !== null &&
              !printedSubtypeMatches(target.subtypes, m.subtype)
            )
              continue;
            if (m.activeWhile === "scored" && !m.sameServer)
              link("discount_scored");
            else if (m.activeWhile === "rezzed" && m.sameServer)
              link("discount_fort");
            else throw Error("corp_combinations:discount_scope");
          }
        }
        if (has("score.hq_agenda_conversion")) link("convert_agendas");
        if (has("score.net_extra_action")) link("extra_click");
        if (source.tools.includes("transfer")) link("transfer");
        if (source.tools.includes("distribute")) link("placement");
      }
      if (target.type === "ice") {
        if (source.tools.includes("installment")) link("installment");
        if (has("economy.own_rezzed_ice_liquidation")) link("ice_sale");
        if (has("score.rez_unrezzed_ice")) link("score_rez");
        if (has("score.strengthen_rezzed_ice")) link("score_boost");
        if (has("score.strengthen_fort")) link("score_fort");
        if (
          has("score.income_from_installed_subtype") &&
          scored?.kind === "reveal_installed_ice_subtype_for_credits" &&
          printedSubtypeMatches(target.subtypes, scored.subtype)
        )
          link("score_reveal");
        if (has("corp_ice.next_ice_break_lock") && stoppingIce(target))
          link("ice_chain");
      }
    }
  }
  return links;
}

function stoppingIce(card: Row) {
  return AI_HINTS_BY_CARD.get(card.cardId)?.functionSignals?.includes(
    "ice.etr",
  );
}
