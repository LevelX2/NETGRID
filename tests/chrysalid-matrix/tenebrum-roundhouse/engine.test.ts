import { expect, it } from "vitest";
import { captureRigTrash, publicAccessRigTrash } from "../../../packages/engine/src/game/access/rig-trash-receipt";
import { trashRunnerInstalledCardToHeap } from "../../../packages/engine/src/game/damage/damage-runtime-context";
import { deckHostDepartures } from "../../../packages/engine/src/mechanics/runner-deck-host-state";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardCopyToGrip,
  setCardCounterForTest,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RandomPurposeCode } from "../../../packages/shared/src/index";
import {
  apply,
  assertReplay,
  choose,
  deckHostAmbush,
  dualDecks,
  install,
  installHost,
  offer,
  roundhouseStart,
  switchDeck,
} from "./fixture";

it("binds ordinary Deck installs and keeps usual replacement apart from the one-action switch", () => {
  const f = roundhouseStart({ old: true });
  const s = installHost(f);
  expect(s.runner.rig.hardware).toContain(f.first);
  expect(s.cardInstances[f.first]!.hostedOn).toBeUndefined();
  expect(
    getLegalActions(s, "runner").some(
      (a) =>
        a.payload?.cardImplementationEffectKind ===
        "park_and_switch_hosted_deck",
    ),
  ).toBe(false);
  const next = install(s, f.second, f.source);
  expect(next.runner.heap).toContain(f.first);
  expect(next.cardInstances[f.second]!.hostedOn).toBe(f.source);
  expect(next.runner.credits).toBe(5); // 12 - Roundhouse 2 - (Sidecar 7 minus 2)
  const withOlder = roundhouseStart();
  const before = install(
    installHost(withOlder),
    withOlder.first,
    withOlder.source,
  );
  const replaced = install(before, withOlder.second, withOlder.source);
  expect(replaced.runner.heap).toContain(withOlder.first);
  expect(replaced.specialZones?.setAside).not.toContain(withOlder.first);
});

it("parks one Deck, completes a mandatory paid switch, retains both slots and restores without reinstall", () => {
  const f = dualDecks();
  expect(f.opened.pendingChoice?.source).toBe("runner.deck_host_switch");
  expect(
    f.opened.pendingChoice?.options.find((o) => o.id === `install:${f.second}`)
      ?.metadata?.creditCost,
  ).toBe(5);
  expect(f.opened.runner.credits).toBe(6); // 12 - 2 hardware - (Runabout 6 minus 2)
  expect(f.opened.runner.clicks).toBe(1);
  expect(f.state.runner.clicks).toBe(1); // no extra action for the mandatory follow-through
  expect(f.state.runner.credits).toBe(1);
  expect(f.state.runner.rig.hardware).not.toContain(f.first);
  expect(f.state.specialZones?.setAside).toContain(f.first);
  expect(
    getPlayerView(f.state, "runner").specialZones?.setAside.some(
      (c) => c.instanceId === f.first && c.known,
    ),
  ).toBe(true);
  expect(getPlayerView(f.state, "corp").specialZones?.setAside).toEqual([
    expect.objectContaining({ known: false }),
  ]);
  expect(
    getPlayerView(f.state, "corp").specialZones?.setAside[0]?.definitionId,
  ).toBeUndefined();
  const corpView = getPlayerView(f.state, "corp");
  const hostRef = publicInstallationOf(f.state, f.source);
  const host = corpView.opponent.rig?.find((c) => c.instanceId === hostRef);
  expect(host?.definitionId).toBe(1051);
  expect(host?.deckHost).toEqual({ capacity: 2, activeDeckCount: 1, parkedDeckCount: 1 });
  expect(JSON.stringify(corpView.opponent.rig)).not.toContain(JSON.stringify(f.source));
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.type === "install_card" && a.source === f.third,
    ),
  ).toBe(false);
  // Flipping does not silently untap a previously used Deck or reload its counters.
  const tappedBoard = structuredClone(f.state);
  tappedBoard.cardInstances[f.second]!.tapped = true;
  const tappedSwitch = switchDeck(tappedBoard, f.source);
  expect(
    choose(tappedSwitch, `restore:${f.second}`).cardInstances[f.second]!.tapped,
  ).toBe(true);
  const again = switchDeck(f.state, f.source);
  expect(again.pendingChoice?.options.map((o) => o.id)).toEqual(
    expect.arrayContaining([`restore:${f.first}`, `restore:${f.second}`]),
  );
  expect(
    again.pendingChoice?.options.some((o) => o.id.startsWith("install:")),
  ).toBe(false);
  const a = offer(again, "runner", (o) => o.type === "resolve_choice");
  const hash = hashState(again);
  expect(
    applyAction(again, {
      matchId: again.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: again.stateVersion,
      selectedChoices: {
        choiceId: again.pendingChoice!.choiceId,
        selectedOptionIds: [`restore:${f.third}`],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(again)).toBe(hash);
  const restored = choose(again, `restore:${f.first}`);
  expect(restored.runner.clicks).toBe(0);
  expect(restored.runner.credits).toBe(1);
  expect(restored.runner.rig.hardware).toContain(f.first);
  expect(restored.specialZones?.setAside).toContain(f.second);
  expect(restored.runner.heap).not.toContain(f.second);
  expect(getPlayerView(restored, "runner").own.memoryLimit).toBe(5);
  assertReplay(f.initial, restored);
});

it("a credit short removes only the install choice and exact funds allow it", () => {
  const f = roundhouseStart();
  const first = install(installHost(f), f.first, f.source);
  first.runner.credits = 4;
  const poor = switchDeck(first, f.source);
  expect(poor.pendingChoice?.options.map((o) => o.id)).toEqual([
    `restore:${f.first}`,
  ]);
  first.runner.credits = 5;
  const exact = switchDeck(first, f.source);
  const newDeck = choose(exact, `install:${f.second}`);
  expect(newDeck.runner.credits).toBe(0);
  expect(newDeck.runner.rig.hardware).toContain(f.second);
});

it("when a Corp ambush trashes the host, both owned Decks leave and no parked identity leaked earlier", () => {
  const f = deckHostAmbush();
  const s = f.result;
  expect(s.runner.heap).toEqual(
    expect.arrayContaining([f.source, f.first, f.second]),
  );
  expect(s.specialZones?.setAside).not.toContain(f.first);
  expect(s.cardInstances[f.first]!.hostedOn).toBeUndefined();
  expect(s.cardInstances[f.second]!.hostedOn).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const departures = getPlayerView(s, side).publicEvents.flatMap(
      event => event.publicPayload.deckHostDepartures ?? [],
    );
    expect(departures).toEqual([{
      sourceDefinitionId: 1051,
      decks: [
        { cardDefinitionId: 1054, destination: "heap" },
        { cardDefinitionId: 1053, destination: "heap" },
      ],
    }]);
  }
  assertReplay(f.initial, s);
});

it("keeps a directly trashed Deck separate from its parked copy at host removal", () => {
  const f = roundhouseStart({ removal: true });
  const active = install(installHost(f), f.second, f.source);
  const state = choose(switchDeck(active, f.source), `install:${f.third}`);
  const finish = captureRigTrash(state, { sourceDefinitionId: 27, serverId: "r1" }, [f.third, f.source]);
  trashRunnerInstalledCardToHeap(state, f.third);
  trashRunnerInstalledCardToHeap(state, f.source);
  finish();
  expect(deckHostDepartures(state)).toEqual([{
    sourceDefinitionId: 1051, decks: [{ cardDefinitionId: 1054, destination: "heap" }],
  }]);
  expect(publicAccessRigTrash(state)?.accessRigTrash).toEqual({
    sourceDefinitionId: 27, serverId: "r1", step: "resolved", lost: [
      { type: "hardware", cardDefinitionId: 1051, destination: "heap" },
      { type: "hardware", cardDefinitionId: 1054, destination: "heap" },
    ],
  });
});

it("distinguishes multiple owners: global active Deck replacement does not trash another host's parked Deck", () => {
  const f = roundhouseStart({ copies: true });
  f.state.runner.credits = 20;
  let s = installHost(f);
  expect(
    getLegalActions(s, "runner")
      .filter((a) => a.type === "install_card" && a.source === f.first)
      .map((a) => a.payload?.deckHostId),
  ).toEqual(expect.arrayContaining([f.source, f.another]));
  s = install(s, f.first, f.source);
  s = choose(switchDeck(s, f.source), `install:${f.second}`);
  s = install(s, f.third, f.another);
  expect(s.cardInstances[f.third]!.hostedOn).toBe(f.another);
  expect(s.runner.heap).toContain(f.second);
  expect(s.specialZones?.setAside).toContain(f.first);
  expect(s.cardInstances[f.first]!.hostedOn).toBe(f.source);
  expect(s.runner.rig.hardware).not.toContain(f.first);
  assertReplay(f.state, s);
});

it("leaving play on park executes a Deck's genuine effect before the mandatory destination", () => {
  const f = roundhouseStart();
  f.state.runner.credits = 25;
  const live = moveRunnerCardCopyToGrip(f.state, 52);
  const start = f.state;
  let s = install(installHost(f), live, f.source);
  const grip = s.runner.grip.length;
  const random = s.randomDrawRecords.length;
  s = switchDeck(s, f.source);
  expect(s.runner.coreDamage).toBe(2);
  expect(s.runner.grip).toHaveLength(grip - 2);
  expect(
    s.randomDrawRecords
      .slice(random)
      .flatMap(({ purpose }) =>
        purpose[0] === RandomPurposeCode.DamageSelection &&
        purpose[2][0] === "c" &&
        purpose[2][1] === 52
          ? [[purpose[1], purpose[3], purpose[4]]]
          : [],
      ),
  ).toEqual([
    [2, 2, 0],
    [2, 2, 1],
  ]);
  expect(s.pendingChoice?.source).toBe("runner.deck_host_switch");
  expect(s.specialZones?.setAside).toContain(live);
  const restored = choose(s, `restore:${live}`);
  expect(restored.runner.coreDamage).toBe(2);
  expect(restored.cardInstances[live]!.counters?.bit).toBe(2);
  assertReplay(start, restored);
});

it("parked Sidecar cannot provide its passive tag shield across an actual turn boundary", () => {
  const f = dualDecks();
  const namedCounterTag = (state: typeof f.state) => {
    const before = structuredClone(state);
    before.corp.credits = 0;
    setCardCounterForTest(
      before,
      before.runner.identity,
      "trace_tag_counter",
      1,
    );
    const after = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(before));
    assertReplay(before, after);
    return after;
  };
  expect(namedCounterTag(f.state).runner.tags).toBe(0);
  const restoreRunabout = choose(
    switchDeck(f.state, f.source),
    `restore:${f.first}`,
  );
  expect(namedCounterTag(restoreRunabout).runner.tags).toBe(1);
});
