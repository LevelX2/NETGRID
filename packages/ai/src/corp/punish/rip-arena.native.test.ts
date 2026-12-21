import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  approachArena,
  arena,
  arenaFixture,
} from "../../../../../tests/cards/arena/fixture";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { projectExactCorpIceRezRoute } from "../../runtime/corp-exact-ice-rez-route";
import { assessCorpExactIceRezAgainstScoreReserves } from "../defense/corp-defense-score-reserve";
import { encounterRdExchangeSignal } from "./encounter-rd-exchange";

function execute(
  state: GameState,
  actionId: string,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const submitted = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "arena-native-" + state.stateVersion + "-" + actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(
    replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(submitted.state));
  return submitted.state;
}

it("rezzes Arena to defend the known Corp agenda without reading the unrevealed R&D top", () => {
  const f = arenaFixture("ice", false);
  const agenda = addRezzedCorpRootForTest(f.state, 8, "r1", "arena-ai-agenda");
  Object.assign(f.state.cardInstances[agenda]!, {
    rezzed: false,
    faceup: false,
    advancementCounters: 2,
  });
  const state = approachArena(f.state);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: "arena-native-rez",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
        { cardId: arena, quantity: 1 },
      ],
    },
  });
  const result = chooseAiAction(input);
  const choices = getLegalActions(state, "corp");
  const actual = choices.find((a) => a.actionId === result.actionId);
  expect(actual).toMatchObject({ type: "rez_ice", source: f.source });
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(JSON.stringify(actual)).not.toContain(f.top);
  const after = execute(state, actual!.actionId, result.selectedChoices);
  expect(after.corp.credits).toBe(state.corp.credits - 4);
  expect(after.run?.encounteredIceId).toBe(f.top);
  const pass = choices.find((a) => a.type === "decline_rez")!;
  const declined = execute(state, pass.actionId);
  expect(declined.corp.rd[0]).toBe(f.top);
  expect(declined.cardInstances[f.top]?.faceup).toBe(false);
  expect(declined.corp.credits).toBe(state.corp.credits);
});

it("does not re-admit Arena if the exact rez would break a funded Archives defense", () => {
  const f = arenaFixture("ice", false);
  f.state.matchId = "arena-native-archives-reserve";
  f.state.corp.credits = 7;
  const agenda = addRezzedCorpRootForTest(
    f.state,
    8,
    "r1",
    "arena-small-agenda",
  );
  Object.assign(f.state.cardInstances[agenda]!, {
    rezzed: false,
    faceup: false,
    advancementCounters: 2,
  });
  const blocker = addRezzedCorpIceForTest(
    f.state,
    451,
    "archives",
    "archives-defender",
  );
  Object.assign(f.state.cardInstances[blocker]!, {
    rezzed: false,
    faceup: false,
  });
  for (const suffix of ["one", "two", "three"]) {
    const archived = addCorpCardToHqForTest(
      f.state,
      8,
      `archives-agenda-${suffix}`,
    );
    removeFromAllZones(f.state, archived);
    f.state.corp.archives.push(archived);
    f.state.cardInstances[archived]!.zone = { side: "corp", zone: "archives" };
  }
  const state = approachArena(f.state);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: "arena-native-archives-reserve",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
        { cardId: arena, quantity: 1 },
        { cardId: 451, quantity: 1 },
      ],
    },
  });
  expect(input.playerView.opponent.clicks).toBeGreaterThan(0);
  const rez = input.legalActions.find(
    (action) => action.type === "rez_ice" && action.source === f.source,
  )!;
  expect(rez).toBeDefined();
  const candidate = buildActionSemanticCandidates({
    legalActions: [rez],
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: { [f.source]: arena },
  })[0]!;
  const sourceCard = input.playerView.servers
    .find((s) => s.id === "r1")!
    .ice.find((ice) => ice.instanceId === f.source)!;
  const route = projectExactCorpIceRezRoute({
    input,
    candidate,
    sourceCard,
    targetServerId: "r1",
  })!;
  expect(route).toBeDefined();
  // The card-specific proposal is otherwise valid; it is the explicit
  // competing reserve, not another Arena prerequisite, that blocks it.
  expect(encounterRdExchangeSignal(input, candidate, rez, [])).toMatchObject({
    actionIds: [rez.actionId],
    priorityClass: "P3",
  });
  expect(
    assessCorpExactIceRezAgainstScoreReserves({
      input,
      route,
      scoreProjects: [],
    }),
  ).toMatchObject({
    preservesReserve: false,
    availableCreditsAfterRez: 3,
    opportunity: {
      reason: "funded_alternative_protection",
      claims: [expect.objectContaining({ serverId: "archives", credits: 4 })],
    },
  });
  const result = chooseAiAction(input, { persistTacticalPlanMemory: false });
  const actual = input.legalActions.find((a) => a.actionId === result.actionId);
  expect(actual).toMatchObject({ type: "decline_rez" });
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const after = execute(state, actual!.actionId, result.selectedChoices);
  expect(after.corp.credits).toBe(7);
  expect(after.corp.rd[0]).toBe(f.top);
});
