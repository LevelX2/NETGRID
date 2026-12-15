import {
  planningCardByDefinitionId,
  type PlanningCardView,
} from "@netgrid/cards/planning";
import type { DeckSnapshot } from "@netgrid/decks";
import type { CardDefinitionId } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { corpScoredActionIncomeProfile } from "../corp/economy/repeatable-income-profile";
import {
  hasCorpCounterTransfer,
  installmentOperation,
  shortScoreRequirement,
} from "../corp-deck-playbook";

// These are static relationships, never quotes or claims about a current hand.
type Entry = DeckSnapshot["cards"][number];
type Source = { entry: Entry; card: PlanningCardView };

function sources(deck: DeckSnapshot): Source[] {
  return [...deck.cards]
    .sort((a, b) => a.cardId - b.cardId)
    .map((entry) => {
      const card = planningCardByDefinitionId(entry.cardId);
      if (
        !card ||
        card.side !== "corp" ||
        card.cardDefinitionId !== entry.cardId
      )
        throw Error("corp_preparation:missing_card_facts:" + entry.cardId);
      return { entry, card };
    });
}

function readTools({ entry: { cardId }, card }: Source) {
  const hint = AI_HINTS_BY_CARD.get(cardId);
  const abilities = card.engine.abilities;
  const { numeric } = card.engine.characteristics;
  const ice = card.cardType === "ice";
  const agenda = card.cardType === "agenda";
  const installedIncome =
    card.cardType === "asset" &&
    hint?.strategySupportPairs?.some(
      (pair) =>
        pair.strategyId === "corp.asset_economy" &&
        pair.roleDetail === "installed_economy_engine",
    );
  const effects =
    abilities?.flatMap((a) =>
      a.kind === "activated" || a.kind === "on_play" ? [...a.effects] : [],
    ) ?? [];
  const roles = {
    ice,
    agenda,
    shortAgenda:
      agenda && shortScoreRequirement(numeric.advancementRequirement),
    installment: installmentOperation(cardId),
    transfer: hasCorpCounterTransfer(cardId),
    distribute: effects.some(
      (e) =>
        e.kind === "distribute_advancement_counters" &&
        e.target === "installed_advanceable_cards",
    ),
    extraActions: effects.some(
      (e) => e.kind === "gain_actions" && e.recipient !== "runner",
    ),
    operationIncome:
      card.cardType === "operation" &&
      effects.some(
        (e) => e.kind === "gain_credits" && e.recipient !== "runner",
      ),
    counterIncome:
      abilities?.some(
        (a) =>
          a.kind === "activated" &&
          a.costs.some((c) => c.kind === "advancement_counter") &&
          a.effects.some(
            (e) => e.kind === "gain_credits" && e.recipient !== "runner",
          ),
      ) === true,
    scoredIncome: agenda && !!corpScoredActionIncomeProfile(cardId),
    assetIncome: installedIncome === true,
    draw: effects.some(
      (e) => e.kind === "draw_cards" && e.recipient !== "runner",
    ),
    iceDiscount:
      card.engine.modifiers?.some(
        (m) =>
          (m.kind === "rez_cost" || m.kind === "install_cost") &&
          m.operation === "reduce" &&
          m.appliesTo.cardType === "ice",
      ) === true,
  };
  return (Object.keys(roles) as (keyof typeof roles)[]).filter(
    (key) => roles[key],
  );
}

type Tool = ReturnType<typeof readTools>[number];

export function corpDeckInventory(deck: DeckSnapshot) {
  const all = sources(deck);
  const ice = all.filter((s) => s.card.cardType === "ice");
  const cards = all.map((s) => {
    const { entry, card } = s;
    const { numeric, playCost, subtypes } = card.engine.characteristics;
    return {
      cardId: entry.cardId,
      quantity: entry.quantity,
      type: card.cardType,
      tools: readTools(s),
      subtypes: [...subtypes],
      printed: {
        rez: numeric.rezCost,
        play: structuredClone(playCost),
        advance: numeric.advancementRequirement,
      },
      // An activated source can consume the very counters another line needs.
      // Keep costs with each ability rather than adding up incompatible gains.
      abilities: (card.engine.abilities ?? []).flatMap((a) => {
        if (a.kind !== "activated" && a.kind !== "on_play") return [];
        const effects = a.effects.filter(
          (e) =>
            e.kind === "distribute_advancement_counters" ||
            e.kind === "move_advancement_counters" ||
            e.kind === "free_rez_installed_ice_with_counters" ||
            ((e.kind === "gain_actions" ||
              e.kind === "gain_credits" ||
              e.kind === "take_hosted_credits" ||
              e.kind === "draw_cards") &&
              e.recipient !== "runner"),
        );
        return effects.length
          ? [
              {
                kind: a.kind,
                timing: a.kind === "activated" ? a.timing : "on_play",
                costs: structuredClone(a.costs),
                condition: structuredClone(a.condition ?? null),
                effects: structuredClone(effects),
              },
            ]
          : [];
      }),
      rules: card.cardRulesFingerprint,
      annotations: card.planningAnnotationsFingerprint,
    };
  });

  // Preserve the activation and server restrictions. Printed subtypes cannot
  // prove that a later subtype or server choice will be legal or advantageous.
  const discounts = all.flatMap(({ entry, card }) => {
    const rows: {
      source: CardDefinitionId;
      kind: "install_cost" | "rez_cost";
      amount: number;
      activeWhile: "installed" | "rezzed" | "scored";
      subtype: string | null;
      requiresSubtypeChoice: boolean;
      sameServer: boolean;
      requiresServerChoice: boolean;
      targets: CardDefinitionId[];
      targetCopies: number;
    }[] = [];
    for (const m of card.engine.modifiers ?? []) {
      if (
        (m.kind !== "rez_cost" && m.kind !== "install_cost") ||
        m.operation !== "reduce" ||
        m.appliesTo.cardType !== "ice"
      )
        continue;
      const subtype = m.kind === "rez_cost" ? m.appliesTo.subtype : undefined;
      const eligible = ice.filter(
        (s) =>
          subtype === undefined ||
          s.card.engine.characteristics.subtypes.includes(subtype),
      );
      rows.push({
        source: entry.cardId,
        kind: m.kind,
        amount: m.amount,
        activeWhile: m.activeWhile,
        subtype: subtype ?? null,
        requiresSubtypeChoice:
          m.kind === "rez_cost" && m.appliesTo.selectedSubtypeAsSource === true,
        sameServer: m.appliesTo.sameServerAsSource === true,
        requiresServerChoice:
          m.kind === "install_cost" &&
          m.appliesTo.selectedServerAsSource === true,
        targets: eligible.map((s) => s.entry.cardId),
        targetCopies: eligible.reduce((n, s) => n + s.entry.quantity, 0),
      });
    }
    return rows;
  });
  return { cards, discounts };
}

type Inventory = ReturnType<typeof corpDeckInventory>;

export function corpToolGroup(inventory: Inventory, ...tools: Tool[]) {
  // A dual-purpose card contributes at most once to this pool.
  const rows = inventory.cards.filter((c) =>
    c.tools.some((t) => tools.includes(t)),
  );
  return {
    tools,
    copies: rows.reduce((n, c) => n + c.quantity, 0),
    sources: rows.map((c) => c.cardId),
  };
}
