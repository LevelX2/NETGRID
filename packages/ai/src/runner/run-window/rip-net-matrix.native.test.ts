import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { netMatrixFixture } from "../../../../../tests/cards/net-matrix-technology/fixture";
import {
  apply,
  putCorpRootInRemote,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function decide(s: GameState) {
  const i = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: `${s.matchId}:${s.stateVersion}:net-matrix`,
    ownDeckSnapshot: {
      deckSnapshotId: "net-matrix-runner",
      side: "runner",
      cards: [309, 351, 227].map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const decision = chooseAiAction(i);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  if (s.pendingChoice) {
    // Choice IDs in the decision use the Runner's visible aliases.
    const choice = i.playerView.pendingChoice!;
    expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
  }
  return { action, choices: decision.selectedChoices };
}
function play(
  s: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `net-matrix:${s.stateVersion}:${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
const rd = (a: LegalAction) =>
  a.type === "start_run" && a.payload?.serverId === "rd";
function replay(s: GameState, out: GameState) {
  expect(
    replayEvents(s, out.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(out));
}

it("natively pays both scored tolls with exact funding while the executed end route preserves credits and never accesses", () => {
  const f = netMatrixFixture({ copies: 2, tags: 2, credits: 4 });
  const first = apply(f.state, "runner", rd);
  const chooseFirst = decide(first);
  expect(chooseFirst.choices).toMatchObject({ selectedOptionIds: ["pay"] });
  const second = play(first, chooseFirst.action, chooseFirst.choices);
  expect(second.runner.credits).toBe(first.runner.credits - 2);
  expect(second.runner.clicks).toBe(first.runner.clicks);
  expect(second.pendingChoice).toBeDefined();
  const chooseAgain = decide(second);
  expect(chooseAgain.choices).toMatchObject({ selectedOptionIds: ["pay"] });
  const result = play(second, chooseAgain.action, chooseAgain.choices);
  expect(result.run?.successful).toBe(true);
  expect(result.runner.credits).toBe(second.runner.credits - 2);
  expect(result.runner.clicks).toBe(first.runner.clicks);
  expect(result.pendingChoice).toBeUndefined();
  const alt = play(first, chooseFirst.action, {
    choiceId: first.pendingChoice!.choiceId,
    selectedOptionIds: ["end"],
  });
  expect(alt.run).toBeUndefined();
  expect(alt.runner.credits).toBe(4);
  expect(alt.runner.clicks).toBe(3);
  replay(f.state, result);
  replay(f.state, alt);
});

it("natively refuses to pay a partial toll that cannot buy the second pass", () => {
  const f = netMatrixFixture({ copies: 2, tags: 2, credits: 3 });
  const first = apply(f.state, "runner", rd);
  const decision = decide(first);
  expect(decision.choices).toMatchObject({ selectedOptionIds: ["end"] });
  const refunded = play(first, decision.action, decision.choices);
  expect(refunded.runner.credits).toBe(3);
  const lost = play(first, decision.action, {
    choiceId: first.pendingChoice!.choiceId,
    selectedOptionIds: ["pay"],
  });
  expect(lost.pendingChoice?.options.map((o) => o.id)).toEqual(["end"]);
  const next = decide(lost);
  expect(next.choices).toMatchObject({ selectedOptionIds: ["end"] });
  const after = play(lost, next.action, next.choices);
  expect(lost.runner.credits).toBe(first.runner.credits - 2);
  expect(after.runner.credits).toBe(lost.runner.credits);
  expect(after.run).toBeUndefined();
  replay(f.state, after);
  replay(f.state, refunded);
});

it("does not spend a click starting a known unaffordable basic Run", () => {
  const f = netMatrixFixture({ copies: 1, tags: 2, credits: 0 });
  for (const id of f.state.runner.grip.slice()) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  const offers = getLegalActions(f.state, "runner").filter(
    (a) => a.type === "start_run",
  );
  expect(offers.length).toBeGreaterThan(0);
  expect(
    offers.every(
      (a) => a.payload?.scoredRunStartTollForecastUnpayable === true,
    ),
  ).toBe(true);
  const result = decide(f.state);
  expect(result.action.type).not.toBe("start_run");
  const out = play(f.state, result.action, result.choices);
  expect(out.run).toBeUndefined();
  replay(f.state, out);
});

it("classifies an offered remote run with a proven unpaid scored toll without spending its click", () => {
  const f = netMatrixFixture({ copies: 1, tags: 2, credits: 0 });
  putCorpRootInRemote(f.state, 1103);
  const remote = (a: LegalAction) =>
    a.type === "start_run" && a.payload?.serverId === "r1";
  const blocked = getLegalActions(f.state, "runner").find(remote)!;
  expect(blocked.payload).toMatchObject({
    scoredRunStartTollForecastCredits: 2,
    scoredRunStartTollForecastUnpayable: true,
  });
  const result = decide(f.state);
  expect(result.action.type).not.toBe("start_run");
  const after = play(f.state, result.action, result.choices);
  expect(after.run).toBeUndefined();
  replay(f.state, after);

  const funded = structuredClone(f.state);
  funded.runner.credits = 2;
  const offer = getLegalActions(funded, "runner").find(remote)!;
  expect(offer.payload?.scoredRunStartTollForecastUnpayable).not.toBe(true);
  const toll = apply(funded, "runner", remote);
  const payment = decide(toll);
  expect(payment.choices).toMatchObject({ selectedOptionIds: ["pay"] });
  const resultAfterToll = play(toll, payment.action, payment.choices);
  expect(resultAfterToll.runner.credits).toBe(0);
  expect(resultAfterToll.runner.clicks).toBe(funded.runner.clicks - 1);
  expect(resultAfterToll.run?.attackedServerId).toBe("r1");
  replay(funded, resultAfterToll);
});
