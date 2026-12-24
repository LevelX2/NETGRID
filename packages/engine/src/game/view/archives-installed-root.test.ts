import { expect, it } from "vitest";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashGameState,
} from "../../index";
import { putCorpRootInRemote } from "../../test-fixtures/mechanic-smoke-fixtures";

it("keeps installed Archives upgrades separate from the public and private discard piles", () => {
  const state = createGameAfterSetup({
    seed: "archives-installed-root",
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        ...ORIGINALSET_DEFAULT_DECKS.corp.cards,
        ...[624, 626, 627, 628].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  const fort = state.corp.servers.find((s) => s.id === "archives")!;
  for (const definition of [624, 626, 627, 628]) {
    const id = putCorpRootInRemote(state, definition);
    state.corp.servers.find((s) => s.id === "r1")!.root.pop();
    const card = state.cardInstances[id]!;
    if (definition <= 626) {
      fort.root.push(id);
      card.zone = { side: "corp", zone: "serverRoot", serverId: "archives" };
      card.rezzed = card.faceup = definition === 626;
    } else {
      state.corp.archives.push(id);
      card.zone = { side: "corp", zone: "archives" };
      card.faceup = definition === 627;
    }
  }
  const before = hashGameState(state);
  const archives = (side: "corp" | "runner") =>
    getPlayerView(state, side).servers.find((s) => s.id === "archives")!;
  const corp = archives("corp"),
    runner = archives("runner");
  expect(corp.root.map((c) => c.definitionId)).toEqual([627, 628]);
  expect(corp.archivesInstalledRoot?.map((c) => c.definitionId)).toEqual([
    624, 626,
  ]);
  expect(runner.root.map((c) => c.definitionId)).toEqual([627]);
  expect(runner.archivesInstalledRoot?.map((c) => c.definitionId)).toEqual([
    undefined,
    626,
  ]);
  expect(runner.archivesInstalledRoot![0]!.instanceId).not.toBe(fort.root[0]);
  expect(runner.archivesInstalledRoot![0]!.known).toBe(false);
  // Exchanging two concealed identities leaves the Runner's public positions,
  // card facts and offer unchanged; the Corp still sees the new identities.
  const exchanged = structuredClone(state);
  const hiddenRoot = exchanged.cardInstances[fort.root[0]!]!;
  const hiddenDiscard = exchanged.cardInstances[state.corp.archives.at(-1)!]!;
  [hiddenRoot.definitionId, hiddenDiscard.definitionId] = [
    hiddenDiscard.definitionId,
    hiddenRoot.definitionId,
  ];
  const exchangedRunner = getPlayerView(exchanged, "runner").servers.find(
    (s) => s.id === "archives",
  )!;
  expect(exchangedRunner).toEqual(runner);
  const exchangedCorp = getPlayerView(exchanged, "corp").servers.find(
    (s) => s.id === "archives",
  )!;
  expect(exchangedCorp.archivesInstalledRoot![0]!.definitionId).toBe(628);
  expect(exchangedCorp.root.at(-1)!.definitionId).toBe(624);
  expect(
    buildMatchPlayerOffer(getPlayerView(exchanged, "runner")).servers.find(
      (s) => s.id === "archives",
    ),
  ).toEqual(
    buildMatchPlayerOffer(getPlayerView(state, "runner")).servers.find(
      (s) => s.id === "archives",
    ),
  );
  for (const side of ["corp", "runner"] as const) {
    const offered = buildMatchPlayerOffer(
      getPlayerView(state, side),
    ).servers.find((s) => s.id === "archives")!;
    expect(offered.archivesInstalledRoot?.map((c) => c.definitionId)).toEqual(
      side === "corp" ? [624, 626] : [undefined, 626],
    );
    expect(offered.root.map((c) => c.definitionId)).toEqual(
      side === "corp" ? [627, 628] : [627],
    );
  }
  expect(hashGameState(state)).toBe(before);
});
