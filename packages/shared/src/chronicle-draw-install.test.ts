import { expect, it } from "vitest";
import { projectChronicleSequences, type PublicGameEvent, type PublicChroniclePart } from "./index";

type Phase = "drawing" | "offered" | "installing" | "installed" | "declined";
function event(version: number, step: number | undefined, phase: Phase = "drawing"): PublicGameEvent {
  return {
    eventId: version + 1, stateVersionBefore: version - 1, stateVersionAfter: version,
    type: "resolve_choice",
    publicPayload: step === undefined ? {} : {
      drawInstallStatus: phase, drawInstallSourceDefinitionId: 719, drawInstallDrawnCount: step ? 3 : 1,
      ...(phase === "installed" && { drawInstallTargetDefinitionId: 191, drawInstallCredits: 3 }),
      chronicleParts: [{
        originStateVersion: 10, startId: 1, step, owner: "runner", sourceDefinitionId: 719,
        status: phase === "installed" ? "completed" : phase === "declined" ? "declined" : "open",
        receipt: { kind: "drawInstall" },
      }],
    },
  };
}

it("binds cumulative draw/install facts across support actions without a report (synthetic)", () => {
  const events = [event(10, 0), event(11, undefined), event(12, 1, "offered"), event(13, 2, "installing"), event(14, 3, "installed")];
  const before = structuredClone(events), result = projectChronicleSequences(events);
  expect(result.diagnostics).toEqual([]);
  expect(result.sequences).toHaveLength(1);
  expect(result.sequences[0]).toMatchObject({ condition: "continuous", anchor: { eventId: 11 } });
  expect(result.sequences[0]!.steps.map(s => s.part.step)).toEqual([0, 1, 2, 3]);
  expect(events).toEqual(before);
});

it("reserves separate slots for the parent and a replacement opened in the same event (synthetic)", () => {
  const first = event(10, 0), next = event(11, 1, "offered"), end = event(12, 2, "declined");
  const child: PublicChroniclePart = {
    originStateVersion: 10, startId: 0, step: 0, owner: "runner", sourceDefinitionId: 369,
    status: "open", receipt: { kind: "drawReplacementOpened" },
  };
  Object.assign(first.publicPayload, { crashEverettChoiceOpened: true, drawReplacementSourceDefinitionId: 369 });
  first.publicPayload.chronicleParts!.push(child);
  Object.assign(next.publicPayload, { crashEverettDisposition: "top", drawReplacementSourceDefinitionId: 369 });
  next.publicPayload.chronicleParts!.push({ ...child, step: 1, status: "completed", receipt: { kind: "drawReplacementResolved" } });
  const result = projectChronicleSequences([first, next, end]);
  expect(result.diagnostics).toEqual([]);
  expect(result.sequences.map(s => s.steps.map(step => step.part.receipt.kind))).toEqual([
    ["drawInstall", "drawInstall", "drawInstall"], ["drawReplacementOpened", "drawReplacementResolved"],
  ]);
});

it.each(["gap", "cut", "origin", "step", "source"] as const)("does not settle a %s parent association (synthetic)", kind => {
  const input = [event(10, 0), event(11, 1, "offered"), event(12, 2, "installed")];
  if (kind === "gap") input.splice(1, 1);
  if (kind === "cut") input.shift();
  if (kind === "origin") input[2]!.publicPayload.chronicleParts![0]!.originStateVersion = 11;
  if (kind === "step") input[1]!.publicPayload.chronicleParts![0]!.step = 0;
  if (kind === "source") input[2]!.publicPayload.chronicleParts![0]!.sourceDefinitionId = 720;
  const result = projectChronicleSequences(input);
  expect(result.diagnostics.length).toBeGreaterThan(0);
  expect(result.sequences.some(s => s.condition === "continuous" && s.steps.at(-1)?.part.status === "completed")).toBe(false);
});

it.each([
  { drawInstallDrawnCount: -1 }, { drawInstallCredits: undefined }, { drawInstallTargetDefinitionId: undefined },
  { drawInstallThenRun: true }, { drawInstallFromSearch: true },
])("rejects malformed or different-profile canonical facts %j (synthetic)", change => {
  const input = event(10, 0, "installed");
  Object.assign(input.publicPayload, change);
  expect(projectChronicleSequences([input]).diagnostics.map(d => d.code)).toEqual(["invalid_receipt"]);
});

it("quarantines duplicate claims on the single parent result (synthetic)", () => {
  const input = event(10, 0);
  input.publicPayload.chronicleParts!.push({ ...input.publicPayload.chronicleParts![0]!, startId: 2 });
  const result = projectChronicleSequences([input]);
  expect(result.sequences).toEqual([]);
  expect(result.diagnostics.map(d => d.code)).toEqual(["duplicate_receipt"]);
});
