import {
  apply,
  offer,
} from "../../../../../tests/maintenance-window/incident-log/fixture";
import { getLegalActions } from "@netgrid/engine";
import { expect } from "vitest";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function deck(id: string, side: DeckDefinition["side"]): DeckDefinition {
  const entry = catalog.decks.find(
    (candidate) => candidate.standardDeckId === id,
  );
  if (!entry || entry.side !== side) throw new Error("Missing deck " + id);
  return {
    id,
    side,
    name: entry.name,
    identity: entry.identityCardId,
    cards: entry.cards.map(({ cardId, quantity }) => ({
      id: cardId,
      quantity,
    })),
  };
}

export const runnerDeck = deck(
  "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
  "runner",
);
export const corpDeck = deck("standard_corp_zoll_oder_zunder", "corp");
const ownDeckSnapshot = {
  deckSnapshotId: runnerDeck.id,
  side: "runner" as const,
  cards: runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};
export const inputFor = (state: GameState) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot,
  });
export const decide = (state: GameState) =>
  chooseAiAction(inputFor(state), { persistTacticalPlanMemory: true });

export function observeTopOperation(s: GameState) {
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  for (let i = 0; s.run && i < 10; i++) {
    const a =
      getLegalActions(s, "corp").find((a) => a.type === "decline_rez") ??
      offer(
        s,
        "runner",
        (a) => a.type === "continue_run" || a.type === "access_card",
      );
    s = apply(s, a);
  }
  expect(s.run).toBeFalsy();
  return s;
}
