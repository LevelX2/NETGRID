import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModifierDefinition } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { createGame, getPlayerView, hashState, replayEvents } from "../index";
import {
  apply,
  applyChoice,
  MECHANIC_SMOKE_GAMES,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  setCardCounterForTest,
  sourceDefinition,
  toRunnerTurn,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { traceChoiceOptionIdForDefinition } from "../test-fixtures/index-test-helpers";

// Synthetic identity definitions in this isolated test module only. The real
// printed definition lookup, format-resolved runtime port, setup and actions
// still execute; no registry entry, rule or live game is modified.
vi.mock("../card-definitions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../card-definitions")>();
  return {
    ...actual,
    CARD_DEFINITIONS_BY_ID: { ...actual.CARD_DEFINITIONS_BY_ID },
  };
});
const printedRunner = CARD_DEFINITIONS_BY_ID[587]!;
const printedCorp = CARD_DEFINITIONS_BY_ID[3]!;
function modifier(
  modifierId: string,
  kind: ModifierDefinition["kind"],
  side: ModifierDefinition["side"],
  duration: ModifierDefinition["duration"],
  amount: number,
): ModifierDefinition {
  return { modifierId, kind, side, duration, amount };
}
function syntheticRunner(modifiers: ModifierDefinition[], baseLink = 0) {
  Object.assign(CARD_DEFINITIONS_BY_ID, {
    587: { ...printedRunner, baseLink, modifiers },
  });
}
afterEach(() => {
  Object.assign(CARD_DEFINITIONS_BY_ID, { 587: printedRunner, 3: printedCorp });
});

describe("identity modifier native owners with isolated synthetic catalogue entries", () => {
  it("filters static memory and separately books both matching starting credits", () => {
    syntheticRunner([
      modifier("memory-plus", "memory_limit", "runner", "static", 2),
      modifier("memory-minus", "memory_limit", "runner", "static", -1),
      modifier("wrong-side-invalid", "memory_limit", "corp", "static", 0.5),
      modifier(
        "wrong-duration-invalid",
        "memory_limit",
        "runner",
        "setup",
        0.5,
      ),
      modifier("wrong-kind-invalid", "base_link", "runner", "static", 0.5),
      modifier("start-one", "starting_credits", "runner", "setup", 2),
      modifier("start-two", "starting_credits", "runner", "setup", 3),
      modifier("start-wrong-side", "starting_credits", "corp", "setup", -100),
      modifier(
        "start-wrong-duration",
        "starting_credits",
        "runner",
        "static",
        -100,
      ),
    ]);
    Object.assign(CARD_DEFINITIONS_BY_ID, {
      3: {
        ...printedCorp,
        modifiers: [
          modifier("corp-start", "starting_credits", "corp", "setup", 4),
        ],
      },
    });
    const state = createGame({
      seed: "u47-synthetic-setup",
      setupMode: "completed",
    });
    expect(state.runner.memoryLimit).toBe(5);
    expect(state.runner.credits).toBe(10);
    expect(state.corp.credits).toBe(9);
    expect(state.identityAbilityUsage?.runner?.setupAbilities).toEqual([
      "start-one",
      "start-two",
    ]);
    expect(state.identityAbilityUsage?.corp?.setupAbilities).toEqual([
      "corp-start",
    ]);
  });
  it("returns the original base memory and credits when no identity modifier matches", () => {
    syntheticRunner([
      modifier("wrong-side", "memory_limit", "corp", "static", 0.5),
      modifier("wrong-duration", "memory_limit", "runner", "setup", 0.5),
      modifier("wrong-kind", "base_link", "runner", "static", 0.5),
    ]);
    const state = createGame({
      seed: "u47-synthetic-empty",
      setupMode: "completed",
    });
    expect(state.runner.memoryLimit).toBe(4);
    expect(state.runner.credits).toBe(5);
    expect(state.identityAbilityUsage?.runner).toBeUndefined();
  });
  it("rejects a matching fractional static amount before the separate setup credits owner", () => {
    syntheticRunner([
      modifier("fraction", "memory_limit", "runner", "static", 0.5),
      modifier("bad-credit", "starting_credits", "runner", "setup", -1),
    ]);
    expect(() => createGame({ seed: "u47-synthetic-invalid-static" })).toThrow(
      "Identity-Modifier ist ungueltig.",
    );
  });
  it("rejects an individually negative setup credit even when the sum is positive", () => {
    syntheticRunner([
      modifier("first-positive", "starting_credits", "runner", "setup", 10),
      modifier("then-negative", "starting_credits", "runner", "setup", -1),
    ]);
    expect(() => createGame({ seed: "u47-synthetic-negative-start" })).toThrow(
      "Setup-Credit-Modifier ist ungueltig.",
    );
  });
  it("rejects an individually fractional setup credit", () => {
    syntheticRunner([
      modifier("fraction-credit", "starting_credits", "runner", "setup", 0.5),
    ]);
    expect(() => createGame({ seed: "u47-synthetic-fraction-start" })).toThrow(
      "Setup-Credit-Modifier ist ungueltig.",
    );
  });
  it("rejects an actual memory underflow after summing valid static negative amounts", () => {
    syntheticRunner([
      modifier("underflow", "memory_limit", "runner", "static", -5),
    ]);
    expect(() => createGame({ seed: "u47-synthetic-underflow" })).toThrow(
      "Runner-Memory-Limit ist ungueltig.",
    );
  });
  it.each([
    { crying: 1, expected: 2 },
    { crying: 3, expected: 0 },
  ])(
    "uses format-resolved identity base link, static negatives and crying=$crying in actual trace actions",
    ({ crying, expected }) => {
      syntheticRunner(
        [
          modifier("link-plus", "base_link", "runner", "static", 2),
          modifier("link-minus", "base_link", "runner", "static", -1),
          modifier("wrong-side", "base_link", "corp", "static", 0.5),
          modifier("wrong-duration", "base_link", "runner", "setup", 0.5),
        ],
        3,
      );
      let state = toRunnerTurn(
        MECHANIC_SMOKE_GAMES.programSubtypeHosting(
          `u47-synthetic-trace-${crying}`,
        ),
      );
      state.runner.credits = 12;
      state.corp.credits = 8;
      setCardCounterForTest(state, state.runner.identity, "crying", crying);
      moveRunnerCardToGrip(state, 215);
      moveRunnerCardToGrip(state, 360);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && sourceDefinition(state, a) === 215,
      );
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && sourceDefinition(state, a) === 360,
      );
      putCorpIceOnServer(state, "rd", 458);
      const initial = structuredClone(state);
      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      );
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_ice" && sourceDefinition(state, a) === 458,
      );
      state = apply(state, "runner", (a) => a.type === "continue_run");
      state = applyChoice(state, "corp", "bid_1");
      expect(state.trace).toMatchObject({
        status: "base_link",
        runnerLink: expected,
        traceValue: 5,
      });
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        runnerLink: expected,
        traceValue: 5,
      });
      state = applyChoice(
        state,
        "runner",
        traceChoiceOptionIdForDefinition(state, 360, "trace_base_link_"),
      );
      expect(state.trace).toMatchObject({
        status: "runner_bid",
        runnerLink: expected + 9,
      });
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
      for (const side of ["runner", "corp"] as const)
        expect(
          getPlayerView(replay.state, side).publicEvents.filter(
            (e) => e.stateVersionAfter > initial.stateVersion,
          ),
        ).toEqual(
          getPlayerView(state, side).publicEvents.filter(
            (e) => e.stateVersionAfter > initial.stateVersion,
          ),
        );
    },
  );
});
