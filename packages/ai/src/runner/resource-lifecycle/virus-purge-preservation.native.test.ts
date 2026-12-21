import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { installRunnerResourceForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { selectedRunnerPoolPreservation } from "./virus-purge-preservation";

function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: ReturnType<typeof chooseAiAction>["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
    ...(selectedChoices && { selectedChoices }),
  });
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}

it.each(["tax", "vienna"] as const)(
  "preserves the visible %s pool on the exact native Runner purge-replacement offer",
  (marker) => {
    const deck = DEMO_DECKS.demo_runner_001;
    let s = createGameAfterSetup({
      seed: "runner-tax-preservation",
      runnerDeck: {
        ...deck,
        cards: [
          ...deck.cards.filter((c) => c.id !== 367),
          { id: 367, quantity: 1 },
        ],
      },
    });
    const draw = getLegalActions(s, "corp").find(
      (a) => a.type === "mandatory_draw",
    );
    if (!draw) throw Error("Missing native draw.");
    s = apply(s, draw);
    installRunnerResourceForTest(s, 367);
    s.purgeableRunnerVirusCounters = { corp: { [marker]: 3 } };
    s.corp.clicks = 3;
    s.eventLog = [];
    expect(validateGameState(s).ok).toBe(true);
    const initial = structuredClone(s);
    const purge = getLegalActions(s, "corp").find(
      (a) => a.type === "purge_runner_virus_counters",
    );
    if (!purge) throw Error("Missing native pool purge.");
    s = apply(s, purge);
    const input = nativeInput(s, "runner");
    const action = input.legalActions.find((a) => a.type === "resolve_choice");
    if (!action) throw Error("Missing native Runner replacement choice.");
    const ids = [`corp_pool:${marker}:1`, `corp_pool:${marker}:2`];
    expect(selectedRunnerPoolPreservation(input, action)).toEqual(ids);
    const noOpeningEvent = {
      ...input,
      eventTail: [],
      playerView: { ...input.playerView, publicEvents: [] },
    };
    expect(
      selectedRunnerPoolPreservation(noOpeningEvent, action),
    ).toBeUndefined();
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(action.actionId);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(ids);
    const after = apply(s, action, decision.selectedChoices);
    expect(after.activeSide).toBe("corp");
    expect(after.purgeableRunnerVirusCounters?.corp?.[marker]).toBe(2);
    expect(replayEvents(initial, after.eventLog)).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  },
);
