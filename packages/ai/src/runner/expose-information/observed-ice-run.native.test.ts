import { readFileSync } from "node:fs";
import { afterEach, beforeAll, expect, it } from "vitest";
import {
  createGameAfterSetup,
  DEMO_DECKS,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import {
  apply,
  applyChoices,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
const cp = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-human-1364-exposed-ice-d31.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const runnerDeck: DeckDefinition = {
  id: "observed-ice-run",
  name: "Observed ICE run",
  side: "runner",
  identity: 587,
  cards: cp.input.ownDeckSnapshot.cards.map(
    (c: { cardId: number; quantity: number }) => ({
      id: c.cardId,
      quantity: c.quantity,
    }),
  ),
};
function exposedPosition(ice = 589, programs: number[] = []) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "observed-ice-run",
      runnerDeck: {
        ...runnerDeck,
        cards: [
          ...runnerDeck.cards,
          ...programs
            .filter((id) => !runnerDeck.cards.some((c) => c.id === id))
            .map((id) => ({ id, quantity: 1 })),
        ],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards.filter((c) => c.id !== ice),
          { id: ice, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 4;
  state.corp.credits = 17;
  for (const id of programs) installRunnerProgramForTest(state, id);
  if (programs.length) state.runner.credits = 60;
  putCorpIceOnServer(state, "hq", ice);
  const hiddenId = putCorpIceOnServer(state, "rd", 590);
  const source = moveRunnerCardToGrip(state, 303);
  const initial = structuredClone(state);
  const eventStart = state.eventLog.length;
  state = apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === source,
  );
  const exposedRef = getPlayerView(state, "runner").servers.find(
    (s) => s.id === "hq",
  )!.ice[0]!.instanceId;
  state = applyChoices(state, "runner", [`card_${exposedRef}`]);
  return { state, initial, eventStart, hiddenId };
}
let baseline: ReturnType<typeof exposedPosition>;
beforeAll(() => {
  baseline = exposedPosition();
});

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `observed-${state.stateVersion}`,
    actionNumber: state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: "observed-ice-run",
      side: "runner",
      cards: [
        ...cp.input.ownDeckSnapshot.cards,
        ...[252, 248]
          .filter((id) =>
            state.runner.rig.programs.some(
              (key) => state.cardInstances[key]?.definitionId === id,
            ),
          )
          .map((cardId) => ({ cardId, quantity: 1 })),
      ],
    },
  });
}
it("keeps public exposure and fresh conditional rez facts without revealing another ICE", () => {
  const f = baseline;
  const before = hashState(f.state);
  const view = getPlayerView(f.state, "runner");
  expect(view.servers.find((s) => s.id === "hq")!.ice[0]).toMatchObject({
    known: true,
    rezzed: false,
    definitionId: 589,
    effectivePostRezRunQuote: {
      complete: true,
      expiresAtStateVersion: f.state.stateVersion,
    },
    effectiveRezCostQuote: { complete: true },
  });
  expect(view.servers.find((s) => s.id === "rd")!.ice[0]).toMatchObject({
    known: false,
  });
  expect(JSON.stringify(view.servers.find((s) => s.id === "rd"))).not.toContain(
    f.hiddenId,
  );
  expect(hashState(f.state)).toBe(before);
  const replay = replayEvents(f.initial, f.state.eventLog.slice(f.eventStart));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(f.state));
});
it("recommends finding a breaker and avoids HQ while the Corp can rez the observed Wall", () => {
  const input = inputFor(baseline.state);
  const targets = evaluateRunnerRunTargets({ input });
  expect(targets.find((t) => t.targetServerId === "hq")).toMatchObject({
    recommendation: "find_breaker_first",
  });
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed).toBe(false);
  expect(action).toBeDefined();
  expect(action).not.toMatchObject({
    type: "start_run",
    payload: { serverId: "hq" },
  });
});
it("allows entry while the Corp cannot fund the known rez", () => {
  const state = structuredClone(baseline.state);
  state.corp.credits = 0;
  const targets = evaluateRunnerRunTargets({ input: inputFor(state) });
  expect(targets.find((t) => t.targetServerId === "hq")?.pathPassability).toBe(
    "reachable",
  );
});
it("keeps missing post-rez evidence unknown instead of inventing a free path", () => {
  const input = inputFor(baseline.state);
  delete input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
    .effectivePostRezRunQuote;
  expect(
    evaluateRunnerRunTargets({ input }).find((t) => t.targetServerId === "hq"),
  ).toMatchObject({
    pathPassability: "unknown_post_rez",
    recommendation: "do_not_run_now",
  });
});
it("forgets the observation when a public board mutation breaks its position binding", () => {
  const state = structuredClone(baseline.state);
  const previous = state.eventLog.at(-1)!;
  const event: GameState["eventLog"][number] = {
    ...previous,
    eventId: previous.eventId + 1,
    publicPayload: {
      actionType: "install_card",
      serverId: "hq",
      installPlacement: "ice",
    },
  };
  state.eventLog.push(event);
  expect(
    getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!.ice[0]!
      .known,
  ).toBe(false);
});

it.each([75, 98])(
  "prices both funded subtypes of observed ICE %i and rejects incomplete evidence",
  (id) => {
    const { state, initial, eventStart } = exposedPosition(id, [252, 248]);
    const before = hashState(state);
    const input = inputFor(state);
    const target = () =>
      evaluateRunnerRunTargets({ input }).find(
        (t) => t.targetServerId === "hq",
      )!;
    const ice = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
    expect(target().pathPassability).toBe("reachable");
    expect(
      input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!
        .runnerSubtypeRezQuotes,
    ).toBeUndefined();
    expect(hashState(state)).toBe(before);
    const replay = replayEvents(initial, state.eventLog.slice(eventStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(before);
    const quotes = ice.runnerSubtypeRezQuotes!;
    expect(quotes.base?.complete).toBe(true);
    expect(target().routeQuote?.conditionalReasons).toContain(
      "visible_known_ice_rez_response",
    );
    expect(quotes.alternate?.complete).toBe(true);
    quotes.alternate!.expiresAtStateVersion--;
    expect(target().pathPassability).toBe("unknown_post_rez");
    delete quotes.alternate;
    expect(target().pathPassability).toBe("unknown_post_rez");
  },
);
it("requires a Wall breaker only when the alternative is funded", () => {
  const { state } = exposedPosition(75, [252]);
  const target = () =>
    evaluateRunnerRunTargets({ input: inputFor(state) }).find(
      (t) => t.targetServerId === "hq",
    )!;
  state.corp.credits = 5;
  expect(target().pathPassability).toBe("reachable");
  state.corp.credits = 6;
  expect(target().pathPassability).toBe("reachable");
  state.corp.credits = 7;
  expect(target().recommendation).toBe("find_breaker_first");
});
