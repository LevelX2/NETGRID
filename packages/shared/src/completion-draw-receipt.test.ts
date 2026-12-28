import { expect, it } from "vitest";
import {
  COMPLETION_DRAW_PREFIXES, projectChronicleSequences, readCompletionDrawReceipt,
  type CompletionDrawProfile, type PublicGameEvent, type PublicChroniclePart,
} from "./index";

function event(version: number, profile: CompletionDrawProfile, phase: "opened" | "result", origin: number, step: number, status = "pending"): PublicGameEvent {
  const prefix = COMPLETION_DRAW_PREFIXES[profile];
  return { eventId: version + 1, type: "resolve_choice", stateVersionBefore: version - 1, stateVersionAfter: version,
    publicPayload: {
      [prefix + "TargetDefinitionId"]: 220,
      [prefix + (phase === "opened" ? "DrawOpenedSourceDefinitionId" : "DrawSourceDefinitionId")]: 1228,
      [prefix + (phase === "opened" ? "DrawOfferedAmount" : "DrawnCount")]: phase === "opened" ? 2 : 0,
      ...(phase === "result" && { [prefix + "DrawStatus"]: status }),
      chronicleParts: [{ originStateVersion: origin, startId: 0, step, owner: "runner", sourceDefinitionId: 1228,
        status: phase === "opened" || status === "pending" ? "open" : status === "declined" ? "declined" : "completed",
        receipt: { kind: "completionDraw", profile, phase } }],
    } };
}

it.each(["maintenance", "installation", "damage"] as const)("separates result A from the next same-source %s offer in one event (synthetic)", profile => {
  const first = event(10, profile, "opened", 10, 0), pending = event(11, profile, "result", 10, 1);
  const closed = event(12, profile, "result", 10, 2, "completed");
  const next = event(12, profile, "opened", 12, 0);
  Object.assign(closed.publicPayload, next.publicPayload, {
    ...closed.publicPayload,
    [COMPLETION_DRAW_PREFIXES[profile] + "DrawOpenedSourceDefinitionId"]: 1228,
    [COMPLETION_DRAW_PREFIXES[profile] + "DrawOfferedAmount"]: 2,
    chronicleParts: [...closed.publicPayload.chronicleParts!, ...next.publicPayload.chronicleParts!],
  });
  const declined = event(13, profile, "result", 12, 1, "declined");
  const before = structuredClone([first, pending, closed, declined]);
  const result = projectChronicleSequences(before);
  expect(result.diagnostics).toEqual([]);
  expect(result.sequences.map(s => s.steps.map(step => step.slot))).toEqual([
    Array(3).fill("completionDraw:" + profile + ":result").map((slot, i) => i ? slot : "completionDraw:" + profile + ":opened"),
    ["completionDraw:" + profile + ":opened", "completionDraw:" + profile + ":result"],
  ]);
  expect(result.sequences.map(s => s.steps.at(-1)?.part.status)).toEqual(["completed", "declined"]);
  expect([first, pending, closed, declined]).toEqual(before);
});

it.each(["maintenance", "installation", "damage"] as const)("reads actual zero and rejects corrupt %s facts (synthetic)", profile => {
  const first = event(10, profile, "opened", 10, 0), end = event(11, profile, "result", 10, 1, "completed");
  expect(readCompletionDrawReceipt(end.publicPayload, profile, "result")?.amount).toBe(0);
  for (const change of ["amount", "source", "target", "status", "step", "origin"] as const) {
    const bad = structuredClone(end), prefix = COMPLETION_DRAW_PREFIXES[profile];
    if (change === "amount") bad.publicPayload[prefix + "DrawnCount"] = -1;
    if (change === "source") bad.publicPayload[prefix + "DrawSourceDefinitionId"] = "PRIVATE";
    if (change === "target") bad.publicPayload[prefix + "TargetDefinitionId"] = "PRIVATE";
    if (change === "status") bad.publicPayload[prefix + "DrawStatus"] = "invented";
    if (change === "step") bad.publicPayload.chronicleParts![0]!.step = 0;
    if (change === "origin") bad.publicPayload.chronicleParts![0]!.originStateVersion = 11;
    const projected = projectChronicleSequences([first, bad]);
    expect(projected.diagnostics.length).toBeGreaterThan(0);
    expect(projected.sequences.some(s => s.condition === "continuous" && s.steps.at(-1)?.part.status === "completed")).toBe(false);
  }
  expect(projectChronicleSequences([end]).sequences[0]?.condition).toBe("incomplete");
  expect(projectChronicleSequences([first, event(12, profile, "result", 10, 2, "completed")]).sequences[0]?.condition).toBe("fragment");
});

it("separates profile slots and rejects competing claims on the same canonical fact (synthetic)", () => {
  const input = event(10, "maintenance", "opened", 10, 0);
  Object.assign(input.publicPayload, event(10, "installation", "opened", 10, 0).publicPayload);
  const maintenance: PublicChroniclePart = { originStateVersion: 10, startId: 0, step: 0, owner: "runner", sourceDefinitionId: 1228, status: "open",
    receipt: { kind: "completionDraw", profile: "maintenance", phase: "opened" } };
  input.publicPayload.chronicleParts = [maintenance, { ...maintenance, startId: 1, receipt: { kind: "completionDraw", profile: "installation", phase: "opened" } }];
  Object.assign(input.publicPayload, { normalMaintenanceDrawOpenedSourceDefinitionId: 1228, normalMaintenanceDrawOfferedAmount: 2, normalMaintenanceTargetDefinitionId: 220 });
  expect(projectChronicleSequences([input]).diagnostics).toEqual([]);
  input.publicPayload.chronicleParts.push({ ...maintenance, startId: 2 });
  expect(projectChronicleSequences([input]).diagnostics.map(d => d.code)).toContain("duplicate_receipt");
});

it("diagnoses malformed public profile objects without invoking coercion (synthetic)", () => {
  const input = event(10, "maintenance", "opened", 10, 0);
  Object.assign(input.publicPayload.chronicleParts![0]!.receipt, { profile: { toString: 0 } });
  const result = projectChronicleSequences([input]);
  expect(result.sequences).toEqual([]);
  expect(result.diagnostics.map(d => d.code)).toEqual(["invalid_part"]);
});
