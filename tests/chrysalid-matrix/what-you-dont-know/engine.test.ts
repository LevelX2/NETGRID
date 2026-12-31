import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents } from "../../../packages/engine/src/index";
import { readChoiceBindings } from "../../../packages/shared/src/index";
import { assertReplay, choose, exposure, scopedExposureMinimal } from "./fixture";

it.each([false, true])("native scoped batch (paid prevention=%s) binds actual actions, positions, public views and replay", (prevent) => {
  const traces = ([491, 435] as const).map(otherDefinition => {
    const f = scopedExposureMinimal(prevent, otherDefinition);
    const opening = f.opened.eventLog.at(-1)!;
    expect(f.playOffer.costs[0]).toMatchObject({ credits: 1, clicks: 1 });
    expect(f.opened.runner.credits).toBe(f.s.runner.credits - 1);
    expect(f.opened.runner.clicks).toBe(f.s.runner.clicks - 1);
    expect(f.opened.runner.heap).toContain(f.source);
    expect(f.opened.pendingChoice).toMatchObject({
      source: "scoped_exposure.choose_ice_fort", side: "runner",
      sourceCardInstanceId: f.source, sourceCardDefinitionId: 1071,
      stateVersion: f.opened.stateVersion, visibility: "private_to_side",
      options: expect.arrayContaining([expect.objectContaining({
        id: "fort_r1", value: "r1", metadata: { amount: 2, targetServerId: "r1" },
      })]),
    });
    expect(opening.publicPayload).toMatchObject({
      actor: "runner", actionType: "play_event", cardDefinitionId: 1071,
      hiddenZoneAction: "scoped_exposure_choose_fort",
      actionCostClicks: 1,
      creditChanges: [{ side: "runner", before: f.s.runner.credits, after: f.s.runner.credits - 1 }],
    });
    expect(opening.publicPayload.turnActionOrdinalStart).toBe(1);
    expect(opening.publicPayload.turnActionOrdinalEnd).toBe(1);
    expect(opening.publicPayload.publicRevealDefinitionIds).toBeUndefined();
    expect(getPlayerView(f.opened, "corp").pendingChoice).toBeUndefined();

    if (prevent) {
      expect(f.selected.pendingChoice).toMatchObject({
        side: "corp", stateVersion: f.selected.stateVersion,
        source: expect.stringContaining("corp.expose_prevention"),
      });
      expect(readChoiceBindings(f.selected.pendingChoice?.source, "corp.expose_prevention")).toMatchObject({
        sourceCardId: f.source, sourceDefinitionId: 1071, targetCardId: f.inner, scope: "any_installed",
      });
      expect(f.selected.pendingScopedExposure).toEqual({
        sourceCardId: f.source, sourceDefinitionId: 1071, current: f.inner,
        remaining: [{ cardId: f.outer, serverId: "r1", area: "ice", index: 1 }],
        revealed: [],
      });
      expect(f.blocked?.corp.credits).toBe(f.selected.corp.credits - 1);
      expect(f.blocked?.pendingScopedExposure).toEqual({
        sourceCardId: f.source, sourceDefinitionId: 1071, current: f.outer,
        remaining: [], revealed: [],
      });
      expect(f.blocked?.pendingChoice).toMatchObject({
        side: "corp", stateVersion: f.blocked?.stateVersion,
        source: expect.stringContaining("corp.expose_prevention"),
      });
      expect(readChoiceBindings(f.blocked?.pendingChoice?.source, "corp.expose_prevention")).toMatchObject({
        sourceCardId: f.source, sourceDefinitionId: 1071, targetCardId: f.outer, scope: "any_installed",
      });
      expect(f.blocked?.eventLog.at(-1)?.publicPayload).toMatchObject({
        actor: "corp", actionType: "resolve_choice",
        creditChanges: [{ side: "corp", before: f.selected.corp.credits, after: f.selected.corp.credits - 1 }],
      });
      expect(f.reviewed.corp.credits).toBe(f.blocked?.corp.credits);
      expect(getPlayerView(f.blocked!, "runner").servers.find(s => s.id === "r1")?.ice.map(c => c.known)).toEqual([false, false]);
    }

    expect(f.reviewed.pendingScopedExposure).toBeUndefined();
    expect(f.reviewed.pendingChoice).toMatchObject({
      source: expect.stringContaining("p3_36.expose_installed_cards_review"),
      side: "runner", stateVersion: f.reviewed.stateVersion,
      options: [{ id: "done", value: "done", label: "Ansehen beenden" }],
    });
    expect(readChoiceBindings(f.reviewed.pendingChoice?.source, "p3_36.expose_installed_cards_review")).toEqual({
      targetCardIds: prevent ? [f.outer] : [f.inner, f.outer],
      sourceCardId: f.source, sourceDefinitionId: 1071, stateVersion: f.reviewed.stateVersion,
    });
    const recorded = f.reviewed.eventLog.at(-1)!.publicPayload;
    const count = prevent ? 1 : 2;
    expect(recorded).toMatchObject({
      scopedFortExposureResolved: true, scopedFortExposureSourceDefinitionId: 1071,
      scopedFortExposureCount: count, publicRevealKind: "expose",
      publicRevealDefinitionIds: prevent ? "449" : "449,449",
      exposedServerIds: prevent ? "r1" : "r1,r1",
      exposedPositionKeys: prevent ? "ice:1" : "ice:0,ice:1",
    });
    expect(f.reviewed.cardInstances[f.inner]).toMatchObject({ faceup: false, rezzed: false });
    expect(f.reviewed.cardInstances[f.outer]).toMatchObject({ faceup: false, rezzed: false });
    const runner = getPlayerView(f.reviewed, "runner");
    const corp = getPlayerView(f.reviewed, "corp");
    expect(runner.servers.find(s => s.id === "r1")!.ice.map(c => c.definitionId)).toEqual(prevent ? [undefined, 449] : [449, 449]);
    expect(corp.servers.find(s => s.id === "r1")!.ice.map(c => c.definitionId)).toEqual([449, 449]);
    expect(runner.servers.find(s => s.id === "r1")!.root[0]!.known).toBe(false);
    expect(runner.servers.find(s => s.id === "rd")!.ice[0]!.known).toBe(false);
    expect(corp.servers.find(s => s.id === "rd")!.ice[0]!.definitionId).toBe(otherDefinition);
    expect(f.done.pendingChoice).toBeUndefined();
    expect(f.done.pendingScopedExposure).toBeUndefined();
    expect(f.done.runner.credits).toBe(f.opened.runner.credits);
    expect(f.done.runner.clicks).toBe(f.opened.runner.clicks);
    expect(f.done.corp.credits).toBe(f.s.corp.credits - (prevent ? 1 : 0));
    const events = f.done.eventLog.slice(f.s.eventLog.length);
    expect(events.map(e => e.publicPayload.hiddenZoneAction)).toEqual(prevent
      ? ["scoped_exposure_choose_fort", "expose_prevention_choice", "expose_prevention_choice", "scoped_fort_exposure", "schematics_search_engine_expose_installed_cards_finish"]
      : ["scoped_exposure_choose_fort", "scoped_fort_exposure", "schematics_search_engine_expose_installed_cards_finish"]);
    expect(events.map(e => e.stateVersionAfter)).toEqual(events.map((_, index) => f.s.stateVersion + index + 1));
    expect(events.filter(e => e.publicPayload.scopedFortExposureResolved === true)).toHaveLength(1);
    expect(events.filter(e => e.publicPayload.actionCostClicks !== undefined).map(e => e.publicPayload.actionCostClicks)).toEqual([1]);
    expect(events.at(-1)?.publicPayload.publicRevealDefinitionIds).toBeUndefined();
    expect(events.at(-1)?.publicPayload.sourceDefinitionId).toBe(1071);
    expect(f.done.randomCounter).toBe(f.s.randomCounter);
    const replay = replayEvents(f.s, events);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(f.done));
    const projection = (state: typeof f.done) => (["runner", "corp"] as const).map(side =>
      getPlayerView(state, side).publicEvents.filter(e => e.stateVersionAfter > f.s.stateVersion),
    );
    expect(projection(replay.state)).toEqual(projection(f.done));
    // Direct native state mutation changes only the controlled unselected
    // installation definition; both sides' public event projections agree.
    for (const projected of projection(f.done)) {
      expect(projected.find(e => e.publicPayload.scopedFortExposureResolved)?.publicPayload).toMatchObject({
        scopedFortExposureCount: count,
        publicRevealDefinitionIds: prevent ? "449" : "449,449",
        exposedPositionKeys: prevent ? "ice:1" : "ice:0,ice:1",
      });
      for (const event of projected)
        for (const hidden of [f.contents, f.other, ...(prevent ? [f.inner] : [])])
          expect(JSON.stringify(event.publicPayload)).not.toContain(hidden);
    }
    return projection(f.done);
  });
  expect(traces[0]).toEqual(traces[1]);
});

it("a legal empty Fort exposes nothing, and already-visible ICE adds no duplicate reveal", () => {
  const f = exposure({ known: true });
  const empty = choose(f.opened, "runner", "fort_archives");
  expect(empty.pendingChoice).toBeUndefined();
  const visible = choose(f.opened, "runner", "fort_r1");
  const e = getPlayerView(visible, "runner").publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(e?.scopedFortExposureCount).toBe(1);
  expect(e?.publicRevealDefinitionIds).toBe("449");
  assertReplay(f.s, empty);
  assertReplay(f.s, visible);
});
it("rejects a mismatched current Fort option before exposing any card (controlled binding fault)", () => {
  const f = exposure({ duplicateIce: true });
  const changed = structuredClone(f.opened);
  const choice = changed.pendingChoice!;
  choice.options.find(o => o.id === "fort_r1")!.value = "rd";
  const offered = getLegalActions(changed, "runner").find(a => a.type === "resolve_choice");
  expect(offered).toBeDefined();
  const snapshot = structuredClone(changed);
  const result = applyAction(changed, {
    matchId: changed.matchId, side: "runner", actionId: offered!.actionId,
    clientKnownStateVersion: changed.stateVersion,
    selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: ["fort_r1"] },
  });
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toEqual({ code: "ERR_INVALID_TARGET", message: "scoped_exposure_fort_choice_invalid" });
  expect(changed).toEqual(snapshot);
  expect(result.state).toEqual(snapshot);
  for (const side of ["runner", "corp"] as const)
    expect(getPlayerView(result.state, side)).toEqual(getPlayerView(snapshot, side));
});
