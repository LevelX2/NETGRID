// The partial-break contract requires an ETR-only payment with the credit
// loss left intact. The live grouped break is covered by finite-breaker-credit-loss.
import { vi } from "vitest";
vi.mock(
  "../../../../cards/src/specs/maintenance-window/mw_r04_nightjar.card-spec",
  async (importOriginal) => {
    const { cardSpec } =
      await importOriginal<
        typeof import("../../../../cards/src/specs/maintenance-window/mw_r04_nightjar.card-spec")
      >();
    return {
      cardSpec: {
        ...cardSpec,
        engine: {
          ...cardSpec.engine,
          icebreakerAbilities: cardSpec.engine.icebreakerAbilities.map((a) =>
            a.kind === "break_subroutine" && a.additionalCost
              ? { ...a, count: 1 }
              : a,
          ),
        },
      },
    };
  },
);
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type DeckDefinition,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  moveRunnerCardCopyToGrip,
  putCorpIceCopyOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  currentEncounteredIceCard,
  currentEncounterRequiresFullBreak,
} from "../../runtime/current-encounter";
import { completeEncounterBreakerPayment } from "./run-window-encounter-payment";

function withCards(
  deck: DeckDefinition,
  id: string,
  cards: Record<number, number>,
): DeckDefinition {
  return {
    ...deck,
    id,
    cards: [
      ...deck.cards.filter((c) => cards[c.id] === undefined),
      ...Object.entries(cards).map(([id, quantity]) => ({
        id: Number(id),
        quantity,
      })),
    ],
  };
}
function step(state: GameState, action: LegalAction) {
  const before = structuredClone(state);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}:${result.error.message}`);
  expect(validateGameState(result.state).ok).toBe(true);
  const replay = replayEvents(before, [result.event]);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
  return result.state;
}

function encounter(
  options: {
    credits?: number;
    badPublicity?: number;
    buffer?: boolean;
    future?: "known" | "unknown";
    fullBreak?: boolean;
  } = {},
) {
  const runnerDeck = withCards(
    DEMO_DECKS.demo_runner_001,
    "native-complete-loss-runner",
    { 660: 1, 668: 1 },
  );
  const corpDeck = withCards(
    DEMO_DECKS.demo_corp_001,
    "native-complete-loss-corp",
    { 654: 2, 667: 1, 454: 1 },
  );
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-complete-loss-" + JSON.stringify(options),
      runnerDeck,
      corpDeck,
      traceRulesProfile: "modern_open",
    }),
  );
  const board = RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(660)
    .withRunnerCredits(30)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpCredits(0)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 667, 2);
  if (options.future === "known") board.withRezzedCorpIceOnServer("r1", 654);
  if (options.future === "unknown") board.withCorpIceOnServer("r1", 654);
  if (options.future) {
    const outer = putCorpIceCopyOnServer(state, "r1", 654);
    state.cardInstances[outer]!.faceup = true;
    state.cardInstances[outer]!.rezzed = true;
  } else board.withRezzedCorpIceOnServer("r1", 654);
  if (options.fullBreak) board.withRezzedCorpIceOnServer("r1", 454);
  if (options.buffer) {
    const source = moveRunnerCardCopyToGrip(state, 668);
    const install = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === source,
    )!;
    state = step(state, install);
  }
  state.runner.credits = options.credits ?? 15;
  state.runner.clicks = 1;
  state.corp.badPublicity = options.badPublicity ?? 0;
  expect(validateGameState(state).ok).toBe(true);
  const initial = structuredClone(state);
  state = step(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!,
  );
  for (let n = 0; n < 16; n++) {
    if (
      getPlayerView(state, "runner").run?.encounteredIce?.definitionId ===
        654 &&
      state.run?.phase === "encounter_ice"
    )
      break;
    const all = [
      ...getLegalActions(state, "runner"),
      ...getLegalActions(state, "corp"),
    ];
    const advance =
      all.find((a) => a.type === "continue_run") ??
      all.find((a) => a.type === "decline_rez");
    if (!advance)
      throw Error("No native continuation to the current credit-loss ICE");
    state = step(state, advance);
  }
  const ownDeckSnapshot = {
    deckSnapshotId: runnerDeck.id,
    side: "runner" as const,
    cards: runnerDeck.cards.map((c) => ({
      cardId: c.id,
      quantity: c.quantity,
    })),
  };
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot,
  });
  expect(currentEncounteredIceCard(input)?.definitionId).toBe(654);
  expect(input.playerView.servers.find((s) => s.id === "r1")?.ice).toHaveLength(
    options.future || options.fullBreak ? 2 : 1,
  );
  const etr = input.legalActions.find(
    (a) =>
      a.type === "break_subroutine" &&
      a.costs.some((c) => c.maintenanceSourceCardId !== undefined) &&
      a.payload?.subroutineIndex === 1,
  );
  return { state, initial, input, etr };
}

it("quotes the actual consuming ETR break and remaining cash loss, then reaches a replayable steal", () => {
  const f = encounter(),
    before = hashState(f.state);
  expect(f.etr).toBeDefined();
  const payment = completeEncounterBreakerPayment(f.input, f.etr!);
  expect(payment).toMatchObject({
    cost: 3,
    cashCost: 3,
    liquidCreditsAfterPayment: 12,
  });
  const source = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]?.definitionId === 660,
  )!;
  expect(f.etr!.source).toBe(source);
  expect(f.etr!.costs.some((c) => c.maintenanceSourceCardId === source)).toBe(true);
  expect(payment?.rig.find((c) => c.instanceId === source)?.maintenance).toBe(true);
  expect(hashState(f.state)).toBe(before);
  let state = step(f.state, f.etr!);
  expect(state.runner.credits).toBe(14);
  for (let n = 0; n < 12 && state.run; n++) {
    const safe = [
      ...getLegalActions(state, "runner"),
      ...getLegalActions(state, "corp"),
    ].filter((a) =>
      ["continue_run", "decline_rez", "access_card", "steal_agenda"].includes(
        a.type,
      ),
    );
    expect(safe).toHaveLength(1);
    state = step(state, safe[0]!);
  }
  expect(state.run).toBeUndefined();
  expect(state.runner.credits).toBe(12);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(2);
  const replay = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("clamps the loss to general money without consuming remaining run or breaker pools", () => {
  const f = encounter({ credits: 0, badPublicity: 2, buffer: true });
  expect(f.etr).toBeDefined();
  const payment = completeEncounterBreakerPayment(f.input, f.etr!);
  expect(payment).toMatchObject({
    cost: 1,
    cashCost: 0,
    liquidCreditsAfterPayment: 0,
    budget: { credits: 1, traceEligibleCredits: 0, icebreakerCredits: 3 },
  });
  let state = step(f.state, f.etr!);
  state = step(
    state,
    getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
  );
  expect(state.runner.credits).toBe(0);
  expect(state.run?.badPublicityCredits).toBe(1);
  expect(
    getPlayerView(state, "runner").own.rig?.find((c) => c.definitionId === 668)
      ?.counters?.bit,
  ).toBe(3);
});

it("does not quote a break absent from the current unfunded Engine offers", () => {
  const funded = encounter(),
    empty = encounter({ credits: 0 });
  expect(empty.etr).toBeUndefined();
  expect(
    completeEncounterBreakerPayment(empty.input, funded.etr!),
  ).toBeUndefined();
});

it("does not treat a real full-break damage obligation as a harmless credit-loss continuation", () => {
  const f = encounter({ fullBreak: true });
  expect(currentEncounterRequiresFullBreak(f.input)).toBe(true);
  expect(f.etr).toBeDefined();
  expect(completeEncounterBreakerPayment(f.input, f.etr!)).toBeUndefined();
});

it("does not promise a following Sentry path after consuming its only breaker", () => {
  const f = encounter({ future: "known" });
  expect(f.etr).toBeDefined();
  expect(completeEncounterBreakerPayment(f.input, f.etr!)).toBeUndefined();
});

it("does not infer a complete following path through unknown ICE", () => {
  const f = encounter({ future: "unknown" });
  expect(
    f.input.playerView.servers.find((s) => s.id === "r1")?.ice[0]?.known,
  ).toBe(false);
  expect(f.etr).toBeDefined();
  expect(completeEncounterBreakerPayment(f.input, f.etr!)).toBeUndefined();
});

it("fails visibly when the current credit-loss amount is missing", () => {
  const f = encounter(),
    ice = currentEncounteredIceCard(f.input)!;
  const malformed = {
    ...f.input,
    playerView: {
      ...f.input.playerView,
      run: {
        ...f.input.playerView.run!,
        encounteredIce: {
          ...ice,
          effectiveRunQuote: {
            ...ice.effectiveRunQuote!,
            subroutines: ice.effectiveRunQuote!.subroutines.map((sub) => {
              if (sub.type !== "runner_lose_credits") return sub;
              const { amount, ...rest } = sub;
              return rest;
            }),
          },
        },
      },
    },
  };
  expect(() => completeEncounterBreakerPayment(malformed, f.etr!)).toThrow(
    "Current Engine credit-loss amount is unavailable.",
  );
});
