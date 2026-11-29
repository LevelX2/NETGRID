import "./adapter";
import { it, expect } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import {
  parsePlaytestAssignment,
  validateAssignmentDecks,
} from "../../../scripts/lib/set-design-playtest-contract";
import { preparedAssignment, repository } from "./contract";
import {
  createGameAfterSetup,
  getPlayerView,
  validateGameState,
} from "../../../packages/engine/src/index";
import { RealEngineFixtureBuilder } from "../../../packages/ai/src/evaluation/real-engine-fixture-builder";

it("loads all eight actual reviewed prototypes in the same isolated native registry", () => {
  for (const id of [627, 628, 629, 630, 631, 632, 633, 634]) {
    const spec = authoredCardSpecByDefinitionId(id)!;
    const view = getPublicCardView(id)!;
    expect(spec.identity.cardDefinitionId).toBe(id);
    expect(spec.publication.status).toBe("active");
    expect(view.localizations!.en.title).toBe(spec.identity.title);
    expect(view.localizations!.de.rulesText).toBe(
      spec.text.localizations!.de!.rulesText,
    );
    expect(AI_HINTS_BY_CARD.get(id)).toBeDefined();
  }
});

it("validates four real 45-card decks and all eight canonical/spec bindings for the full 2x2 comparison", () => {
  const { draft, assignment } = preparedAssignment();
  expect(assignment.variants.map((row) => row.key)).toEqual([
    "control",
    "corp-only",
    "runner-only",
    "both",
  ]);
  expect(assignment.seeds).toHaveLength(2);
  expect(assignment.cards.map((card) => card.definitionId)).toEqual([
    627, 628, 629, 630, 631, 632, 633, 634,
  ]);
  expect(draft.gamesRun).toBe(0);
  expect(draft.registryReserved).toBe(false);
  const verified = validateAssignmentDecks(repository, assignment);
  expect(Object.keys(verified.snapshots)).toHaveLength(4);
  for (const snapshot of Object.values(verified.snapshots)) {
    expect(snapshot.immutable).toBe(true);
    expect(snapshot.validation.ok).toBe(true);
    expect(snapshot.validation.totalCards).toBe(45);
    if (snapshot.side === "corp")
      expect(snapshot.validation.agendaPoints).toBe(20);
  }
});

it("rejects a sibling source, unnamed prototype, illegal copies and the wrong side through the normal gates", () => {
  const { assignment } = preparedAssignment();
  for (const change of [
    (copy: typeof assignment) => {
      copy.cards[0]!.spec = copy.cards[1]!.spec;
    },
    (copy: typeof assignment) => {
      const deck = copy.decks.find((row) =>
        row.id.startsWith("prototype_runner"),
      )!;
      deck.cards[0]!.id = 635;
    },
    (copy: typeof assignment) => {
      const deck = copy.decks.find((row) =>
        row.id.startsWith("prototype_runner"),
      )!;
      deck.cards.find((card) => card.id === 629)!.quantity = 4;
      deck.cards.find((card) => card.id === 309)!.quantity = 1;
    },
    (copy: typeof assignment) => {
      const deck = copy.decks.find((row) =>
        row.id.startsWith("prototype_runner"),
      )!;
      deck.cards.find((card) => card.id === 629)!.id = 627;
    },
  ]) {
    const copy = structuredClone(assignment);
    change(copy);
    expect(() =>
      validateAssignmentDecks(repository, parsePlaytestAssignment(copy)),
    ).toThrow();
  }
});

it.each(["control", "corp-only", "runner-only", "both"])(
  "constructs a valid real initial state for %s without starting a simulation",
  (variantKey) => {
    const { assignment } = preparedAssignment();
    const verified = validateAssignmentDecks(repository, assignment);
    const variant = assignment.variants.find((row) => row.key === variantKey)!;
    const state = createGameAfterSetup({
      seed: assignment.seeds[0]!,
      corpDeck: verified.decks[variant.corpDeckId]!,
      runnerDeck: verified.decks[variant.runnerDeckId]!,
    });
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    if (variant.runnerDeckId.startsWith("prototype_runner")) {
      RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(629);
      const opponent = JSON.stringify(getPlayerView(state, "corp"));
      expect(opponent).not.toContain("Lattice");
      expect(opponent).not.toContain("Flechtwerk");
    }
  },
);
