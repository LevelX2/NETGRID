import { describe, expect, it } from "vitest";
import {
  projectChronicleSequences,
  publicEventIdentity,
  readPublicChroniclePart,
  readRevealedSearchInstallReceipt,
  type PublicChroniclePart,
  type PublicGameEvent,
} from "./index";

const part = (
  originStateVersion: number,
  step: number,
  status: PublicChroniclePart["status"] = "open",
  startId = 0,
  effectId = 0,
): PublicChroniclePart => ({
  originStateVersion,
  startId,
  step,
  status,
  owner: "corp",
  sourceDefinitionId: 1233,
  receipt: { kind: "effect", effectId },
});

function event(
  version: number,
  ...parts: PublicChroniclePart[]
): PublicGameEvent {
  return {
    eventId: version + 1,
    stateVersionBefore: version - 1,
    stateVersionAfter: version,
    type: "resolve_choice",
    publicPayload: {
      ...(parts.length ? { chronicleParts: parts } : {}),
      resolvedEffects: [0, 2].map((effectId) => ({
        effectId,
        sourceDefinitionId: 1233,
        kind: "gain_credits",
        visibility: "public",
        amount: 2,
      })),
    },
  };
}

/** Synthetic public facts; native paid/choice/privacy proof lives at the Engine entry. */
function hqEvent(version: number, origin: number, phase: "choose" | "shown" | "done" | "empty", count = 2): PublicGameEvent {
  const step = phase === "shown" ? 1 : phase === "done" ? 2 : 0;
  const terminal = phase === "done" || phase === "empty";
  const opening = phase === "choose" || phase === "empty";
  const claim: PublicChroniclePart = { originStateVersion: origin, startId: 6, step,
    status: terminal ? "completed" : "open", owner: "runner", sourceDefinitionId: 1266,
    receipt: { kind: "discardPriceHq", phase } };
  const base = event(version, claim);
  return { ...base, turnSerial: 5, type: opening ? "trigger_ability" : "resolve_choice",
    publicPayload: { ...base.publicPayload, actor: phase === "shown" ? "corp" : "runner",
      hiddenZoneBarrier: true, discardPriceHqSource: 1266, discardPriceHqPaidDefinitionId: 1270,
      discardPriceHqValue: 5, discardPriceHqCount: count, discardPriceHqStage: phase } };
}

/** Synthetic public search receipts; actual native payment and disclosure are tested at their owners. */
function searchEvent(version: number, origin: number, step: number, phase: string, found: number[] = [1241, 1241]): PublicGameEvent {
  const opening = phase === "opened";
  const terminal = ["empty", "unavailable", "installed", "declined", "searched"].includes(phase);
  const claim = { originStateVersion: origin, startId: 7, step, owner: "runner", sourceDefinitionId: 1221,
    status: phase === "declined" ? "declined" : terminal ? "completed" : "open",
    receipt: { kind: "revealedSearchInstall", phase, ...(!opening && { foundDefinitionIds: found }) } } as PublicChroniclePart;
  const start = opening || step === 1;
  return { ...event(version, claim), turnSerial: 5, type: opening ? "play_event" : "resolve_choice",
    publicPayload: { actor: "runner", chronicleParts: [claim], revealedSearchInstall: true,
      hiddenZoneBarrier: true,
      ...(start && { hiddenZoneAction: "p3_37_search_stack_to_grip", sourceDefinitionId: 1221, searchedZone: "runner_stack",
        shufflePerformed: !opening }),
      ...(opening && { cardDefinitionId: 1221, normalCreditsSpent: 1 }),
      ...(step === 1 && { searchDestination: "runner_grip", selectedCount: found.length, movedCardCount: found.length,
        ...(found.length && { publicRevealKind: "reveal", publicRevealDefinitionId: found[0], revealedCount: found.length,
          ...(found.length > 1 && { publicRevealDefinitionIds: found.join(",") }) }) }),
      ...(!opening && phase !== "empty" && phase !== "searched" && { drawInstallFromSearch: true, drawInstallSourceDefinitionId: 1221,
        drawInstallDrawnCount: 0, drawInstallStatus: phase === "found" ? "drawing" : phase }),
      ...(phase === "installed" && { drawInstallTargetDefinitionId: found[0], drawInstallCredits: 0 }) } };
}

describe("chronicle projection of accepted public event windows (synthetic)", () => {
  it("uses explicit binding for interleaved sequences of one source, without joining their facts", () => {
    const input = [
      event(10, part(10, 0)),
      event(11, part(11, 0)),
      event(12),
      event(13, part(11, 1)),
      event(14, part(11, 2, "completed")),
      event(15, part(10, 1)),
      event(16, part(10, 2)),
      event(17, part(10, 3, "completed")),
      event(18, part(18, 0, "declined")),
    ];
    const searches = [searchEvent(30, 30, 0, "opened"), searchEvent(31, 30, 1, "offered"),
      searchEvent(32, 30, 2, "installed"), searchEvent(33, 33, 0, "opened"), searchEvent(34, 33, 1, "empty", [])];
    const searchPlan = projectChronicleSequences(searches);
    expect(searchPlan.diagnostics).toEqual([]);
    expect(searchPlan.sequences.map(g => g.steps.map(s => s.part.step))).toEqual([[0,1,2],[0,1]]);
    expect(searchPlan.sequences[0]?.steps[1]?.part.receipt).toMatchObject({ foundDefinitionIds: [1241,1241] });
    const before = structuredClone(input);
    const plan = projectChronicleSequences(input);
    expect(plan.diagnostics).toEqual([]);
    expect(
      plan.sequences.map((g) => g.steps.map((s) => s.event.eventId)),
    ).toEqual([[11, 16, 17, 18], [12, 14, 15], [19]]);
    expect(plan.sequences[2]!.steps[0]!.part.status).toBe("declined");
    expect(plan.byEventId.has(13)).toBe(false);
    expect(input).toEqual(before);
    const hq = projectChronicleSequences([
      hqEvent(20, 20, "choose"), hqEvent(21, 21, "choose", 1),
      hqEvent(22, 21, "shown", 1), hqEvent(23, 21, "done", 1),
      hqEvent(24, 20, "shown"), hqEvent(25, 20, "done"), hqEvent(26, 26, "empty", 0),
    ]);
    expect(hq.diagnostics).toEqual([]);
    expect(hq.sequences.map(g => g.steps.map(s => s.event.eventId))).toEqual([[21,25,26],[22,23,24],[27]]);

  });

  it("keeps search-only completion and the existing installation variant on the same slot (synthetic)", () => {
    const begin = (version: number) => {
      const e = searchEvent(version, version, 0, "opened");
      e.publicPayload.chronicleParts![0]!.receipt = { kind: "revealedSearchInstall", phase: "opened", searchOnly: true };
      return e;
    };
    const one = begin(40), finish = searchEvent(41,40,1,"searched",[1241,1241]);
    const two = begin(42), empty = searchEvent(43,42,1,"searched",[]);
    const complete = projectChronicleSequences([one,finish,two,empty]);
    expect(complete.diagnostics).toEqual([]);
    expect(complete.sequences.map(s=>s.steps.map(step=>step.part.step))).toEqual([[0,1],[0,1]]);
    expect(complete.sequences.map(s=>s.steps.at(-1)!.part.status)).toEqual(["completed","completed"]);
    const clipped = projectChronicleSequences([finish]);
    expect(clipped.sequences.every(s=>s.condition!=="continuous")).toBe(true);
    const install = searchEvent(41,40,1,"offered");
    expect(projectChronicleSequences([one,install]).diagnostics.length).toBeGreaterThan(0);
    expect(projectChronicleSequences([searchEvent(40,40,0,"opened"),finish]).diagnostics.length).toBeGreaterThan(0);
    // Controlled synthetic missing event, not an actual game history/undo.
    const later = searchEvent(42,40,1,"searched",[1241]);
    expect(projectChronicleSequences([one,later]).sequences.every(s=>s.condition!=="continuous")).toBe(true);
  });

  it("binds a public Heap search to its own zone and no-shuffle result (synthetic)", () => {
    const opening = searchEvent(40,40,0,"opened");
    const start = opening.publicPayload.chronicleParts![0]!;
    start.receipt = {kind:"revealedSearchInstall",phase:"opened",searchOnly:true,searchSourceZone:"heap",shuffled:false};
    Object.assign(opening.publicPayload,{hiddenZoneAction:"p3_37_search_trash_to_grip",searchedZone:"runner_heap",normalCreditsSpent:0});
    const result = searchEvent(41,40,1,"searched",[1241]);
    const end = result.publicPayload.chronicleParts![0]!;
    end.receipt = {kind:"revealedSearchInstall",phase:"searched",searchSourceZone:"heap",shuffled:false,foundDefinitionIds:[1241]};
    Object.assign(result.publicPayload,{hiddenZoneAction:"p3_37_search_trash_to_grip",searchedZone:"runner_heap",shufflePerformed:false});
    expect(readRevealedSearchInstallReceipt(opening,start)).toMatchObject({paidCredits:0,searchSourceZone:"heap",shuffled:false});
    expect(readRevealedSearchInstallReceipt(result,end)).toMatchObject({foundDefinitionIds:[1241],searchSourceZone:"heap",shuffled:false});
    const plan=projectChronicleSequences([opening,result]);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences[0]?.condition).toBe("continuous");
    // A standalone synthetically valid Stack result cannot complete the Heap opening.
    const stack=searchEvent(41,40,1,"searched",[1241]);
    expect(readRevealedSearchInstallReceipt(stack,stack.publicPayload.chronicleParts![0]!)).toBeDefined();
    expect(projectChronicleSequences([opening,stack]).sequences.every(s=>s.condition!=="continuous")).toBe(true);
    for(const bad of [
      {...end.receipt,shuffled:true},
      {...end.receipt,foundDefinitionIds:[]},
      {...end.receipt,foundDefinitionIds:[1241,1241]},
      {...end.receipt,searchVisibility:"private"},
      {...end.receipt,phase:"installed"},
    ]) expect(readPublicChroniclePart({...end,receipt:bad})).toBeUndefined();
  });

  it("supports a controlled private count-only multi-result parameter without card identities (synthetic)", () => {
    const opening = searchEvent(44,44,0,"opened");
    opening.publicPayload.chronicleParts![0]!.receipt = {
      kind:"revealedSearchInstall",phase:"opened",searchOnly:true,searchVisibility:"private",
    };
    const terminal = searchEvent(45,44,1,"searched",[]);
    const close = terminal.publicPayload.chronicleParts![0]!;
    close.receipt = {kind:"revealedSearchInstall",phase:"searched",searchVisibility:"private",foundCount:2};
    terminal.publicPayload.selectedCount = 2;
    terminal.publicPayload.movedCardCount = 2;
    const plan=projectChronicleSequences([opening,terminal]);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences[0]?.condition).toBe("continuous");
    expect(readRevealedSearchInstallReceipt(terminal,close)).toMatchObject({
      phase:"searched",searchVisibility:"private",foundCount:2,foundDefinitionIds:[],
    });
    expect(close.receipt).not.toHaveProperty("foundDefinitionIds");
  });

  it("keeps effect ids across visibility gaps, two starts and a replacement on a later revision", () => {
    const start = { ...event(10, part(10, 0), part(10, 0, "open", 1, 2)), turnSerial: 5 };
    const end = {
      ...event(11, part(10, 1, "aborted", 1, 2), part(10, 1, "declined")),
      historyRevision: 3, turnSerial: 5,
    };
    const plan = projectChronicleSequences([start, end]);
    expect(plan.diagnostics).toEqual([]);
    const searchOpen = searchEvent(40,40,0,"opened");
    const searchOffer = { ...searchEvent(41,40,1,"offered"), historyRevision: 2 };
    const searchEnd = { ...searchEvent(42,40,2,"installed"), historyRevision: 3 };
    expect(projectChronicleSequences([searchOpen, searchOffer, searchEnd]).sequences[0]?.condition).toBe("continuous");
    expect(projectChronicleSequences([searchOffer, searchEnd]).sequences[0]?.condition).toBe("incomplete");
    expect(projectChronicleSequences([searchOpen, searchEnd]).sequences[0]?.condition).toBe("fragment");
    const first = { eventId: start.eventId, historyRevision: 0 };
    const last = { eventId: end.eventId, historyRevision: 3 };
    expect(plan.history.eventAt(first)).toBe(start);
    expect(plan.history.eventAtVersion(11)).toBe(end);
    expect(plan.history.compare(first, last)).toBe(-1);
    expect(plan.history.continuous(first, last, 5)).toBe(true);
    expect(plan.history.continuous(last, first, 5)).toBe(false);
    const opening = hqEvent(30, 30, "choose");
    const shown = { ...hqEvent(31, 30, "shown"), historyRevision: 1 };
    const done = { ...hqEvent(32, 30, "done"), historyRevision: 2 };
    const hq = projectChronicleSequences([opening, shown, done]);
    expect(hq.diagnostics).toEqual([]);
    expect(hq.sequences[0]?.condition).toBe("continuous");
    expect(hq.history.continuous(publicEventIdentity(opening), publicEventIdentity(done), 5)).toBe(true);
    expect(projectChronicleSequences([shown, done]).sequences[0]?.condition).toBe("incomplete");
    expect(projectChronicleSequences([opening, done]).sequences[0]?.condition).toBe("fragment");

    expect(plan.history.eventAt({ ...last, historyRevision: 0 })).toBeUndefined();
    expect(plan.history.continuous(first, { ...last, historyRevision: 0 }, 5)).toBe(false);
    const gapped = { ...end, eventId: end.eventId + 1, stateVersionBefore: 11, stateVersionAfter: 12 };
    expect(projectChronicleSequences([start, gapped]).history.continuous(first, { ...last, eventId: gapped.eventId }, 5)).toBe(false);
    const nextTurn = projectChronicleSequences([start, { ...end, turnSerial: 6 }]);
    expect(nextTurn.history.continuous(first, last)).toBe(true);
    expect(nextTurn.history.continuous(first, last, 5)).toBe(false);
    const broken = { ...event(11), turnSerial: 5, publicPayload: { chronicleParts: [] } };
    const later = { ...event(12, part(10, 1, "completed")), turnSerial: 5, historyRevision: 3 };
    expect(projectChronicleSequences([start, broken, later]).history.continuous(first, { eventId: later.eventId, historyRevision: 3 }, 5)).toBe(false);
    expect(plan.byEventId.get(12)?.map((s) => s.part.startId)).toEqual([1, 0]);
    expect(plan.sequences.map((s) => s.steps.at(-1)?.part.status)).toEqual([
      "declined",
      "aborted",
    ]);
    expect(plan.sequences[1]!.anchor).toEqual({
      eventId: 11,
      historyRevision: 0,
    });
    expect(plan.sequences[1]!.steps).toMatchObject([
      {
        event: { eventId: 11, historyRevision: 0 },
        part: { receipt: { effectId: 2 } },
      },
      {
        event: { eventId: 12, historyRevision: 3 },
        part: { receipt: { effectId: 2 } },
      },
    ]);
  });

  it("rejects competing claims on the same receipt and preserves an independent receipt", () => {
    const searchOpen = searchEvent(50,50,0,"opened");
    const searchOffer = searchEvent(51,50,1,"offered");
    const searchEnd = searchEvent(52,50,2,"installed");
    const unrelated = part(52,0,"completed",2,0);
    const searchConflict = { ...searchEnd, publicPayload: { ...searchEnd.publicPayload,
      resolvedEffects: event(52).publicPayload.resolvedEffects!,
      chronicleParts: [...searchEnd.publicPayload.chronicleParts!, ...searchEnd.publicPayload.chronicleParts!, unrelated] } };
    expect(projectChronicleSequences([searchOpen,searchOffer,searchConflict]).diagnostics.map(d=>d.code)).toContain("duplicate_receipt");
    expect(projectChronicleSequences([searchOpen,searchOffer,searchConflict]).byEventId.get(searchConflict.eventId)?.map(s=>s.part.receipt.kind)).toEqual(["effect"]);
    for (const patch of [{ movedCardCount: 1 }, { shufflePerformed: false }, { publicRevealDefinitionIds: "1241,1242" }]) {
      const bad = { ...searchOffer, publicPayload: { ...searchOffer.publicPayload, ...patch } };
      expect(projectChronicleSequences([searchOpen,bad]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
    }
    for (const patch of [{ actor: "corp" }, { actionType: "gain_credit" }, { installCostPaid: 1 }]) {
      const bad = { ...searchEnd, publicPayload: { ...searchEnd.publicPayload, ...patch } } as PublicGameEvent;
      expect(projectChronicleSequences([searchOpen,searchOffer,bad]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
    }
    const supportedInstall = { ...searchEnd, type: "install_card", publicPayload: { ...searchEnd.publicPayload, installCostPaid: 0 } };
    expect(projectChronicleSequences([searchOpen,searchOffer,supportedInstall]).diagnostics).toEqual([]);
    const changedSearch = searchEvent(52,50,2,"installed",[1241,1242]);
    expect(projectChronicleSequences([searchOpen,searchOffer,changedSearch]).diagnostics.map(d=>d.code)).toContain("binding_mismatch");
    const hq = hqEvent(40,40,"choose");
    const independent = part(40,0,"completed",1,0);
    const conflict = { ...hq, publicPayload: { ...hq.publicPayload,
      chronicleParts: [...hq.publicPayload.chronicleParts!, ...hq.publicPayload.chronicleParts!, independent] } };
    const hqPlan = projectChronicleSequences([conflict]);
    expect(hqPlan.diagnostics.some(d => d.code === "duplicate_receipt")).toBe(true);
    expect(hqPlan.byEventId.get(hq.eventId)?.map(s => s.part.receipt.kind)).toEqual(["effect"]);
    const changed = projectChronicleSequences([hq, hqEvent(41,40,"shown",1)]);
    expect(changed.diagnostics.some(d => d.code === "binding_mismatch")).toBe(true);
    for (const patch of [{ discardPriceHqSource: 1267 }, { discardPriceHqCount: 6 },
      { discardPriceHqStage: "empty" }, { actor: "runner" }, { discardPriceHqPaidDefinitionId: 0 }]) {
      const answer = hqEvent(41,40,"shown");
      const malformed = { ...answer, publicPayload: { ...answer.publicPayload, ...patch } } as PublicGameEvent;
      expect(projectChronicleSequences([hq, malformed]).diagnostics.some(d => d.code === "invalid_receipt")).toBe(true);
    }
    const wrongOrigin = hqEvent(41, 41, "shown");
    expect(projectChronicleSequences([hq, wrongOrigin]).diagnostics.some(d => d.code === "binding_mismatch")).toBe(true);

    const input = event(
      10,
      part(10, 0, "open", 0, 2),
      part(10, 0, "open", 1, 2),
      part(10, 0, "completed", 2, 0),
    );
    const plan = projectChronicleSequences([input]);
    expect(plan.diagnostics).toEqual([
      { eventId: 11, historyRevision: 0, code: "duplicate_receipt" },
    ]);
    expect(plan.sequences).toHaveLength(1);
    expect(plan.byEventId.get(11)?.map((s) => s.part.startId)).toEqual([2]);
    expect(plan.rejectedGroups.flatMap(group => group.steps).map(step => step.part.startId)).toEqual([0, 1]);
    expect(plan.rejectedGroups.every(group => group.diagnostics[0]?.code === "duplicate_receipt")).toBe(true);
    expect(input.publicPayload.resolvedEffects?.map((e) => e.effectId)).toEqual(
      [0, 2],
    );
  });

  it("quarantines both claims even when the competing step is malformed", () => {
    for (const reverse of [false, true]) {
      const bad = Object.assign(part(10, 0, "open", 1), { extra: "SECRET" });
      const input = event(10, part(10, 0), bad, part(10, 0, "completed", 2, 2));
      if (reverse) input.publicPayload.chronicleParts!.reverse();
      const plan = projectChronicleSequences([input]);
      expect(plan.diagnostics.map((d) => d.code)).toContain("invalid_part");
      expect(plan.byEventId.get(11)?.map((s) => s.part.startId)).toEqual([2]);
      expect(plan.rejectedGroups.flatMap(group => group.steps).map(step => step.part.startId)).toEqual([0]);
      expect(JSON.stringify(plan.rejectedGroups)).not.toContain("SECRET");
    }
  });

  it("preserves unrelated steps, reports a missing start once, and never assigns a borrowed anchor", () => {
    const input = [event(11, part(10, 1)), event(12, part(10, 2, "completed"))];
    const plan = projectChronicleSequences(input);
    expect(plan.sequences[0]?.condition).toBe("incomplete");
    expect(plan.sequences[0]?.anchor).toBeUndefined();
    expect(plan.diagnostics.map((d) => d.code)).toEqual(["missing_start"]);
    const open = projectChronicleSequences([event(10, part(10, 0)), input[0]!]);
    expect(open.sequences[0]!.condition).toBe("continuous");
    expect(open.sequences[0]!.steps.at(-1)!.part.status).toBe("open");
    expect(open.diagnostics).toEqual([]);
  });

  it("keeps separate fragments for a step, event or version gap even without an opening", () => {
    for (const events of [
      [event(10, part(10, 0)), event(11, part(10, 2))],
      [event(10, part(10, 0)), event(12, part(10, 1))],
      [event(10, part(10, 0)), { ...event(11, part(10, 1)), eventId: 13 }],
      [event(10, part(10, 0)), { ...event(12, part(10, 1)), eventId: 12 }],
      [event(11, part(10, 1)), event(12, part(10, 3))],
      [event(9), event(11, part(10, 1))],
      [
        event(10, part(10, 0)),
        { ...event(10), eventId: 12, stateVersionBefore: 10 },
        { ...event(11, part(10, 1)), eventId: 13 },
      ],
    ]) {
      const plan = projectChronicleSequences(events);
      expect(plan.diagnostics.map((d) => d.code)).toEqual(["step_gap"]);
      expect(plan.sequences[0]?.condition).toBe("fragment");
      expect(plan.sequences[0]?.anchor).toBeUndefined();
      expect(plan.sequences[0]?.steps).toHaveLength(
        events.filter((e) => e.publicPayload.chronicleParts).length,
      );
    }
  });

  it("rejects an incorrect origin, owner, source, step or continuation after closure", () => {
    const first = event(10, part(10, 0));
    for (const events of [
      [event(10, part(9, 0))],
      [event(10, part(10, 1))],
      [event(10, part(12, 1))],
      [event(10), event(11, part(10, 1))],
      [first, event(11, { ...part(10, 1), owner: "runner" as const })],
      [first, event(11, { ...part(10, 1), sourceDefinitionId: 555 })],
      [first, event(11, part(10, 0))],
      [first, event(11, part(10, 1)), event(12, part(10, 1))],
      [first, event(11, part(10, 2)), event(12, part(10, 1))],
      [first, event(11, part(10, 1, "completed")), event(12, part(10, 2))],
      [event(10, part(10, 0), part(10, 1, "open", 0, 2))],
    ]) {
      const plan = projectChronicleSequences(events);
      expect(plan.diagnostics).toHaveLength(1);
      expect(plan.diagnostics[0]!.code).toMatch(
        /^(invalid_receipt|binding_mismatch|unexpected_part)$/,
      );
      expect(plan.sequences).toEqual([]);
      expect(plan.byEventId.size).toBe(0);
    }
  });

  it("exposes rejected effect-family claims without releasing their group or hiding independent claims", () => {
    const input = [
      event(10, part(10, 0)),
      event(11, part(10, 1, "completed")),
      event(12, part(10, 2, "declined"), part(12, 0, "completed", 1, 2)),
    ];
    const before = structuredClone(input);
    const plan = projectChronicleSequences(input);
    expect(plan.diagnostics).toEqual([{ eventId: 13, historyRevision: 0, code: "unexpected_part" }]);
    expect(plan.sequences).toHaveLength(1);
    expect(plan.byEventId.get(13)?.map(step => step.part.startId)).toEqual([1]);
    expect(plan).toHaveProperty("rejectedGroups", [expect.objectContaining({
      steps: [0, 1, 2].map((step, index) => expect.objectContaining({
        event: { eventId: 11 + index, historyRevision: 0 },
        part: expect.objectContaining({ step, receipt: { kind: "effect", effectId: 0 } }),
      })),
      diagnostics: [{ eventId: 13, historyRevision: 0, code: "unexpected_part" }],
    })]);
    expect(input).toEqual(before);
  });

  it("requires a real single action transition for a sequence step", () => {
    const first = event(10, part(10, 0));
    const jump = {
      ...event(12, part(10, 1, "completed")),
      eventId: 12,
      stateVersionBefore: 10,
    };
    const expired = {
      ...event(10, part(10, 0)),
      stateVersionBefore: 10,
      type: "time_expired",
    };
    const created = { ...event(10, part(10, 0)), type: "game_created" };
    for (const events of [[first, jump], [expired], [created]]) {
      const plan = projectChronicleSequences(events);
      expect(plan.diagnostics.map((d) => d.code)).toEqual(["binding_mismatch"]);
      expect(plan.sequences).toEqual([]);
    }
    const before = { ...event(0), stateVersionBefore: 0, type: "game_created" };
    const after = {
      ...event(1),
      eventId: 3,
      stateVersionBefore: 1,
      type: "time_expired",
    };
    expect(
      projectChronicleSequences([before, event(1, part(1, 0)), after])
        .diagnostics,
    ).toEqual([]);
  });

  it("requires a named effect at the claimed position", () => {
    for (const kind of [undefined, "", "  "]) {
      const input = event(10, part(10, 0, "completed"));
      Object.assign(input.publicPayload.resolvedEffects![0]!, { kind });
      const plan = projectChronicleSequences([input]);
      expect(plan.diagnostics.map((d) => d.code)).toEqual(["invalid_receipt"]);
      expect(plan.sequences).toEqual([]);
    }
  });

  it("rejects invalid receipt addresses and private or absent effects without echoing payloads", () => {
    const good = part(10, 0);
    for (const input of [
      null,
      {},
      { ...good, startId: -1 },
      { ...good, originStateVersion: 0 },
      { ...good, status: "success" },
      { ...good, owner: "other" },
      { ...good, sourceDefinitionId: 0 },
      { ...good, step: 1.5 },
      { ...good, sourceCardInstanceId: "SECRET" },
      { ...good, receipt: { kind: "path", field: "SECRET" } },
      { ...good, receipt: { kind: "effect", effectId: 2, extra: true } },
    ])
      expect(readPublicChroniclePart(input)).toBeUndefined();
    const hidden = event(10, part(10, 0));
    hidden.publicPayload.resolvedEffects![0]!.visibility = "private_to_side";
    const malformed = event(10, { ...good });
    Object.assign(malformed.publicPayload.chronicleParts![0]!, {
      private: "SECRET",
    });
    const missing = event(10, part(10, 0, "open", 0, 1));
    const ambiguous = event(10, part(10, 0));
    ambiguous.publicPayload.resolvedEffects![1]!.effectId = 0;
    for (const [input, code] of [
      [hidden, "invalid_receipt"],
      [malformed, "invalid_part"],
      [missing, "invalid_receipt"],
      [ambiguous, "invalid_receipt"],
    ] as const) {
      const plan = projectChronicleSequences([input]);
      expect(plan.sequences).toEqual([]);
      expect(plan.diagnostics).toEqual([
        { eventId: 11, historyRevision: 0, code },
      ]);
      expect(JSON.stringify(plan)).not.toContain("SECRET");
    }
  });
});

describe("receipt consistency at one public transition (synthetic)", () => {
  function window() {
    const a = { choiceId: "a", requestedCredits: 2, sourceDefinitionId: 1233 };
    const b = { choiceId: "b", requestedCredits: 2, sourceDefinitionId: 1233 };
    const open = (v: number): PublicChroniclePart => ({
      ...part(v, 0),
      receipt: { kind: "creditGainOpened" },
    });
    const close = (v: number): PublicChroniclePart => ({
      ...part(v, 1, "completed"),
      receipt: { kind: "creditGainResolved" },
    });
    const first = event(10, open(10));
    const both = event(11, close(10), open(11));
    const last = event(12, close(11));
    first.publicPayload.creditGainReplacement = { opened: a };
    both.publicPayload.creditGainReplacement = {
      resolved: {
        ...a,
        poolCredits: 1,
        redirectedCredits: 1,
        hostedCredits: 2,
        interceptedCredits: 0,
        targetDefinitionId: 541,
        targetCardInstanceId: "firm",
      },
      opened: b,
    };
    last.publicPayload.creditGainReplacement = {
      resolved: {
        ...b,
        poolCredits: 2,
        redirectedCredits: 0,
        hostedCredits: 0,
        interceptedCredits: 0,
      },
    };
    return [first, both, last] as const;
  }
  it("completes one gain before opening another and does not collapse either slot", () => {
    const plan = projectChronicleSequences(window());
    expect(plan.diagnostics).toEqual([]);
    expect(plan.byEventId.get(12)?.map((s) => s.part.receipt.kind)).toEqual([
      "creditGainResolved",
      "creditGainOpened",
    ]);
    expect(
      plan.sequences.map((g) => g.steps.map((s) => s.event.eventId)),
    ).toEqual([
      [11, 12],
      [12, 13],
    ]);
  });
  it("keeps a newly disclosed source on the result only, without rebinding the opening", () => {
    const input = window();
    delete input[0].publicPayload.chronicleParts![0]!.sourceDefinitionId;
    delete input[0].publicPayload.creditGainReplacement!.opened!
      .sourceDefinitionId;
    delete input[1].publicPayload.chronicleParts![0]!.sourceDefinitionId;
    const plan = projectChronicleSequences(input);
    expect(plan.diagnostics).toEqual([]);
    expect(
      plan.sequences[0]?.steps.map((s) => s.part.sourceDefinitionId),
    ).toEqual([undefined, undefined]);
    expect(
      input[1].publicPayload.creditGainReplacement!.resolved!
        .sourceDefinitionId,
    ).toBe(1233);
    const resolved = input[1].publicPayload.creditGainReplacement!.resolved!;
    resolved.sourceDefinitionId = 0;
    expect(
      projectChronicleSequences(input).diagnostics.map((d) => d.code),
    ).toEqual(["invalid_receipt"]);
  });
  it("rejects both claims on one opened receipt without affecting the preceding gain", () => {
    const input = window();
    const parts = input[1].publicPayload.chronicleParts!;
    parts.push({ ...parts[1]!, startId: 1 });
    const plan = projectChronicleSequences(input);
    expect(plan.diagnostics.map((d) => d.code)).toEqual(["duplicate_receipt"]);
    expect(plan.byEventId.get(12)?.map((s) => s.part.receipt.kind)).toEqual([
      "creditGainResolved",
    ]);
    expect(plan.sequences).toHaveLength(1);
  });
  it("does not accept an unrelated allocation, an absent result or changed amounts", () => {
    for (const override of [
      { choiceId: "b" },
      { requestedCredits: 3, poolCredits: 2 },
      { poolCredits: 0 },
      { hostedCredits: -1 },
      { targetDefinitionId: undefined },
      { targetCardInstanceId: "" },
      { sourceDefinitionId: undefined },
      undefined,
    ]) {
      const input = window();
      const p = input[1].publicPayload.creditGainReplacement!;
      if (override) Object.assign(p.resolved!, override);
      else delete p.resolved;
      const plan = projectChronicleSequences(input);
      expect(plan.diagnostics).toHaveLength(1);
      expect(
        plan.sequences.map((g) => g.steps.map((s) => s.event.eventId)),
      ).toEqual([[12, 13]]);
    }
  });
  it("does not stitch a closed sequence through a malformed step", () => {
    const malformed = event(11, part(10, 1));
    Object.assign(malformed.publicPayload.chronicleParts![0]!, {
      private: "SECRET",
    });
    const plan = projectChronicleSequences([
      event(10, part(10, 0)),
      malformed,
      event(12, part(10, 1, "completed")),
    ]);
    expect(plan.diagnostics.map((d) => d.code)).toEqual(["invalid_part"]);
    expect(plan.sequences).toEqual([]);
  });
  it("marks a hole after a cut-off start even when it precedes the first visible receipt", () => {
    const plan = projectChronicleSequences([
      event(10),
      event(13, part(8, 2, "completed")),
    ]);
    expect(plan.sequences[0]?.condition).toBe("fragment");
    expect(plan.diagnostics.map((d) => d.code)).toEqual(["step_gap"]);
  });
});

describe("withdrawal receipts with an independent identical effect (synthetic)", () => {
  function pair() {
    const opening = event(10, {
      ...part(10, 0),
      receipt: { kind: "withdrawalOpened" },
    });
    const result = event(11, {
      ...part(10, 1, "completed"),
      receipt: { kind: "withdrawalResolved" },
    });
    opening.publicPayload.hostedCreditWithdrawal = {
      opened: { sourceDefinitionId: 1233, storedCredits: 3, maximum: 2 },
    };
    result.publicPayload.hostedCreditWithdrawal = {
      resolved: {
        sourceDefinitionId: 1233,
        storedCredits: 2,
        maximum: 2,
        poolCredits: 8,
        amount: 1,
        effectId: 2,
      },
    };
    result.publicPayload.resolvedEffects = [0, 2].map((effectId) => ({
      effectId,
      visibility: "public",
      kind: "take_hosted_credits",
      counterType: "bit",
      removedCounterAmount: 1,
      reason: "start_of_turn",
      side: "corp",
      amount: 1,
      remainingCounters: 2,
      sourceDefinitionId: 1233,
    }));
    return [opening, result] as const;
  }
  it("claims the original effect ID despite equal amounts and a filtered slot", () => {
    const [opening, result] = pair();
    result.publicPayload.chronicleParts!.push(part(11, 0, "completed", 0, 0));
    expect(projectChronicleSequences([opening, result]).sequences).toHaveLength(
      2,
    );
    result.publicPayload.chronicleParts![1] = part(11, 0, "completed", 0, 2);
    const projection = projectChronicleSequences([opening, result]);
    expect(projection.sequences).toHaveLength(0);
    expect(projection.diagnostics.map((d) => d.code)).toEqual([
      "duplicate_receipt",
    ]);
  });
  it.each([{ removedCounterAmount: 2 }, { counterType: "virus" }])(
    "rejects a contradictory counter debit %j",
    (change) => {
      const [opening, result] = pair();
      Object.assign(result.publicPayload.resolvedEffects![1]!, change);
      expect(
        projectChronicleSequences([opening, result]).diagnostics[0]?.code,
      ).toBe("invalid_receipt");
    },
  );
  it("rejects a missing, mismatched or private debit and an invalid decline", () => {
    for (const bad of [
      { effectId: 1 },
      { maximum: 3 },
      { amount: 0 },
      { storedCredits: 4 },
      { poolCredits: -1 },
    ]) {
      const [a, b] = pair();
      Object.assign(b.publicPayload.hostedCreditWithdrawal!.resolved!, bad);
      expect(projectChronicleSequences([a, b]).sequences).toHaveLength(0);
    }
    const [a, b] = pair();
    b.publicPayload.resolvedEffects![1]!.visibility = "private_to_side";
    expect(projectChronicleSequences([a, b]).diagnostics[0]?.code).toBe(
      "invalid_receipt",
    );
    b.publicPayload.resolvedEffects!.splice(1);
    expect(projectChronicleSequences([a, b]).diagnostics[0]?.code).toBe(
      "invalid_receipt",
    );
    const [start, end] = pair();
    end.publicPayload.chronicleParts![0]!.status = "declined";
    expect(projectChronicleSequences([start, end]).diagnostics[0]?.code).toBe(
      "invalid_receipt",
    );
  });
});

describe("runner draw replacement receipts", () => {
  function replacement(version: number, origin: number, step: 0 | 1, disposition = "top") {
    const next = event(version);
    next.publicPayload = {
      actor: step ? "runner" : "corp", actionType: "resolve_choice",
      drawReplacementSourceDefinitionId: 369,
      ...(step ? {
        crashEverettDisposition: disposition,
        ...(disposition === "trash" && {
          drawReplacementTrashEffectId: 2,
          resolvedEffects: [
            { effectId: 0, kind: "draw_cards", side: "runner", visibility: "public", amount: 1 },
            { effectId: 2, kind: "trash_card", reason: "runner_draw_replacement", side: "runner", visibility: "public", sourceDefinitionId: 369, cardDefinitionId: 220 },
          ],
        }),
      } : { crashEverettChoiceOpened: true }),
      chronicleParts: [{
        originStateVersion: origin, startId: 0, step, status: step ? "completed" : "open",
        owner: "runner", sourceDefinitionId: 369,
        receipt: { kind: step ? "drawReplacementResolved" : "drawReplacementOpened" },
      } as unknown as PublicChroniclePart],
    };
    return next;
  }
  it.each(["top", "trash"])("binds the private choice's public %s result without its candidate count", disposition => {
    const start = replacement(10, 10, 0), end = replacement(11, 10, 1, disposition);
    const input = [start, end], before = structuredClone(input);
    const plan = projectChronicleSequences(input);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences).toMatchObject([{ condition: "continuous", steps: [
      { part: { receipt: { kind: "drawReplacementOpened" } } },
      { part: { receipt: { kind: "drawReplacementResolved" } } },
    ] }]);
    expect(input).toEqual(before);
  });
  it("preserves separate repeated replacements from one source", () => {
    const plan = projectChronicleSequences([
      replacement(10, 10, 0), replacement(11, 10, 1),
      replacement(12, 12, 0), replacement(13, 12, 1, "trash"),
    ]);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences).toHaveLength(2);
  });
  it.each(["owner", "source", "marker", "disposition", "status"] as const)("rejects an incorrect %s binding", bad => {
    const start = replacement(10, 10, 0), end = replacement(11, 10, 1);
    const part = end.publicPayload.chronicleParts![0]!;
    if (bad === "owner") part.owner = "corp";
    if (bad === "source") part.sourceDefinitionId = 525;
    if (bad === "marker") delete start.publicPayload.crashEverettChoiceOpened;
    if (bad === "disposition") end.publicPayload.crashEverettDisposition = "invalid";
    if (bad === "status") part.status = "declined";
    const plan = projectChronicleSequences([start, end]);
    expect(plan.diagnostics.length).toBeGreaterThan(0);
    expect(plan.sequences).toEqual([]);
  });
  it.each([
    ["trash", undefined], ["trash", 0], ["trash", "private-card"],
    ["top", 220],
  ] as const)("rejects a %s result with invalid public trash reference %s", (disposition, target) => {
    const start = replacement(10, 10, 0), end = replacement(11, 10, 1, disposition);
    Object.assign(end.publicPayload, { drawReplacementTrashEffectId: target });
    const plan = projectChronicleSequences([start, end]);
    expect(plan.sequences).toEqual([]);
    expect(plan.diagnostics).toMatchObject([{ code: "invalid_receipt" }]);
  });
  it.each(["missing", "private", "kind", "side", "source", "target", "reason", "duplicate"] as const)(
    "rejects a trash reference to an invalid %s result", bad => {
      const start = replacement(10, 10, 0), end = replacement(11, 10, 1, "trash");
      const effects = end.publicPayload.resolvedEffects!, effect = effects[1]!;
      if (bad === "missing") effects.pop();
      if (bad === "private") effect.visibility = "private_to_side";
      if (bad === "kind") effect.kind = "draw_cards";
      if (bad === "side") effect.side = "corp";
      if (bad === "source") effect.sourceDefinitionId = 525;
      if (bad === "target") delete effect.cardDefinitionId;
      if (bad === "reason") effect.reason = "independent_test_followup";
      if (bad === "duplicate") effects.push({ ...effect });
      const plan = projectChronicleSequences([start, end]);
      expect(plan.sequences).toEqual([]);
      expect(plan.diagnostics).toMatchObject([{ code: "invalid_receipt" }]);
    },
  );
  it("claims the trash slot exactly once and preserves a separate equal trash result", () => {
    const start = replacement(10, 10, 0), end = replacement(11, 10, 1, "trash");
    end.publicPayload.resolvedEffects!.push({ ...end.publicPayload.resolvedEffects![1]!, effectId: 3 });
    const independent: PublicChroniclePart = {
      originStateVersion: 11, startId: 0, step: 0, status: "completed", owner: "runner",
      sourceDefinitionId: 369, receipt: { kind: "effect", effectId: 3 },
    };
    end.publicPayload.chronicleParts!.push(independent);
    const plan = projectChronicleSequences([start, end]);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences).toHaveLength(2);
    independent.receipt = { kind: "effect", effectId: 2 };
    expect(projectChronicleSequences([start, end]).diagnostics).toMatchObject([{ code: "duplicate_receipt" }]);
  });
  it("keeps an unanswered opening open and a clipped result incomplete", () => {
    expect(projectChronicleSequences([replacement(10, 10, 0)]).sequences)
      .toMatchObject([{ condition: "continuous", steps: [{ part: { status: "open" } }] }]);
    expect(projectChronicleSequences([replacement(11, 10, 1)]).sequences)
      .toMatchObject([{ condition: "incomplete" }]);
  });
  it("does not settle through a missing event", () => {
    const plan = projectChronicleSequences([replacement(10, 10, 0), replacement(12, 10, 1)]);
    expect(plan.sequences).toMatchObject([{ condition: "fragment" }]);
    expect(plan.diagnostics).toMatchObject([{ code: "step_gap" }]);
  });
});

it("binds a free-maintenance parent to actual effect slots, rejecting competing and malformed claims (synthetic)", () => {
  const opening = event(10, {
    ...part(10, 0), owner: "runner", sourceDefinitionId: 718,
    receipt: { kind: "freeMaintenance", phase: "offered", effectIds: [0] },
  });
  const p = opening.publicPayload;
  p.freeMaintenanceSourceDefinitionId = 718;
  p.freeMaintenanceChroniclePhase = "offered";
  p.freeMaintenanceOpened = true;
  p.resolvedEffects = [{ effectId: 0, kind: "gain_credits", sourceDefinitionId: 718, amount: 1, side: "runner", visibility: "public" }];
  const ending = event(11, {
    ...part(10, 1, "completed"), owner: "runner", sourceDefinitionId: 718,
    receipt: { kind: "freeMaintenance", phase: "repaired", effectIds: [] },
  });
  ending.publicPayload = { ...ending.publicPayload, freeMaintenanceSourceDefinitionId: 718, freeMaintenanceChroniclePhase: "repaired", freeMaintenanceResolved: true, freeMaintenanceTargetDefinitionId: 689 };
  expect(projectChronicleSequences([opening, ending]).sequences[0]?.condition).toBe("continuous");
  expect(projectChronicleSequences([ending]).diagnostics[0]?.code).toBe("missing_start");
  const duplicate = structuredClone(opening);
  duplicate.publicPayload.chronicleParts!.push({...part(10, 0, "completed", 2), owner:"runner", sourceDefinitionId:718});
  const result = projectChronicleSequences([duplicate, ending]);
  expect(result.diagnostics.map(d=>d.code)).toContain("duplicate_receipt");
  expect(result.sequences).toEqual([]);
  const malformed = structuredClone(ending);
  malformed.publicPayload.freeMaintenanceResolved = false;
  expect(projectChronicleSequences([opening, malformed]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
  const malformedEffects = structuredClone(opening);
  Reflect.set(malformedEffects.publicPayload, "resolvedEffects", {});
  expect(projectChronicleSequences([malformedEffects, ending]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
  const pending = structuredClone(opening);
  pending.publicPayload.freeMaintenanceChroniclePhase = "pending";
  delete pending.publicPayload.freeMaintenanceOpened;
  pending.publicPayload.chronicleParts![0]!.receipt = { kind:"freeMaintenance", phase:"pending", effectIds:[0] };
  expect(projectChronicleSequences([pending, ending]).diagnostics.map(d=>d.code)).toContain("binding_mismatch");
  const premature = structuredClone(opening);
  premature.publicPayload.freeMaintenanceTargetDefinitionId = 689;
  expect(projectChronicleSequences([premature, ending]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
  const simultaneouslyOpened = structuredClone(ending);
  simultaneouslyOpened.publicPayload.freeMaintenanceOpened = true;
  expect(projectChronicleSequences([opening, simultaneouslyOpened]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
});

it("checks actual exposure phase and position, not merely its source (synthetic)", () => {
  const exposed = (version: number, step: number, phase: "prevention"|"revealed"|"closed"|"prevented") => {
    const status = phase === "closed" ? "completed" : phase === "prevented" ? "declined" : "open";
    const e = event(version,{...part(10,step,status),owner:"runner",sourceDefinitionId:1232,receipt:{kind:"exposure",phase,...(step===0 && {measurementIndex:0})}});
    const revealed = phase==="revealed" || phase==="closed";
    e.publicPayload={...e.publicPayload,exposureChronicleSourceDefinitionId:1232,exposureChroniclePhase:phase,
      ...(revealed && {publicRevealDefinitionId:465,exposedServerId:"hq",exposedArea:"ice",exposedIndex:0}),
      ...(step===0 && {iceMeasurementChanges:[{status:"prepared" as const,sourceDefinitionId:1232,sourceCardInstanceId:"event-card-1",serverId:"hq",iceIndex:0,amount:-2}]}),
      ...(phase==="prevented" ? {exposePreventionDecision:"use",sourceDefinitionId:114,paidCredits:0} : {hiddenZoneAction:phase==="prevention"?"expose_prevention_choice":phase==="revealed"?"expose_installed_card_review":"expose_installed_card_finish"})};
    return e;
  };
  const open=exposed(10,0,"prevention"), shown=exposed(11,1,"revealed"), closed=exposed(12,2,"closed");
  expect(projectChronicleSequences([open,shown,closed]).diagnostics).toEqual([]);
  const movedShown=structuredClone(shown), movedClosed=structuredClone(closed);
  movedShown.publicPayload.exposedServerId=movedClosed.publicPayload.exposedServerId="rd";
  movedShown.publicPayload.exposedIndex=movedClosed.publicPayload.exposedIndex=1;
  expect(projectChronicleSequences([open,movedShown,movedClosed]).diagnostics.map(d=>d.code)).toContain("binding_mismatch");
  const skipped=exposed(11,1,"closed");
  expect(projectChronicleSequences([open,skipped]).diagnostics.map(d=>d.code)).toContain("binding_mismatch");
  const wrong=structuredClone(closed);
  wrong.publicPayload.publicRevealDefinitionId=12;
  expect(projectChronicleSequences([open,shown,wrong]).diagnostics.map(d=>d.code)).toContain("binding_mismatch");
  expect(projectChronicleSequences([open,closed]).sequences[0]?.condition).toBe("fragment");
  const validPrevented=exposed(11,1,"prevented");
  expect(projectChronicleSequences([open,validPrevented]).diagnostics).toEqual([]);
  for (const [field, values] of [
    ["sourceDefinitionId", [undefined, 0, "invalid"]],
    ["paidCredits", [undefined, -1, 0.5, "invalid"]],
  ] as const) {
    for (const value of values) {
      const bad=structuredClone(validPrevented);
      const payload=bad.publicPayload as Record<string,unknown>;
      if (value===undefined) delete payload[field]; else payload[field]=value;
      expect(projectChronicleSequences([open,bad]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
    }
  }
  for (const phase of ["prevention","revealed","closed"] as const) {
    const contradictory=structuredClone(phase==="prevention"?open:phase==="revealed"?shown:closed);
    Object.assign(contradictory.publicPayload,{exposePreventionDecision:"use",sourceDefinitionId:114,paidCredits:0});
    const history=phase==="prevention"?[contradictory]:phase==="revealed"?[open,contradictory]:[open,shown,contradictory];
    expect(projectChronicleSequences(history).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
  }
  const prevented=exposed(11,1,"prevented");
  prevented.publicPayload.exposePreventionDecision="pass";
  expect(projectChronicleSequences([open,prevented]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
  const malformed=structuredClone(open);
  malformed.publicPayload.chronicleParts![0]!.receipt={kind:"exposure",phase:"prevention",measurementIndex:2};
  expect(projectChronicleSequences([malformed,shown,closed]).diagnostics.map(d=>d.code)).toContain("invalid_receipt");
  const duplicate=structuredClone(open);
  duplicate.publicPayload.chronicleParts!.push({...duplicate.publicPayload.chronicleParts![0]!,startId:1});
  expect(projectChronicleSequences([duplicate,shown,closed]).diagnostics.map(d=>d.code)).toContain("duplicate_receipt");
});

it("binds the private prerequisite search obligation across its shared history (synthetic)",()=>{
  const opening=searchEvent(44,44,0,"opened");
  opening.publicPayload.chronicleParts![0]!.receipt={kind:"revealedSearchInstall",phase:"opened",
    searchOnly:true,searchVisibility:"private",gripTrashedCount:2};
  Object.assign(opening.publicPayload,{runnerEventAbility:"trash_grip_search_stack_to_grip_equal_count",
    trashedCount:2,searchedCount:2,movedToGripCount:0,stackShuffled:false});
  const terminal=searchEvent(45,44,1,"searched",[]);
  terminal.publicPayload.chronicleParts![0]!.receipt={kind:"revealedSearchInstall",phase:"searched",searchVisibility:"private",foundCount:2};
  terminal.publicPayload.selectedCount=terminal.publicPayload.movedCardCount=2;
  expect(projectChronicleSequences([opening,terminal]).diagnostics).toEqual([]);
  const wrong=structuredClone(terminal);
  wrong.publicPayload.chronicleParts![0]!.receipt={kind:"revealedSearchInstall",phase:"searched",searchVisibility:"private",foundCount:1};
  wrong.publicPayload.selectedCount=wrong.publicPayload.movedCardCount=1;
  expect(readRevealedSearchInstallReceipt(wrong,wrong.publicPayload.chronicleParts![0]!)).toBeDefined();
  expect(projectChronicleSequences([opening,wrong]).diagnostics.length).toBeGreaterThan(0);
});

it.each([0,2])("accepts only the closed direct zero-find private search receipt with actual grip trash %i (synthetic)",count=>{
  const direct=searchEvent(44,44,0,"opened");
  const part=direct.publicPayload.chronicleParts![0]!;
  part.status="completed";
  part.receipt={kind:"revealedSearchInstall",phase:"searched",searchVisibility:"private",foundCount:0,gripTrashedCount:count};
  Object.assign(direct.publicPayload,{runnerEventAbility:"trash_grip_search_stack_to_grip_equal_count",
    trashedCount:count,searchedCount:0,movedToGripCount:0,stackShuffled:true,
    searchDestination:"runner_grip",selectedCount:0,movedCardCount:0,shufflePerformed:true,shuffled:true});
  expect(readRevealedSearchInstallReceipt(direct,part)).toMatchObject({phase:"searched",foundCount:0,gripTrashedCount:count,paidCredits:1,played:true});
  expect(projectChronicleSequences([direct]).diagnostics).toEqual([]);
  for(const payload of [{selectedCount:1},{trashedCount:count+1},{shufflePerformed:false},{publicRevealDefinitionId:1241}]){
    const changed={...direct,publicPayload:{...direct.publicPayload,...payload}};
    expect(readRevealedSearchInstallReceipt(changed,part)).toBeUndefined();
  }
  expect(readPublicChroniclePart({...part,receipt:{...part.receipt,foundDefinitionIds:[]}})).toBeUndefined();
  expect(readPublicChroniclePart({...part,receipt:{...part.receipt,foundCount:1}})).toBeUndefined();
});

// Synthetic public receipts only; actual inspection/payment/order originates in Engine tests.
describe("bounded stack-inspection public claims",()=>{
  function step(version:number,startId:number,phase:"opened"|"empty"|"selected"|"ordered",effectId=0):PublicGameEvent {
    const stepNumber=phase==="selected"?1:phase==="ordered"?2:0;
    const originStateVersion=version-stepNumber;
    const claim:PublicChroniclePart={
      originStateVersion,startId,step:stepNumber,owner:"runner",sourceDefinitionId:1236,
      status:phase==="opened"||phase==="selected"?"open":"completed",
      receipt:phase==="opened"||phase==="empty"?{kind:"stackInspection",phase,effectId}:{kind:"stackInspection",phase},
    };
    return {...event(version,claim),type:stepNumber===0?"install_card":"resolve_choice",turnSerial:4,
      publicPayload:{actor:"runner",chronicleParts:[claim],stackInspectionResults:[{
        originStateVersion,startId,sourceDefinitionId:1236,
        facts:phase==="opened"?{phase,lookedCount:4}:phase==="empty"?{phase,lookedCount:0}:
          phase==="selected"?{phase,lookedCount:4,foundDefinitionIds:[602],paidCredits:2,remainderCount:3,remainder:"ordering"}:
            {phase,remainderCount:3},
      }],...(stepNumber===0?{resolvedEffects:[{effectId,kind:"look_top_stack_take_matching",side:"runner",visibility:"public",sourceDefinitionId:1236,amount:phase==="empty"?0:4}]}:{})}};
  }
  it("uses the existing projection for a complete sequence and an explicitly incomplete cut",()=>{
    const source=[step(10,32,"opened"),step(11,32,"selected"),step(12,32,"ordered")];
    const plan=projectChronicleSequences(source);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences[0]?.steps.map(p=>p.part.step)).toEqual([0,1,2]);
    for (const offset of [1,2]) {
      const cut=projectChronicleSequences(source.slice(offset));
      expect(cut.sequences[0]?.condition).toBe("incomplete");
      expect(cut.diagnostics.map(d=>d.code)).toEqual(["missing_start"]);
    }
    const gap=projectChronicleSequences([source[0]!,source[2]!]);
    expect(gap.sequences[0]?.condition).toBe("fragment");
  });
  it("keeps two starts and their actual effect slots separate, rejects competing claims",()=>{
    const first=step(10,32,"empty"),second=step(10,33,"empty",1);
    const p=first.publicPayload;
    p.chronicleParts!.push(...second.publicPayload.chronicleParts!);
    p.stackInspectionResults!.push(...second.publicPayload.stackInspectionResults!);
    p.resolvedEffects!.push(...second.publicPayload.resolvedEffects!);
    const independent=part(10,0,"completed",4,2);
    p.chronicleParts!.push(independent);
    p.resolvedEffects!.push({effectId:2,sourceDefinitionId:1233,kind:"gain_credits",visibility:"public",amount:2});
    const plan=projectChronicleSequences([first]);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.sequences.map(g=>g.steps[0]!.part.startId)).toEqual([32,33,4]);
    const duplicate=structuredClone(first);
    duplicate.publicPayload.chronicleParts!.push(duplicate.publicPayload.chronicleParts![0]!);
    const rejected=projectChronicleSequences([duplicate]);
    expect(rejected.diagnostics.some(d=>d.code==="duplicate_receipt")).toBe(true);
    expect(rejected.sequences.map(g=>g.steps[0]!.part.startId)).toEqual([33,4]);
    const conflict=structuredClone(first);
    (conflict.publicPayload.chronicleParts![1]!.receipt as {effectId:number}).effectId=0;
    const bad=projectChronicleSequences([conflict]);
    expect(bad.diagnostics.some(d=>d.code==="duplicate_receipt")).toBe(true);
    expect(bad.sequences.map(g=>g.steps[0]!.part.startId)).toEqual([4]);
  });
  it("rejects malformed or contradictory claims while retaining independently valid results",()=>{
    const methods:((e:PublicGameEvent)=>void)[]=[
      e=>{(e.publicPayload.stackInspectionResults![0]!.facts as Record<string,unknown>).unrelated="synthetic";},
      e=>{e.publicPayload.stackInspectionResults![0]!.sourceDefinitionId=602;},
      e=>{e.publicPayload.stackInspectionResults![0]!.startId=99;},
      e=>{e.publicPayload.stackInspectionResults!.push(e.publicPayload.stackInspectionResults![0]!);},
      e=>{e.publicPayload.resolvedEffects![0]!.amount=3;},
      e=>{e.publicPayload.resolvedEffects={} as never;},
      e=>{e.publicPayload.chronicleParts![0]!.step=1;},
    ];
    for(const mutate of methods) {
      const malformed=step(10,32,"opened");mutate(malformed);
      const plan=projectChronicleSequences([malformed]);
      expect(plan.sequences).toEqual([]);
      expect(plan.diagnostics.some(d=>d.code==="invalid_receipt"||d.code==="binding_mismatch")).toBe(true);
    }
    const source=[step(10,32,"opened"),step(11,32,"selected"),step(12,32,"ordered")];
    source[2]!.publicPayload.stackInspectionResults![0]!.facts={phase:"ordered",remainderCount:2};
    expect(projectChronicleSequences(source).diagnostics.some(d=>d.code==="binding_mismatch")).toBe(true);
    const terminal=step(10,32,"empty");
    const result=projectChronicleSequences([terminal,step(11,32,"selected")]);
    expect(result.diagnostics.some(d=>d.code==="unexpected_part")).toBe(true);
  });
});
