import type { PublicChronicleSequence, PublicGameEvent } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { projectChronicleSequences } from "./chronicle-sequences";

function part(
  eventId: number,
  origin: number,
  step: number,
  phase: Extract<
    PublicChronicleSequence,
    { family: "paid_hq_review" }
  >["data"]["phase"],
  overrides: Partial<
    Extract<PublicChronicleSequence, { family: "paid_hq_review" }>
  > = {},
): PublicGameEvent {
  const role =
    phase === "choose"
      ? "start"
      : phase === "shown"
        ? "progress"
        : phase === "empty"
          ? "single"
          : "finish";
  return {
    eventId,
    type: "resolve_choice",
    stateVersionBefore: eventId - 1,
    stateVersionAfter: eventId,
    stateHashAfter: "fnv1a:example",
    publicPayload: {
      chronicleSequence: {
        family: "paid_hq_review",
        originStateVersion: origin,
        step,
        role,
        status: role === "start" || role === "progress" ? "open" : "completed",
        owner: "runner",
        source: 1266,
        replacesAction: true,
        data: {
          phase,
          printedPrice: 5,
          paidCard: 1270,
          count: phase === "empty" ? 0 : 2,
        },
        ...overrides,
      },
    },
  };
}

describe("public chronicle sequences", () => {
  it("uses explicit binding for interleaved sequences of one source, without joining their facts", () => {
    const one = part(10, 10, 0, "choose");
    const two = part(11, 11, 0, "choose");
    const independent = {
      ...part(12, 12, 0, "empty"),
      publicPayload: { actionType: "gain_credit" },
    };
    const plan = projectChronicleSequences([
      one,
      two,
      independent,
      part(13, 11, 1, "shown"),
      part(14, 11, 2, "done"),
      part(15, 10, 1, "shown"),
      part(16, 10, 2, "shown"),
      part(17, 10, 3, "done"),
      part(18, 18, 0, "empty"),
    ]);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.anchorByEventId).toEqual({ 14: 11, 17: 10 });
    expect(plan.replacedActionEventIds).toEqual(new Set([10, 11, 13, 15, 16]));
    expect(plan.presentationByEventId).toMatchObject({
      14: "summary",
      17: "summary",
      18: "summary",
    });
    expect(plan.presentationByEventId[independent.eventId]).toBeUndefined();
  });

  it("replaces only the sequence facet, preserving an action carrying an independent visible effect", () => {
    const first = part(2, 2, 0, "choose");
    const progress = part(3, 2, 1, "shown");
    progress.publicPayload.resolvedEffects = [
      {
        effectId: 0,
        kind: "gain_credits",
        visibility: "public",
        side: "corp",
        amount: 2,
      },
    ];
    const terminal = part(4, 2, 2, "done");
    const unchanged = structuredClone(progress);
    const plan = projectChronicleSequences([first, progress, terminal]);
    expect(plan.replacedActionEventIds).toEqual(new Set([2]));
    expect(plan.presentationByEventId[3]).toBe("replaced_step");
    expect(progress).toEqual(unchanged);
  });

  it("distinguishes open, completed, declined and aborted without inventing success in an excerpt", () => {
    const start = part(20, 20, 0, "choose");
    const middle = part(21, 20, 1, "shown");
    const done = part(22, 20, 2, "done");
    expect(
      projectChronicleSequences([start, middle]).presentationByEventId[21],
    ).toBe("step");
    expect(
      projectChronicleSequences([start, middle, done])
        .presentationByEventId[22],
    ).toBe("summary");
    for (const status of ["declined", "aborted"] as const) {
      const ending = part(22, 20, 2, "done", { status });
      expect(ending.publicPayload.chronicleSequence!.status).toBe(status);
      expect(
        projectChronicleSequences([start, middle, ending])
          .presentationByEventId[22],
      ).toBe("summary");
    }
    const truncated = projectChronicleSequences([middle, done]);
    expect(truncated.presentationByEventId[22]).toBe("incomplete");
    expect(truncated.diagnostics).toContainEqual({
      eventId: 21,
      code: "missing_start",
    });
    expect(projectChronicleSequences([start, done]).diagnostics).toContainEqual(
      { eventId: 22, code: "step_gap" },
    );
  });

  it("deduplicates repeated delivery but does not collapse changed or conflicting receipts", () => {
    const first = part(30, 30, 0, "choose");
    const middle = part(31, 30, 1, "shown");
    const done = part(32, 30, 2, "done");
    expect(projectChronicleSequences([first, middle, middle, done])).toEqual(
      projectChronicleSequences([first, middle, done]),
    );
    const mismatch = part(32, 30, 2, "done", { source: 1265 });
    expect(
      projectChronicleSequences([first, middle, mismatch]).diagnostics,
    ).toContainEqual({ eventId: 32, code: "binding_mismatch" });
    const duplicate = projectChronicleSequences([
      first,
      middle,
      done,
      mismatch,
    ]);
    expect(duplicate.diagnostics).toContainEqual({
      eventId: 32,
      code: "conflicting_delivery",
    });
    expect(duplicate.replacedActionEventIds.size).toBe(0);
  });
  it("rejects a receipt with non-allowlisted private data even during repeated delivery", () => {
    const first = part(40, 40, 0, "choose");
    const middle = part(41, 40, 1, "shown");
    const last = part(42, 40, 2, "done");
    const bad = structuredClone(middle);
    Object.assign(bad.publicPayload.chronicleSequence!.data, {
      privateCardInstance: "not-public",
    });
    const plan = projectChronicleSequences([first, middle, bad, last]);
    expect(plan.diagnostics).toContainEqual({
      eventId: 41,
      code: "invalid_part",
    });
    expect(plan.replacedActionEventIds.size).toBe(0);
    expect(JSON.stringify(plan)).not.toContain("not-public");
  });
});
