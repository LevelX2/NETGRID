import {
  type CardInstance,
  type CardInstanceId,
  type GameState,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addCardCounter,
  cardCounter,
  clearCardCounters,
  ensureCorpTurnFlags,
  ensureRunnerTurnFlags,
  recordRunnerActionSpent,
  setCardCounter,
  spendCardCounter,
} from "./turn-flags-counters";

const CARD_ID = "counter_card" as CardInstanceId;

function state(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    runner: { rig: { programs: [], hardware: [], resources: [] } },
    corp: { servers: [], scoreArea: [] },
    cardInstances: {
      [CARD_ID]: {
        instanceId: CARD_ID,
        definitionId: 4104088909,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
        advancementCounters: 0,
        strengthModifier: 0,
      } as CardInstance,
    },
  } as unknown as GameState;
}

describe("turn-flags-counters", () => {
  it("does not import index or contain public payload wiring", () => {
    const source = readFileSync(
      new URL("./turn-flags-counters.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("publicContext");
    expect(source).not.toContain("randomPurpose");
  });

  it("mutates card counters with stable errors and cleanup behavior", () => {
    const current = state();

    expect(cardCounter(current, CARD_ID, "virus")).toBe(0);
    addCardCounter(current, CARD_ID, "virus", 2);
    expect(cardCounter(current, CARD_ID, "virus")).toBe(2);
    spendCardCounter(current, CARD_ID, "virus", 1);
    expect(cardCounter(current, CARD_ID, "virus")).toBe(1);
    setCardCounter(current, CARD_ID, "virus", 0);
    expect(current.cardInstances[CARD_ID]?.counters).toBeUndefined();
    expect(() => addCardCounter(current, CARD_ID, "virus", -1)).toThrow(
      "Counter amount ist ungueltig.",
    );
    expect(() => spendCardCounter(current, CARD_ID, "virus", 1)).toThrow(
      "Nicht genug Counter vorhanden.",
    );

    current.cardInstances[CARD_ID]!.advancementCounters = 2;
    setCardCounter(current, CARD_ID, "power", 3);
    clearCardCounters(current, CARD_ID);
    expect(current.cardInstances[CARD_ID]?.counters).toBeUndefined();
    expect(current.cardInstances[CARD_ID]?.advancementCounters).toBe(0);
  });

  it("retains ordinary counter boundaries, other counter types and atomic rejection", () => {
    const current = state();
    const missing = "ordinary_missing_counter_card" as CardInstanceId;
    expect(cardCounter(current, CARD_ID, "bit")).toBe(0);
    setCardCounter(current, CARD_ID, "power", 3);
    setCardCounter(current, CARD_ID, "bit", 2);
    spendCardCounter(current, CARD_ID, "bit", 2);
    expect(current.cardInstances[CARD_ID]?.counters).toEqual({ power: 3 });
    setCardCounter(current, CARD_ID, "power", 0);
    expect(current.cardInstances[CARD_ID]?.counters).toBeUndefined();
    spendCardCounter(current, CARD_ID, "bit", 0);
    expect(current.cardInstances[CARD_ID]?.counters).toBeUndefined();

    setCardCounter(current, CARD_ID, "bit", 1);
    const before = structuredClone(current);
    for (const amount of [-1, 0.5]) {
      expect(() => setCardCounter(current, CARD_ID, "bit", amount)).toThrow(
        "Counter amount ist ungueltig.",
      );
      expect(() => spendCardCounter(current, CARD_ID, "bit", amount)).toThrow(
        "Counter amount ist ungueltig.",
      );
      expect(current).toEqual(before);
    }
    expect(() => spendCardCounter(current, CARD_ID, "bit", 2)).toThrow(
      "Nicht genug Counter vorhanden.",
    );
    expect(() => cardCounter(current, missing, "bit")).toThrow(
      "CardInstance fehlt: ordinary_missing_counter_card",
    );
    expect(() => setCardCounter(current, missing, "bit", 0)).toThrow(
      "CardInstance fehlt: ordinary_missing_counter_card",
    );
    expect(() => spendCardCounter(current, missing, "bit", 0)).toThrow(
      "CardInstance fehlt: ordinary_missing_counter_card",
    );
    expect(() => setCardCounter(current, missing, "bit", -1)).toThrow(
      "Counter amount ist ungueltig.",
    );
    expect(current).toEqual(before);
  });

  it("ensures turn flags and records runner action spending", () => {
    const current = state();

    const runnerFlags = ensureRunnerTurnFlags(current);
    expect(runnerFlags.runAttemptsThisTurn).toBe(0);
    expect(runnerFlags.delayedInstallStartTurnResolvedSourceIds).toEqual([]);
    recordRunnerActionSpent(current, 2);
    expect(ensureRunnerTurnFlags(current).runnerActionOrdinal).toBe(2);

    const corpFlags = ensureCorpTurnFlags(current);
    expect(corpFlags.scoredBlackOpsAgendaThisTurn).toBe(false);
    expect(corpFlags.counterPreventionUsedSourceIdsThisTurn).toEqual([]);
  });
});
