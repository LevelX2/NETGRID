import { afterEach, expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import {
  apply,
  assertReplay,
  markusFixture,
  markusRun,
  markusRunnerDeck,
  offer,
  throughMarkusAccess,
} from "../../../../tests/chrysalid-matrix/markus-sysop/fixture";

const snapshot = {
  deckSnapshotId: markusRunnerDeck.id,
  side: "runner" as const,
  cards: markusRunnerDeck.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
};
afterEach(resetResidentPlanPortfolioMemory);

it("uses only its private accessed-ICE options and puts the free Corp ICE on the least useful fort", () => {
  const f = markusFixture({ HQ: true });
  const choice = throughMarkusAccess(
    markusRun(f.state, f.markus, f.breaker, "hq"),
  );
  const input = buildAiDecisionInput(choice, "runner", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "markus-actual-accessed-ice",
  });
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const action = offer(
    choice,
    "runner",
    (candidate) => candidate.actionId === selected.actionId,
  );
  expect(action.type).toBe("resolve_choice");
  const after = apply(choice, action, selected.selectedChoices);
  expect(after.corp.servers.find(({ id }) => id === "archives")?.ice).toEqual([
    f.targetIce,
  ]);
  expect(after.cardInstances[f.targetIce]?.rezzed).toBe(true);
  expect(after.run).toBeUndefined();
  assertReplay(f.state, after);
});

it("does not sacrifice breaker strength for a run that cannot steal and has no known ICE-removal payoff", () => {
  const f = markusFixture({ agenda: true });
  f.state.runner.clicks = 0;
  const input = buildAiDecisionInput(f.state, "runner", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "markus-no-worthwhile-access",
  });
  const targets = evaluateRunnerRunTargets({ input });
  const markus = targets.filter(
    (t) => t.runActionProjection.sourceCardId === 1059,
  );
  expect(markus.length).toBeGreaterThan(0);
  expect(
    markus.every(
      (route) =>
        route.knownAccessState === "known_no_current_payoff" &&
        route.accessPayoff === "known_low_value",
    ),
  ).toBe(true);
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const action = offer(
    f.state,
    "runner",
    (candidate) => candidate.actionId === selected.actionId,
  );
  expect(action.source).not.toBe(f.markus);
  const after = apply(f.state, action, selected.selectedChoices);
  expect(
    after.cardInstances[f.breaker]?.counters?.breaker_strength_penalty ?? 0,
  ).toBe(0);
  assertReplay(f.state, after);
});

it("spends an already-paid action without charging a second marker when no other action remains", () => {
  const f = markusFixture({ agenda: true });
  f.state.runner.clicks = 0;
  const bank = offer(
    f.state,
    "runner",
    (a) => a.payload?.runnerAbility === "bank_strength_marker_central_run",
  );
  const ready = apply(f.state, bank);
  const input = buildAiDecisionInput(ready, "runner", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "markus-already-paid-action",
  });
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const action = offer(
    ready,
    "runner",
    (candidate) => candidate.actionId === selected.actionId,
  );
  expect(action.payload?.strengthMarkerStoredGrant).toBe(true);
  const after = apply(ready, action, selected.selectedChoices);
  expect(after.runner.clicks).toBe(0);
  expect(
    after.cardInstances[f.breaker]?.counters?.breaker_strength_penalty,
  ).toBe(1);
  expect(after.runnerTurnFlags?.restrictedRunGrants ?? []).toHaveLength(0);
  assertReplay(f.state, after);
});
