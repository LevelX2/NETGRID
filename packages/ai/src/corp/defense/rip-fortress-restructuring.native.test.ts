import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  restructuringFixture,
  restructuringCorpDeck,
} from "../../../../../tests/cards/fortress-restructuring/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
it("chooses the exact inner protection and retains enough credits to rez versus the normal outer install", () => {
  const f = restructuringFixture();
  f.state.cardInstances[f.agenda!]!.advancementCounters = 2;
  for (const id of f.existing) {
    f.state.cardInstances[id]!.rezzed = false;
    f.state.cardInstances[id]!.faceup = false;
  }
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "fortress-native",
      side: "corp",
      cards: restructuringCorpDeck,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const preferred = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(preferred).toMatchObject({
    source: f.operation,
    type: "play_operation",
    payload: { operationInnermostIceServerId: f.server },
  });
  const ice = String(preferred.payload!.operationInnermostIcePrivateId);
  const alternative = getLegalActions(f.state, "corp").find(
    (a) =>
      a.source === ice &&
      a.type === "install_card" &&
      a.payload?.serverId === f.server,
  )!;
  function take(actionId: string) {
    const r = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId,
      clientKnownStateVersion: f.state.stateVersion,
      idempotencyKey: `fortress-native-${actionId}`,
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  }
  const prepared = take(preferred.actionId),
    ordinary = take(alternative.actionId);
  expect(prepared.corp.credits).toBe(4);
  expect(ordinary.corp.credits).toBe(2);
  expect(prepared.corp.servers.find((s) => s.id === f.server)!.ice[0]).toBe(
    ice,
  );
  expect(ordinary.corp.servers.find((s) => s.id === f.server)!.ice.at(-1)).toBe(
    ice,
  );
  for (const state of [prepared, ordinary])
    expect(
      replayEvents(f.state, state.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
});
