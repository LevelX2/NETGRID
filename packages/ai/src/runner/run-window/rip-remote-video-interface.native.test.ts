import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { expect, it } from "vitest";
import {
  brazen,
  brazenAccess,
} from "../../../../../tests/cards/brazen-ai/fixture";
import {
  addInstalledRemoteVideo,
  plainAgenda,
  remoteVideo,
  remoteVideoAccess,
  remoteVideoFixture,
  remoteVideoRunnerDeck,
} from "../../../../../tests/cards/remote-video-interface/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function native(state: GameState, key: string) {
  const side = state.activeSide;
  const deck =
    side === "runner"
      ? remoteVideoRunnerDeck
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: plainAgenda, quantity: 1 },
          { id: brazen, quantity: 1 },
          { id: 578, quantity: 1 },
        ];
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `rip-video-${key}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `rip-video-${side}`,
      cards: [
        ...new Map(
          deck.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    action: input.legalActions.find(
      (offer) => offer.actionId === decision.actionId,
    )!,
    decision,
    input,
  };
}

function advance(
  state: GameState,
  action: LegalAction,
  key: string,
  selectedChoices?: ReturnType<typeof native>["decision"]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `rip-video-${key}:${state.stateVersion}:${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function useDecision(state: GameState, key: string) {
  const first = native(state, key);
  return advance(state, first.action, key, first.decision.selectedChoices);
}

function finishRun(state: GameState, key: string) {
  for (let i = 0; state.run && !state.winner && i < 12; i++)
    state = useDecision(state, key);
  expect(state.run).toBeUndefined();
  return state;
}

function checkReplay(start: GameState, result: GameState) {
  expect(
    replayEvents(start, result.eventLog.slice(start.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
}

function alternative(
  state: GameState,
  chosen: ReturnType<typeof native>,
  key: string,
) {
  const strongest = chosen.decision.decisionDebug?.actionAlternatives?.find(
    (entry) => !entry.selected && !entry.excluded,
  );
  expect(strongest).toBeDefined();
  const other = chosen.input.legalActions.find(
    (a) => a.actionId === strongest?.actionId,
  )!;
  return { other, result: finishRun(advance(state, other, key), key) };
}

it("scores the immediate winner instead of funding a future action", () => {
  const f = remoteVideoFixture({ installed: true, matchPoint: true });
  const accessed = remoteVideoAccess(f.state);
  const chosen = native(accessed, "win");
  expect(chosen.action.type).toBe("steal_agenda");
  const victory = advance(
    accessed,
    chosen.action,
    "win",
    chosen.decision.selectedChoices,
  );
  expect(victory.winner).toBe("runner");
  expect(victory.runner.scoreArea).toContain(f.agenda);
  const alternate = alternative(accessed, chosen, "declined-win");
  expect(alternate.other.type).toBe("decline_trash");
  expect(alternate.result.winner).toBeNull();
  checkReplay(accessed, victory);
  checkReplay(accessed, alternate.result);
});

it("declines a non-winning five-credit score in a liquidity crunch", () => {
  const f = brazenAccess({ tax: true, runnerCredits: 5 });
  const source = addInstalledRemoteVideo(f.beforeAccess);
  // A plain 2-point agenda alongside the actual rezzed Red Herrings isolates
  // this hardware's payout from Brazen AI's separate on-access gain.
  f.beforeAccess.cardInstances[f.id]!.definitionId = plainAgenda;
  for (const id of [...f.beforeAccess.runner.grip]) {
    removeFromAllZones(f.beforeAccess, id);
    f.beforeAccess.runner.heap.unshift(id);
    f.beforeAccess.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  const accessed = useDecision(f.beforeAccess, "reveal");
  expect(accessed.run?.accessedCardId).toBe(f.id);
  const chosen = native(accessed, "liquidity");
  expect(chosen.action).toMatchObject({
    type: "decline_trash",
    payload: { agendaVoluntaryDeclineSourceDefinitionId: remoteVideo },
  });
  const declined = finishRun(
    advance(
      accessed,
      chosen.action,
      "liquidity",
      chosen.decision.selectedChoices,
    ),
    "liquidity",
  );
  expect(declined.runner.credits).toBe(4);
  expect(
    declined.corp.archives.some(
      (id) => declined.cardInstances[id]?.definitionId === 578,
    ),
  ).toBe(true);
  expect(declined.runner.scoreArea).not.toContain(f.id);
  const payout = native(declined, "payout-check").input.legalActions.find(
    (a) => a.type === "activated_card_ability" && a.source === source,
  )!;
  expect(payout).toBeDefined();
  const paid = advance(declined, payout, "valid-five-credit-alternative");
  expect(paid.runner.credits).toBe(9);
  expect(paid.runner.clicks).toBe(declined.runner.clicks - 1);
  const alternate = alternative(accessed, chosen, "purchase");
  expect(alternate.other.type).toBe("steal_agenda");
  expect(alternate.result.runner.credits).toBe(0);
  expect(alternate.result.runner.scoreArea).toContain(f.id);
  checkReplay(f.beforeAccess, paid);
  checkReplay(accessed, alternate.result);
});

it("uses the paid action natively after accessing an unaffordable Fetal AI in Archives", () => {
  const f = remoteVideoFixture({
    installed: true,
    credits: 0,
    archive: true,
    agenda: 62,
  });
  const serverIds = f.state.corp.servers
    .map(({ id }) => id)
    .filter((id) => id !== "archives");
  for (const serverId of serverIds) {
    const id = addCorpCardToHqForTest(
      f.state,
      491,
      `runner-video-wall-${serverId}`,
    );
    removeFromAllZones(f.state, id);
    f.state.corp.servers.find((server) => server.id === serverId)!.ice.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId },
      rezzed: true,
      faceup: true,
    });
  }
  const start = native(f.state, "archive-start").input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "archives",
  )!;
  const first = advance(f.state, start, "archive-start");
  const declined = finishRun(first, "archive-run");
  expect(declined.runner.credits).toBe(0);
  expect(declined.runner.scoreArea).not.toContain(f.agenda);
  const payout = native(declined, "funding");
  expect(payout.action).toMatchObject({
    type: "activated_card_ability",
    source: f.sources[0],
  });
  expect(payout.action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(1);
  const paid = advance(
    declined,
    payout.action,
    "funding",
    payout.decision.selectedChoices,
  );
  expect(paid.runner.credits).toBe(5);
  const other = alternative(declined, payout, "funding-rival");
  expect(other.result.runner.credits).toBeLessThan(5);
  checkReplay(f.state, paid);
  checkReplay(declined, other.result);
});
