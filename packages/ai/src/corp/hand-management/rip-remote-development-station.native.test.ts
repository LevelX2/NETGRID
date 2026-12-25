import { putCorpIceOnServer } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  stationInstalled,
  stationRunnerAccess,
  stationCorpDeck,
  stationRunnerDeck,
} from "../../../../../tests/cards/remote-development-station/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function decide(s: GameState, side: Side, branch: string) {
  const deck = side === "corp" ? stationCorpDeck : stationRunnerDeck;
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `station-${side}-${branch}`,
    ownDeckSnapshot: {
      deckSnapshotId: `station-${side}`,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const d = chooseAiAction(input);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const a = input.legalActions.find((x) => x.actionId === d.actionId);
  if (!a) throw Error("station native action unavailable");
  return { a, choices: d.selectedChoices };
}
function execute(
  s: GameState,
  side: Side,
  id: string,
  selectedChoices?: ReturnType<typeof decide>["choices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: id,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `station:${s.stateVersion}:${id}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}

it("chooses to replace a developed Station for three cards rather than install elsewhere", () => {
  const f = stationInstalled({ markers: 1, trim: true });
  // Existing central defense removes the unrelated emergency search need.
  for (const server of ["rd", "hq", "archives"] as const) {
    addCorpCardToHqForTest(f.state, 491, `station-ready-wall-${server}`);
    const ice = putCorpIceOnServer(f.state, server, 491);
    f.state.cardInstances[ice]!.rezzed = true;
    f.state.cardInstances[ice]!.faceup = true;
  }
  const chosen = decide(f.state, "corp", "overwrite");
  expect(chosen.a).toMatchObject({
    type: "install_card",
    source: f.replacementId,
    payload: {
      serverId: f.server,
      rootReplacement: "asset_to_asset",
      rootDepartureDrawCount: 3,
    },
  });
  const alternative = getLegalActions(f.state, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === f.replacementId &&
      a.payload?.serverId === "new_remote",
  )!;
  const replaced = execute(f.state, "corp", chosen.a.actionId, chosen.choices);
  const elsewhere = execute(f.state, "corp", alternative.actionId);
  expect(replaced.corp.hq.length - elsewhere.corp.hq.length).toBe(3);
  expect(elsewhere.corp.hq.length).toBe(f.state.corp.hq.length - 1);
  expect(elsewhere.corp.rd.length - replaced.corp.rd.length).toBe(3);
  expect(elsewhere.corp.servers.find((s) => s.id === f.server)?.root).toContain(
    f.id,
  );
  expect(replaced.corp.servers.find((s) => s.id === f.server)?.root).toContain(
    f.replacementId,
  );
  expect(replaced.corp.archives).toContain(f.id);
  for (const id of f.state.corp.rd.slice(0, 3)) {
    expect(replaced.corp.hq).toContain(id);
    expect(elsewhere.corp.rd).toContain(id);
  }
  expect(replaced.corp.clicks).toBe(elsewhere.corp.clicks);
  for (const s of [replaced, elsewhere])
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
});

it("trashes the Station for zero and lets the Corp choose exactly two HQ discards", () => {
  const f = stationRunnerAccess();
  const chosen = decide(f.access, "runner", "trash");
  expect(chosen.a.type).toBe("trash_accessed_card");
  const decline = getLegalActions(f.access, "runner").find(
    (a) => a.type === "decline_trash",
  )!;
  const stayed = execute(f.access, "runner", decline.actionId);
  let gone = execute(f.access, "runner", chosen.a.actionId, chosen.choices);
  const first = decide(gone, "corp", "discard");
  expect(first.choices?.selectedOptionIds).toHaveLength(2);
  const selectedIds = first.choices!.selectedOptionIds as string[];
  const discarded = selectedIds.map(
    (id) => gone.pendingChoice!.options.find((o) => o.id === id)!.value,
  );
  expect(new Set(discarded).size).toBe(2);
  gone = execute(gone, "corp", first.a.actionId, first.choices);
  for (const id of discarded) {
    expect(stayed.corp.hq).toContain(id);
    expect(gone.corp.archives).toContain(id);
    expect(gone.corp.hq).not.toContain(id);
  }
  expect(gone.corp.hq.length).toBe(stayed.corp.hq.length - 2);
  expect(gone.runner.credits).toBe(stayed.runner.credits);
  expect(gone.corp.archives).toContain(f.id);
  for (const s of [gone, stayed])
    expect(
      replayEvents(f.access, s.eventLog.slice(f.access.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
});
