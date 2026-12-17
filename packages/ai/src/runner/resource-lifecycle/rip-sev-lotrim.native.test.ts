import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  putFaceupInHeap,
  livewire,
  materialSample,
  sev,
  sevFixture,
} from "../../../../../tests/cards/sev-lotrim/fixture";
import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { toCorpTurnFromRunnerMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function take(state: GameState, side: Side, fixture: string) {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `sev-${fixture}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `sev-${fixture}`,
      cards: (side === "runner"
        ? [sev, livewire, materialSample]
        : DEMO_DECKS.demo_corp_001.cards.map(({ id }) => id)
      ).map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const result = chooseAiAction(input);
  const action = getLegalActions(state, side).find(
    (a) => a.actionId === result.actionId,
  );
  expect(action).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const actual = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!actual.ok) throw Error(actual.error.message);
  expect(
    replayEvents(state, actual.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(actual.state));
  return { action: action!, after: actual.state, result };
}

it("uses the current top Heap Prep rather than spending the same action for just one credit", () => {
  const f = sevFixture();
  putFaceupInHeap(f.state, f.contacts);
  // A full Grip makes gaining three credits useful without an unrelated refill need.
  for (let i = f.state.runner.grip.length; i < 5; i++)
    addRunnerHandCard(f.state, `sev-held-program-${i}`, 259);
  f.state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  const gain = getLegalActions(f.state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  expect(gain).toBeDefined();
  const decision = take(f.state, "runner", "heap-prep");
  expect(decision.action).toMatchObject({
    type: "play_event",
    source: f.contacts,
  });
  expect(decision.after.runner.credits).toBe(f.state.runner.credits + 3);
  expect(decision.after.specialZones?.removedFromGame).toContain(f.contacts);
  expect(decision.after.runner.heap.at(-1)).toBe(f.event);
  const alternate = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: gain.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(alternate.ok && alternate.state.runner.credits).toBe(
    f.state.runner.credits + 1,
  );
  expect(alternate.ok && alternate.state.runner.heap.at(-1)).toBe(f.contacts);
});

it("takes the paid Corp return to turn off the public Heap source versus developing credits", () => {
  const f = sevFixture();
  const corp = toCorpTurnFromRunnerMain(f.state);
  corp.corp.credits = 16;
  const irrelevant = [
    ...corp.corp.hq,
    ...corp.corp.servers.flatMap((server) => [...server.ice, ...server.root]),
  ];
  for (const id of irrelevant) {
    removeFromAllZones(corp, id);
    corp.corp.rd.push(id);
    corp.cardInstances[id] = {
      ...corp.cardInstances[id]!,
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "rd" },
    };
  }
  putFaceupInHeap(corp, f.contacts);
  const gain = getLegalActions(corp, "corp").find(
    (a) => a.type === "gain_credit",
  )!;
  const decision = take(corp, "corp", "return");
  expect(decision.action).toMatchObject({ source: f.source });
  expect(decision.action.payload?.abilityKind).toBe(
    "corp_return_installed_runner_resource",
  );
  expect(decision.after.runner.grip).toContain(f.source);
  expect(decision.after.corp.credits).toBe(corp.corp.credits - 6);
  const alternate = applyAction(corp, {
    matchId: corp.matchId,
    side: "corp",
    actionId: gain.actionId,
    clientKnownStateVersion: corp.stateVersion,
  });
  expect(alternate.ok && alternate.state.runner.rig.resources).toContain(
    f.source,
  );
});
