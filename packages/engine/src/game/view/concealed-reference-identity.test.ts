import { expect, it } from "vitest";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { cardInstanceIdForCopy } from "../state/card-instance-id";
import { concealedReferenceProjection } from "./concealed-references";

it("projects complete physical references without renaming a different own card that shares the prefix", () => {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 176),
      { id: 176, quantity: 2 },
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards.filter((c) => c.id !== 704),
      { id: 704, quantity: 6 },
    ],
  };
  const initial = toCorpTurnFromRunnerMain(
    toRunnerTurn(
      createGameAfterSetup({
        seed: "physical-reference-prefix-collision",
        runnerDeck,
        corpDeck,
      }),
    ),
  );
  const shorter = cardInstanceIdForCopy("runner", 176, 1);
  const longer = cardInstanceIdForCopy("corp", 704, 4);
  const sibling = cardInstanceIdForCopy("corp", 704, 5);
  expect(longer.startsWith(`${shorter}_`)).toBe(true);
  expect(sibling.startsWith(`${shorter}_`)).toBe(true);
  // Controlled fixture zones; IDs are allocated by the native match generator.
  initial.runner.stack = initial.runner.stack.filter((id) => id !== shorter);
  initial.runner.grip = initial.runner.grip.filter((id) => id !== shorter);
  initial.runner.heap = [
    ...initial.runner.heap.filter((id) => id !== shorter),
    shorter,
  ];
  initial.cardInstances[shorter]!.zone = { side: "runner", zone: "heap" };
  initial.cardInstances[shorter]!.faceup = true;
  for (const id of [longer, sibling]) {
    initial.corp.rd = initial.corp.rd.filter((c) => c !== id);
    initial.corp.archives = initial.corp.archives.filter((c) => c !== id);
    initial.corp.hq = [...initial.corp.hq.filter((c) => c !== id), id];
    initial.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    initial.cardInstances[id]!.faceup = false;
  }
  const corpView = getPlayerView(initial, "corp");
  const opaque = `heap-${initial.runner.heap.indexOf(shorter) + 1}`;
  expect(corpView.opponent.discardCards).toContainEqual(
    expect.objectContaining({ instanceId: opaque, definitionId: 176 }),
  );
  expect(
    corpView.opponent.discardCards!.some((c) => c.instanceId === shorter),
  ).toBe(false);
  expect(corpView.own.gripOrHq.map((c) => c.instanceId)).toEqual(
    expect.arrayContaining([longer, sibling]),
  );
  const project = concealedReferenceProjection(initial, "corp");
  expect(
    project({
      target: shorter,
      option: `card_${shorter}`,
      own: `card_${longer}`,
      sibling: `card_${sibling}`,
      two: `${shorter}.${longer}`,
    }),
  ).toEqual({
    target: opaque,
    option: `card_${opaque}`,
    own: `card_${longer}`,
    sibling: `card_${sibling}`,
    two: `${opaque}.${longer}`,
  });
  // A positive match in one field must not shift the start of the next.
  // The Runner still sees its own copy, even with the same wrapped text.
  const repeated = [
    `card_${shorter}`,
    "a",
    `${shorter}.${shorter}`,
    `card_${shorter}`,
  ];
  const projected = [
    `card_${opaque}`,
    "a",
    `${opaque}.${opaque}`,
    `card_${opaque}`,
  ];
  expect(project(repeated)).toEqual(projected);
  expect(concealedReferenceProjection(initial, "runner")(repeated)).toEqual(
    repeated,
  );
  expect(project(repeated)).toEqual(projected);
  const exact = getLegalActions(initial, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === longer &&
      a.payload?.serverId === "hq",
  )!;
  expect(exact).toBeDefined();
  const visible = corpView.legalActions.find(
    (a) => a.actionId === exact.actionId,
  );
  expect(visible?.source).toBe(longer);
  expect(visible?.payload?.cardId).toBe(longer);
  expect(visible?.expiresAtStateVersion).toBe(initial.stateVersion);
  const result = applyAction(initial, {
    matchId: initial.matchId,
    side: "corp",
    actionId: exact.actionId,
    clientKnownStateVersion: initial.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.message);
  const next = result.state;
  expect(next.corp.servers.find((s) => s.id === "hq")?.ice).toContain(longer);
  expect(next.corp.hq).toContain(sibling);
  const runnerView = getPlayerView(next, "runner");
  const fort = next.corp.servers.find((s) => s.id === "hq")!;
  const slot = runnerView.servers.find((s) => s.id === "hq")!.ice[
    fort.ice.indexOf(longer)
  ]!.instanceId;
  expect(slot).not.toBe(longer);
  expect(
    concealedReferenceProjection(
      next,
      "runner",
    )({ shorter, wrapped: `card_${longer}` }),
  ).toEqual({ shorter, wrapped: `card_${slot}` });
  const replay = replayEvents(
    initial,
    next.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(next));
});
