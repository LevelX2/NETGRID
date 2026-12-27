import { describe, expect, it } from "vitest";
import { publicCreditGainContext } from "../../game/events/public-credit-gain-context";
import {
  bindChoiceSource,
  projectChronicleSequences,
  type GameState,
} from "@netgrid/shared";
import { getPlayerView, hashState, replayEvents } from "../../index";
import {
  CARD,
  choose,
  fixture,
  offer,
  run,
} from "../../../../../tests/maintenance-window/anika-pell/fixture";

function receipts(state: GameState, side: "corp" | "runner") {
  return getPlayerView(state, side).publicEvents.filter(
    (event) => event.publicPayload.creditGainReplacement,
  );
}

function gain(originStateVersion: number, step: 0 | 1) {
  return {
    originStateVersion,
    startId: 0,
    step,
    status: step === 0 ? "open" : "completed",
    owner: "corp",
    sourceDefinitionId: CARD,
    receipt: { kind: step === 0 ? "creditGainOpened" : "creditGainResolved" },
  };
}

describe("public origin of a pending credit gain", () => {
  it("binds two real allocations across a shared event, including open and replayed prefixes", () => {
    const f = fixture(2, true, true);
    const first = run(f.state);
    const second = choose(first, "redirect_1");
    const final = choose(second, "redirect_0");
    const a = first.stateVersion,
      b = second.stateVersion;
    expect(first.corp.credits).toBe(f.state.corp.credits);
    expect(second.corp.credits).toBe(f.state.corp.credits + 1);
    expect(final.corp.credits).toBe(f.state.corp.credits + 3);
    expect(final.cardInstances[f.bank!]!.counters?.recurring_credit).toBe(2);

    for (const [state, expected] of [
      [first, [[gain(a, 0)]]],
      [second, [[gain(a, 0)], [gain(a, 1), gain(b, 0)]]],
      [final, [[gain(a, 0)], [gain(a, 1), gain(b, 0)], [gain(b, 1)]]],
    ] as const) {
      const events = state.eventLog.slice(f.state.eventLog.length);
      expect(
        events.flatMap((e) => e.publicPayload.chronicleParts ?? []),
      ).toEqual(expected.flat());
      const replay = replayEvents(f.state, events);
      if (!replay.ok) throw Error(JSON.stringify(replay.errors));
      expect(hashState(replay.state)).toBe(hashState(state));
      for (const side of ["corp", "runner"] as const) {
        const shown = receipts(state, side);
        expect(shown.map((e) => e.publicPayload.chronicleParts)).toEqual(
          expected,
        );
        expect(shown[0]!.publicPayload.actor).toBe("runner");
        expect(receipts(replay.state, side)).toEqual(shown);
        const plan = projectChronicleSequences(shown);
        expect(plan.diagnostics).toEqual([]);
        expect(plan.sequences.map((s) => s.anchor?.eventId)).toEqual(
          shown.slice(0, Math.min(shown.length, 2)).map((e) => e.eventId),
        );
      }
    }
    const shown = receipts(final, "runner");
    expect(shown[1]!.publicPayload.creditGainReplacement).toMatchObject({
      resolved: {
        choiceId: first.pendingChoice!.choiceId,
        requestedCredits: 2,
        poolCredits: 1,
        redirectedCredits: 1,
        hostedCredits: 2,
        targetDefinitionId: 541,
      },
      opened: { choiceId: second.pendingChoice!.choiceId, requestedCredits: 2 },
    });
    expect(shown[2]!.publicPayload.creditGainReplacement).toMatchObject({
      resolved: {
        choiceId: second.pendingChoice!.choiceId,
        poolCredits: 2,
        redirectedCredits: 0,
        hostedCredits: 0,
      },
    });
  });
  it("requires the private journal anchor but keeps the origin in a truncated public view", () => {
    const f = fixture(1, true, true);
    const pending = run(f.state);
    expect(() => choose({ ...pending, eventLog: [] }, "redirect_0")).toThrow(
      "run_end_credit_progress_invalid",
    );
    const next = choose(pending, "redirect_0");
    const shown = receipts(next, "runner").slice(-1);
    expect(shown.map((e) => e.publicPayload.chronicleParts)).toEqual([
      [gain(pending.stateVersion, 1)],
    ]);
    expect(
      projectChronicleSequences(shown).diagnostics.map((d) => d.code),
    ).toEqual(["missing_start"]);
  });
  it("rejects a stale or nonpublic opening at its producer (controlled corruption)", () => {
    const f = fixture(1, true, true);
    const pending = run(f.state);
    const end = choose(pending, "redirect_0");
    const action = offer(pending, "corp", (a) => a.type === "resolve_choice");
    for (const override of [
      {
        source: bindChoiceSource("investment_firm.credit_gain", {
          stateVersion: pending.stateVersion - 1,
        }),
      },
      { visibility: "private_to_side" },
      { source: pending.pendingChoice!.source + ":extra" },
    ]) {
      const mutated = structuredClone(pending);
      Object.assign(mutated.pendingChoice!, override);
      expect(() => publicCreditGainContext(mutated, end, action)).toThrow(
        "public_credit_gain_origin_binding_invalid",
      );
    }
  });
  it("publishes no allocation or reference to unrezzed sources", () => {
    const f = fixture(2, false, true);
    const after = run(f.state);
    const events = after.eventLog.slice(f.state.eventLog.length);
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(event.publicPayload.creditGainReplacement).toBeUndefined();
      expect(event.publicPayload.chronicleParts).toBeUndefined();
    }
  });
});
