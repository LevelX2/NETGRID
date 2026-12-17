import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  bank,
  bankOffers,
  enterEncounter,
  position,
  run,
  runnerDeck,
} from "../../../../tests/chrysalid-matrix/mateo-apprentice-incompetent/fixture";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
}
function decide(state: GameState) {
  const input = inputFor(state);
  const choice = chooseAiAction(input, { persistTacticalPlanMemory: true });
  const action = input.legalActions.find((a) => a.actionId === choice.actionId);
  if (!action) throw Error(JSON.stringify(choice));
  return { choice, action };
}

it("pays real hardware for a proven winning Archives run and executes the stored restricted action", () => {
  const f = position({ archiveAgenda: true, goal: 1 });
  f.state.runner.clicks = 0;
  const payment = decide(f.state);
  expect(payment.choice.fallbackUsed).toBe(false);
  expect(payment.action.payload).toMatchObject({
    runnerAbility: "bank_hardware_trash_restricted_run",
    targetCardId: f.hardware,
  });
  const paid = apply(f.state, payment.action, payment.choice.selectedChoices);
  expect(paid.runner.heap).toContain(f.hardware);
  expect(paid.runner.clicks).toBe(0);
  const route = decide(paid);
  expect(route.choice.fallbackUsed).toBe(false);
  expect(route.action.payload).toMatchObject({
    runnerAbility: "spend_hardware_trash_restricted_run",
    serverId: "archives",
  });
  let running = apply(paid, route.action, route.choice.selectedChoices);
  while (running.run && !running.winner) {
    const current = decide(running);
    running = apply(running, current.action, current.choice.selectedChoices);
  }
  expect(running.winner).toBe("runner");
  assertReplay(f.state, running);
});

it("keeps installed hardware when the cost cannot open an observed useful line", () => {
  const f = position({ damagingIce: true });
  f.state.runner.clicks = 0;
  expect(bankOffers(f.state)).toHaveLength(1);
  const chosen = decide(f.state);
  expect(chosen.choice.fallbackUsed).toBe(false);
  expect(chosen.action.payload?.runnerAbility).not.toBe(
    "bank_hardware_trash_restricted_run",
  );
  const next = apply(f.state, chosen.action, chosen.choice.selectedChoices);
  expect(next.runner.rig.hardware).toContain(f.hardware);
  assertReplay(f.state, next);
});

it("rejects the otherwise breakable lethal route when the paid action bars the damage break", () => {
  const f = position({ damagingIce: true, breakerDefinitionId: 266 });
  for (const id of f.state.runner.grip.splice(1)) {
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const state = bank(f.state, f.hardware);
  const input = inputFor(state);
  const quotes = evaluateRunnerRunTargets({ input }).filter(
    (q) => q.targetServerId === "hq",
  );
  const ordinary = quotes.find(
    (q) => q.runActionProjection.sourceKind === "basic_action",
  );
  const restricted = quotes.find(
    (q) =>
      input.legalActions.find((a) => a.actionId === q.actionId)?.payload
        ?.runnerAbility === "spend_hardware_trash_restricted_run",
  );
  expect(ordinary?.routeQuote?.reachability).toBe("guaranteed_access");
  expect(restricted).toMatchObject({ recommendation: "do_not_run_now" });
  expect(restricted?.routeQuote?.reachability).not.toBe("guaranteed_access");
  const chosen = decide(state);
  expect(chosen.action.actionId).not.toBe(restricted?.actionId);
  assertReplay(
    state,
    apply(state, chosen.action, chosen.choice.selectedChoices),
  );
});

it("keeps the authoritative damage restriction in the real encounter input without marking the Trace", () => {
  const f = position({ damagingIce: true, breakerDefinitionId: 266 });
  const active = enterEncounter(run(bank(f.state, f.hardware), "hq"));
  const input = inputFor(active);
  expect(
    input.playerView.run?.encounteredIce?.effectiveRunQuote?.subroutines.map(
      ({ type, runnerBreakProhibited }) => [
        type,
        runnerBreakProhibited ?? false,
      ],
    ),
  ).toEqual([
    ["do_damage", true],
    ["initiate_trace", false],
    ["end_the_run", false],
  ]);
  const picked = decide(active);
  expect(picked.choice.fallbackUsed).toBe(false);
  assertReplay(
    active,
    apply(active, picked.action, picked.choice.selectedChoices),
  );
});
