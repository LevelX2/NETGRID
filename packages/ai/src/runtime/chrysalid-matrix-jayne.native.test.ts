import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { discardHandCard } from "../../../engine/src/game/state/zone-mutation";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  assertReplay,
  JAYNE,
  jayneDeck,
  jayneFixture,
  offer,
  RUN,
  startMeatDamage,
  throughAccess,
} from "../../../../tests/chrysalid-matrix/jayne/fixture";

const snapshot = {
  deckSnapshotId: jayneDeck.id,
  side: "runner" as const,
  cards: jayneDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};
afterEach(resetResidentPlanPortfolioMemory);
it("takes the limited free run for a visibly stealable agenda when no ordinary click remains", () => {
  const f = jayneFixture({ kind: "agenda", known: true });
  f.state.runner.clicks = 0;
  const input = buildAiDecisionInput(f.state, "runner", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "jayne-known-subsidiary-agenda",
  });
  const ai = chooseAiAction(input);
  const a = offer(f.state, "runner", (entry) => entry.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a.payload?.runnerAbility).toBe(RUN);
  const started = apply(f.state, a, ai.selectedChoices);
  expect(started.runner.heap).toContain(f.jayne);
  const pending = throughAccess(started, true);
  const steal = offer(pending, "runner", (a) => a.type === "steal_agenda");
  const after = apply(pending, steal);
  expect(after.runner.scoreArea).toContain(f.remoteCard);
  assertReplay(f.state, after);
});

it("does not sacrifice its resource for a known asset it cannot trash", () => {
  const f = jayneFixture({ kind: "asset", known: true });
  f.state.runner.clicks = 0;
  const input = buildAiDecisionInput(f.state, "runner", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "jayne-no-steal-payoff",
  });
  const routes = evaluateRunnerRunTargets({ input });
  const only = routes.filter(
    (r) => r.runActionProjection.sourceCardId === 1062,
  );
  expect(only.length).toBeGreaterThan(0);
  expect(
    only.every((r) => r.knownAccessState === "known_no_current_payoff"),
  ).toBe(true);
  const ai = chooseAiAction(input);
  expect(ai.fallbackUsed).toBe(false);
  const a = offer(f.state, "runner", (entry) => entry.actionId === ai.actionId);
  expect(a.source).not.toBe(f.jayne);
  const after = apply(f.state, a, ai.selectedChoices);
  expect(after.runner.rig.resources).toContain(f.jayne);
  assertReplay(f.state, after);
});

it("natively sacrifices Jayne to survive a real lethal meat packet", () => {
  const f = jayneFixture({ kind: "no_remote" });
  for (const id of f.state.runner.grip.slice(2))
    discardHandCard(f.state, "runner", id);
  const { corp, pending } = startMeatDamage(f.state);
  const input = buildAiDecisionInput(pending, "runner", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "jayne-lethal-meat",
  });
  const ai = chooseAiAction(input);
  const action = offer(
    pending,
    "runner",
    (candidate) => candidate.actionId === ai.actionId,
  );
  expect(action.type).toBe("resolve_choice");
  expect(ai.fallbackUsed).toBe(false);
  const after = apply(pending, action, ai.selectedChoices);
  expect(after.winner).toBeNull();
  expect(after.runner.heap).toContain(f.jayne);
  assertReplay(corp, after);
});

it.each([false, true])(
  "classifies the shared information/defense installation once (unseen ICE %s)",
  (unseenIce) => {
    const { state } = jayneFixture({ kind: "no_remote" });
    const instanceId = moveRunnerCardToGrip(state, JAYNE);
    if (unseenIce) putCorpIceOnServer(state, "rd", 635);
    const input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: snapshot,
      difficulty: "normal",
    });
    const install = input.legalActions.find(
      (action) =>
        action.source === instanceId && action.type === "install_card",
    )!;
    expect(install).toBeDefined();
    const ai = chooseAiAction(input);
    expect(ai).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const dispositions =
      ai.decisionDebug?.planFirstDecision?.dispositions.filter(
        ({ actionId }) => actionId === install.actionId,
      );
    const action = offer(
      state,
      "runner",
      (entry) => entry.actionId === ai.actionId,
    );
    if (unseenIce) {
      expect(dispositions).toEqual([]);
      expect(
        ai.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
      ).toContainEqual(expect.objectContaining({ actionId: install.actionId }));
    } else {
      expect(dispositions).toEqual([
        expect.objectContaining({
          ownerModuleId: "runner.expose_information",
          evidenceCode: "runner_expose_information_deferred_no_unknown_target",
        }),
      ]);
      expect(action.actionId).not.toBe(install.actionId);
    }
    const after = apply(state, action, ai.selectedChoices);
    assertReplay(state, after);
  },
);
