import { describe, expect, it } from "vitest";
import { projectChronicleSequences, readChosenExposureReceipt, type PublicGameEvent } from "@netgrid/shared";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { toPublicEvent } from "../../game/view/public-event-view";
import { chosenExposureFixture, playChosenExposure, resolveChosenExposure } from "../../test-fixtures/chosen-exposure";

const orderedTargets = [
  { definitionId: 491, serverId: "hq", area: "ice", index: 0 },
  { definitionId: 117, serverId: "r1", area: "root", index: 0 },
  { definitionId: 491, serverId: "r1", area: "ice", index: 0 },
];
const phasePart = (event: PublicGameEvent) => {
  const part = event.publicPayload.chronicleParts?.find(part => part.receipt.kind === "exposure");
  if (!part) throw Error("missing_exposure_receipt");
  return part;
};

describe("ordinary chosen exposure chronicle", () => {
  it.each([0, 1, 3])("reports %i chosen public tuples in submitted order and no invented review", count => {
    const { state: before, sourceIds, targetIds, unselectedId } = chosenExposureFixture(`expose-${count}`);
    const opened = playChosenExposure(before, sourceIds[0]!);
    const open = opened.eventLog.at(-1)!;
    const start = phasePart(open);
    expect(opened.runner.credits).toBe(before.runner.credits - 1);
    expect(opened.runner.clicks).toBe(before.runner.clicks - 1);
    expect(open.publicPayload.actionCostClicks).toBe(1);
    expect(start).toMatchObject({ originStateVersion: opened.stateVersion, step: 0, owner: "runner", sourceDefinitionId: 303, status: "open", receipt: { kind: "exposure", phase: "selection", paidCredits: 1 } });
    expect(readChosenExposureReceipt(open, start)).toEqual({ phase: "selection", paidCredits: 1 });
    expect(open.publicPayload.publicRevealDefinitionIds).toBeUndefined();
    expect(open.publicPayload.exposedCardInstanceIds).toBeUndefined();
    const noCursor = structuredClone(opened);
    delete noCursor.pendingChoice!.exposureChronicle;
    expect(hashState(noCursor)).toBe(hashState(opened));
    const selected = targetIds.slice(0, count).reverse();
    const closed = resolveChosenExposure(opened, selected);
    const end = closed.eventLog.at(-1)!;
    const completion = phasePart(end);
    expect(closed.pendingChoice).toBeUndefined();
    expect(closed.runner.credits).toBe(opened.runner.credits);
    expect(closed.runner.clicks).toBe(opened.runner.clicks);
    expect(completion).toMatchObject({ originStateVersion: opened.stateVersion, step: 1, owner: "runner", sourceDefinitionId: 303, status: "completed", receipt: { kind: "exposure", phase: "selected" } });
    expect(readChosenExposureReceipt(end, completion)).toEqual({ phase: "selected", targets: orderedTargets.slice(0,count).reverse() });
    expect(end.publicPayload.exposurePlayPaidCredits).toBeUndefined();
    expect(end.publicPayload.actionCostClicks).toBeUndefined();
    expect(end.publicPayload.exposedCardInstanceIds).toBe(selected.map(id => closed.cardInstances[id]!.publicInstallation).join(","));
    expect(JSON.stringify(end.publicPayload)).not.toContain(unselectedId);
    for (const id of selected) {
      expect(JSON.stringify(completion)).not.toContain(id);
      expect(JSON.stringify(end.publicPayload)).not.toContain(id);
    }
    const view = getPlayerView(closed, "runner");
    expect(view.servers.flatMap(server => server.root).find(card => card.instanceId === unselectedId)).toBeUndefined();
    expect(projectChronicleSequences([open, end]).diagnostics).toEqual([]);
    expect(validateGameState(closed)).toEqual({ ok: true, errors: [] });
    expect(replayEvents(before, closed.eventLog.slice(before.eventLog.length))).toMatchObject({ ok: true, actualFinalStateHash: hashState(closed) });
    const another = playChosenExposure(closed, sourceIds[1]!);
    const final = resolveChosenExposure(another, []);
    const events = final.eventLog.slice(before.eventLog.length);
    const sequences = projectChronicleSequences(events);
    expect(sequences.diagnostics).toEqual([]);
    expect(sequences.sequences).toHaveLength(2);
    expect(replayEvents(before, events)).toMatchObject({ ok: true, actualFinalStateHash: hashState(final) });
  });

  it("does not invent an immediate zero result when no concealed install can be offered", () => {
    const { state, sourceIds } = chosenExposureFixture();
    for (const server of state.corp.servers) {
      for (const id of [...server.ice, ...server.root]) {
        state.cardInstances[id]!.rezzed = true;
        state.cardInstances[id]!.faceup = true;
      }
    }
    expect(getLegalActions(state, "runner").some(action => action.type === "play_event" && sourceIds.includes(action.source))).toBe(false);
  });

  it("does not distinguish unselected concealed definition twins in public chronology", () => {
    const run = (definitionId: number) => {
      const fixture = chosenExposureFixture("chosen-exposure-twin", definitionId);
      const { state: before, sourceIds, targetIds, unselectedId } = fixture;
      const after = resolveChosenExposure(playChosenExposure(before, sourceIds[0]!), [...targetIds].reverse());
      const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
      const events = after.eventLog.slice(before.eventLog.length);
      const views = [
        events.map(toPublicEvent),
        ...(["runner","corp"] as const).map(side =>
          getPlayerView(after, side).publicEvents.filter(event => event.stateVersionAfter > before.stateVersion)),
      ];
      for (const visible of views) {
        expect(projectChronicleSequences(visible).diagnostics).toEqual([]);
        expect(JSON.stringify(visible.map(event => event.publicPayload.chronicleParts))).not.toContain(unselectedId);
      }
      return views;
    };
    expect(run(578)).toEqual(run(117));
  });

  it("rejects contradictory chosen exposure receipt mirrors and phase bindings (synthetic changes to native receipts)", () => {
    const { state, sourceIds, targetIds } = chosenExposureFixture();
    const opened = playChosenExposure(state, sourceIds[0]!);
    const closed = resolveChosenExposure(opened, targetIds);
    const open = toPublicEvent(opened.eventLog.at(-1)!);
    const end = toPublicEvent(closed.eventLog.at(-1)!);
    for (const [field, value] of [
      ["actionType", "resolve_choice"],
      ["cardDefinitionId", 117],
      ["exposureChronicleSourceDefinitionId", 117],
      ["exposurePlayPaidCredits", 2],
      ["actor", "corp"],
      ["publicRevealKind", "expose"],
      ["publicRevealTitles", "Premature"],
      ["exposedServerLabels", "Premature"],
      ["exposedCardInstanceIds", "Premature"],
    ]) {
      const bad = structuredClone(open);
      Object.assign(bad.publicPayload, { [field!]: value });
      expect(readChosenExposureReceipt(bad, phasePart(bad))).toBeUndefined();
      expect(projectChronicleSequences([bad, end]).diagnostics.map(d => d.code)).toContain("invalid_receipt");
    }
    for (const [field, value] of [
      ["actionType", "play_event"],
      ["revealedCount", 2],
      ["publicRevealDefinitionIds", "491,491,117"],
      ["exposedServerIds", "r1,r1,hq"],
      ["exposedPositionKeys", "root:0,ice:0,ice:0"],
      ["exposureChroniclePhase", "closed"],
    ]) {
      const bad = structuredClone(end);
      Object.assign(bad.publicPayload, { [field!]: value });
      expect(readChosenExposureReceipt(bad, phasePart(bad))).toBeUndefined();
      expect(projectChronicleSequences([open, bad]).diagnostics.map(d => d.code)).toContain("invalid_receipt");
    }
    const duplicate = structuredClone(end);
    const part = phasePart(duplicate);
    if (part.receipt.kind !== "exposure" || part.receipt.phase !== "selected") throw Error("missing_chosen_targets");
    part.receipt.targets[2] = part.receipt.targets[0]!;
    expect(readChosenExposureReceipt(duplicate, part)).toBeUndefined();
    const harmlessLabel = structuredClone(end);
    harmlessLabel.publicPayload.exposedServerLabels = "unrelated labels";
    expect(readChosenExposureReceipt(harmlessLabel, phasePart(harmlessLabel))).toEqual(readChosenExposureReceipt(end, phasePart(end)));
  });

  it.each(["missing","step","origin","slot","report-version","parameters"])("rejects corrupted current %s binding atomically (synthetic)", corruption => {
    const { state, sourceIds, targetIds } = chosenExposureFixture();
    const opened = playChosenExposure(state, sourceIds[0]!);
    const bad = structuredClone(opened);
    const choice = bad.pendingChoice!;
    const cursor = choice.exposureChronicle!;
    if (corruption === "missing") delete choice.exposureChronicle;
    if (corruption === "step") cursor.step = 1;
    if (corruption === "origin") cursor.originStateVersion--;
    if (corruption === "slot") cursor.startId++;
    if (corruption === "report-version") cursor.lastReportedStateVersion!--;
    if (corruption === "parameters") choice.maxSelections++;
    const action = getLegalActions(bad, "runner").find(action => action.type === "resolve_choice")!;
    const option = choice.options.find(option => option.value === targetIds[0])!;
    const snapshot = structuredClone(bad);
    const result = applyAction(bad, {
      matchId: bad.matchId, side: "runner", actionId: action.actionId,
      clientKnownStateVersion: bad.stateVersion, idempotencyKey: "chosen-exposure-corruption",
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [option.id] },
    });
    expect(result.ok).toBe(false);
    expect(bad).toEqual(snapshot);
  });
});
