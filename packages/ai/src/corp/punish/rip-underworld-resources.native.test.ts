import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  underworldDeck,
  underworldFixture,
} from "../../../../../tests/cards/underworld-resources/fixture";
it("prefers removing a visible established draw engine to a random discarded program, and executes both actual modes", () => {
  const f = underworldFixture({ credits: 9 });
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "underworld-native",
      side: "corp",
      cards: underworldDeck,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const chosenOffer = input.legalActions.find(a => a.actionId === decision.actionId)!;
  const nativeOffers = getLegalActions(f.state, "corp").filter(a => a.source === f.op);
  const targetRef = publicInstallationOf(f.state, f.unique!);
  expect(chosenOffer).toMatchObject({
    source: f.op, expiresAtStateVersion: f.state.stateVersion,
    costs: [{ clicks: 1, credits: 4 }],
    payload: { runnerPublicZoneMode: "trash_resource", targetCardId: targetRef },
  });
  const selectedNative = nativeOffers.filter(a => a.actionId === chosenOffer.actionId);
  expect(selectedNative).toHaveLength(1);
  expect(selectedNative[0]!.payload?.targetCardId).toBe(f.unique);
  const heapOffers = [f.heap!, f.otherHeap!].map(id => {
    const ref = `heap-${f.state.runner.heap.indexOf(id) + 1}`;
    const offers = input.legalActions.filter(a =>
      a.source === f.op && a.payload?.runnerPublicZoneMode === "remove_heap" &&
      a.payload?.targetCardId === ref);
    expect(offers).toHaveLength(1);
    expect(nativeOffers.find(a => a.actionId === offers[0]!.actionId)?.payload?.targetCardId).toBe(id);
    return offers[0]!;
  });
  expect(heapOffers[0]!.actionId).not.toBe(heapOffers[1]!.actionId);
  for (const id of [f.unique!, f.heap!, f.otherHeap!])
    expect(JSON.stringify([chosenOffer, ...heapOffers])).not.toContain(id);
  const execute = (actionId: string) => {
    const applied = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    return applied.state;
  };
  const chosen = execute(chosenOffer.actionId);
  const alternate = execute(heapOffers[0]!.actionId);
  expect(chosen.runner.heap).toContain(f.unique);
  expect(alternate.specialZones?.removedFromGame).toContain(f.heap);
  expect(alternate.runner.heap).toContain(f.otherHeap);
  for (const s of [chosen, alternate]) {
    expect(s.corp.badPublicity).toBe(2);
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  }
});
