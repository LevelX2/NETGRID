import { expect, it } from "vitest";
import { CHRONICLE_DYNAMIC_START_BASE, readRevealedSearchInstallReceipt, readStackInspectionReceipt, projectChronicleSequences } from "../../../packages/shared/src/index";
import { cardSpec as pico } from "../../../packages/cards/src/specs/maintenance-window/mw_r67_pico-t-5-component-tester.card-spec";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  add,
  fixture,
  play,
  choose,
  installOption,
  apply,
  offer,
  assertReplay,
} from "./fixture";

function expectSearchReceipt(state: ReturnType<typeof fixture>, origin: number, step: number, phase: string, found?: number[]) {
  for (const side of ["runner", "corp"] as const) {
    const event = getPlayerView(state, side).publicEvents.at(-1)!;
    const claims = (event.publicPayload.chronicleParts ?? []).filter(
      (part) => part.receipt.kind === "revealedSearchInstall",
    );
    expect(claims).toEqual([expect.objectContaining({
      originStateVersion: origin, startId: 7, step, owner: "runner",
      status: phase === "declined" ? "declined" : ["installed", "empty", "unavailable"].includes(phase) ? "completed" : "open",
      receipt: { kind: "revealedSearchInstall", phase, ...(found === undefined ? {} : { foundDefinitionIds: found }) },
    })]);
    expect(readRevealedSearchInstallReceipt(event, claims[0]!)).toMatchObject({ phase, foundDefinitionIds: found ?? [] });
  }
}

// Controlled internal presentation-only corruption, not an external action path.
function assertCurrentSearchBinding(state: ReturnType<typeof fixture>, selectedOptionIds: string[], stage: "search" | "install") {
  const clean = structuredClone(state);
  if (stage === "search") delete clean.pendingChoice!.revealedSearchInstallChronicle;
  else {
    delete clean.pendingRunnerDrawInstall!.searchResult!.chronicle;
    delete clean.pendingRunnerDrawInstall!.searchResult!.resolvedAtStateVersion;
  }
  expect(hashState(clean)).toBe(hashState(state));
  const nativeOffer = offer(state, "runner", a => a.type === "resolve_choice");
  for (const defect of ["missing", "origin", "slot", "step", "version", ...(stage === "install" ? ["missingAnchor", "anchor"] as const : [])] as const) {
    const current = structuredClone(state);
    const cursor = stage === "search" ? current.pendingChoice!.revealedSearchInstallChronicle! : current.pendingRunnerDrawInstall!.searchResult!.chronicle!;
    if (defect === "missing") {
      if (stage === "search") delete current.pendingChoice!.revealedSearchInstallChronicle;
      else delete current.pendingRunnerDrawInstall!.searchResult!.chronicle;
    } else if (defect === "origin") cursor.originStateVersion--;
    else if (defect === "slot") cursor.startId = 1;
    else if (defect === "step") cursor.step++;
    else if (defect === "version") cursor.lastReportedStateVersion = current.stateVersion - 1;
    else if (defect === "missingAnchor") delete current.pendingRunnerDrawInstall!.searchResult!.resolvedAtStateVersion;
    else current.pendingRunnerDrawInstall!.searchResult!.resolvedAtStateVersion!--;
    const saved = structuredClone(current);
    const views = [getPlayerView(current, "runner"), getPlayerView(current, "corp")];
    const result = applyAction(current, {
      matchId: current.matchId, side: "runner", actionId: nativeOffer.actionId,
      clientKnownStateVersion: current.stateVersion,
      selectedChoices: { choiceId: current.pendingChoice!.choiceId, selectedOptionIds },
    });
    expect(result.ok, stage + ":" + defect).toBe(false);
    if (!result.ok) expect(result.error).toEqual({ code: "ERR_INVALID_TARGET", message: "revealed_search_install_origin_invalid" });
    expect(current).toEqual(saved);
    expect(result.state).toEqual(saved);
    expect([getPlayerView(result.state, "runner"), getPlayerView(result.state, "corp")]).toEqual(views);
  }
}

it("searches without affordability gating, reveals only the result, shuffles, and installs that exact hardware on the last click", () => {
  const initial = fixture();
  add(initial, "R&D Interface", "other");
  const search = play(initial);
  expectSearchReceipt(search, search.stateVersion, 0, "opened");
  expect(search.runner.credits).toBe(4);
  expect(search.runner.clicks).toBe(0);
  expect(search.pendingChoice?.cardSearchPresentation).toMatchObject({
    selectableFilter: "hardware",
    installFoundCard: true,
  });
  assertCurrentSearchBinding(search, ["card_found"], "search");
  const result = choose(search, ["card_found"]);
  assertCurrentSearchBinding(result, [installOption(result, "found")], "install");
  expectSearchReceipt(result, search.stateVersion, 1, "offered", [initial.cardInstances.found!.definitionId]);
  expect(result.runner.grip).toContain("found");
  expect(result.randomCounter).toBeGreaterThan(search.randomCounter);
  expect(result.pendingChoice?.options.map((o) => o.value)).toEqual(["found"]);
  const event = getPlayerView(result, "corp").publicEvents.at(-1)!;
  expect(event.publicPayload.publicRevealDefinitionId).toBe(
    initial.cardInstances.found!.definitionId,
  );
  expect(getPlayerView(result, "corp").pendingChoice).toBeUndefined();
  const restored = JSON.parse(JSON.stringify(result));
  expect(hashState(restored)).toBe(hashState(result));
  expect(getPlayerView(restored, "runner")).toEqual(
    getPlayerView(result, "runner"),
  );
  expect(
    result.pendingChoice!.options[0]!.metadata?.installPoolCreditCost,
  ).toBe(4);
  const final = choose(restored, [installOption(restored, "found")]);
  expectSearchReceipt(final, search.stateVersion, 2, "installed", [initial.cardInstances.found!.definitionId]);
  expect(final.runner.rig.hardware).toContain("found");
  expect(final.runner.grip).toContain("other");
  expect(final.runner.credits).toBe(0);
  expect(final.runner.clicks).toBe(0);
  expect(final.pendingChoice).toBeUndefined();
  expect(final.pendingRunnerDrawInstall).toBeUndefined();
  expect(final.randomCounter).toBe(result.randomCounter);
  assertReplay(initial, final);

  // Independent controlled native support window: no seeded continuation.
  let supported = fixture(2);
  supported.runner.clicks = 2;
  add(supported, 191, "bank");
  supported = apply(supported, offer(supported, "runner", a => a.type === "install_card" && a.source === "bank"));
  const prepWindow = play(supported);
  expect(prepWindow.runnerCostPenaltySupportWindow).toBeDefined();
  const supportedSearch = apply(prepWindow, offer(prepWindow, "runner", a => a.type === "play_event" && a.source === "prep"));
  const supportedOffer = choose(supportedSearch, ["card_found"]);
  expectSearchReceipt(supportedOffer, supportedSearch.stateVersion, 1, "offered", [351]);
  const installWindow = choose(supportedOffer, [installOption(supportedOffer, "found")]);
  expect(installWindow.runnerCostPenaltySupportWindow?.paymentContext).toBe("runner_install");
  expectSearchReceipt(installWindow, supportedSearch.stateVersion, 2, "installing", [351]);
  const funded = apply(installWindow, offer(installWindow, "runner", a => a.source === "bank" && (a.type === "trigger_ability" || a.type === "activated_card_ability")));
  expect(funded.runner.credits).toBe(4);
  expect(funded.runner.heap).toContain("bank");
  expect(funded.pendingRunnerDrawInstall).toBeDefined();
  const finish = offer(funded, "runner", a => a.type === "install_card" && a.source === "found");
  const presentationFree = structuredClone(funded);
  delete presentationFree.runnerCostPenaltySupportWindow!.revealedSearchInstallOrigin;
  expect(hashState(presentationFree)).toBe(hashState(funded));
  const changedPayment = structuredClone(funded);
  changedPayment.runnerCostPenaltySupportWindow!.amountDue++;
  expect(hashState(changedPayment)).not.toBe(hashState(funded));
  for (const defect of ["missing", "origin", "slot", "step", "version", "coherent", "missingAnchor", "anchor"] as const) {
    const current = structuredClone(funded);
    const search = current.pendingRunnerDrawInstall!.searchResult!;
    const cursor = search.chronicle!;
    if (defect === "missing") delete search.chronicle;
    else if (defect === "origin") cursor.originStateVersion--;
    else if (defect === "slot") cursor.startId = 1;
    else if (defect === "step") cursor.step++;
    else if (defect === "version") cursor.lastReportedStateVersion = current.stateVersion;
    else if (defect === "coherent") { cursor.step++; cursor.lastReportedStateVersion = current.stateVersion; }
    else if (defect === "missingAnchor") delete search.resolvedAtStateVersion;
    else search.resolvedAtStateVersion!--;
    const saved = structuredClone(current);
    const views = [getPlayerView(current, "runner"), getPlayerView(current, "corp")];
    const result = applyAction(current, { matchId: current.matchId, side: "runner", actionId: finish.actionId,
      clientKnownStateVersion: current.stateVersion });
    expect(result.ok, "delayed:" + defect).toBe(false);
    if (!result.ok) expect(result.error).toEqual({ code: "ERR_INVALID_TARGET", message: "revealed_search_install_origin_invalid" });
    expect(current).toEqual(saved);
    expect(result.state).toEqual(saved);
    expect([getPlayerView(result.state, "runner"), getPlayerView(result.state, "corp")]).toEqual(views);
  }
  // Current native opening provenance must remain bound in shortened snapshots.
  for (const defect of ["missing", "cursor", "selected", "source", "originAction", "foundDefinitions", "coherent"] as const) {
    const current = structuredClone(funded);
    current.eventLog = current.eventLog.slice(-1);
    const window = current.runnerCostPenaltySupportWindow!;
    const origin = window.revealedSearchInstallOrigin!;
    const search = current.pendingRunnerDrawInstall!.searchResult!;
    if (defect === "missing") delete window.revealedSearchInstallOrigin;
    else if (defect === "cursor") origin.cursor.step++;
    else if (defect === "selected") origin.selectedCardId = current.pendingRunnerDrawInstall!.sourceCardId;
    else if (defect === "source") origin.sourceDefinitionId = 0;
    else if (defect === "originAction") origin.originActionId = "other-origin";
    else if (defect === "foundDefinitions") origin.foundDefinitionIds = [];
    else {
      origin.cursor.originStateVersion--;
      search.chronicle!.originStateVersion--;
      search.resolvedAtStateVersion!--;
    }
    const saved = structuredClone(current);
    const views = [getPlayerView(current, "runner"), getPlayerView(current, "corp")];
    const result = applyAction(current, { matchId: current.matchId, side: "runner", actionId: finish.actionId,
      clientKnownStateVersion: current.stateVersion });
    expect(result.ok, "suspended opening:" + defect).toBe(false);
    if (!result.ok) expect(result.error).toEqual({ code: "ERR_INVALID_TARGET", message: "revealed_search_install_origin_invalid" });
    expect(current).toEqual(saved);
    expect(result.state).toEqual(saved);
    expect([getPlayerView(result.state, "runner"), getPlayerView(result.state, "corp")]).toEqual(views);
  }
  const restoredFunded = JSON.parse(JSON.stringify(funded));
  const finished = apply(restoredFunded, finish);
  expectSearchReceipt(finished, supportedSearch.stateVersion, 3, "installed", [351]);
  expect(finished.runner.credits).toBe(0);
  expect(finished.runner.clicks).toBe(0);
  expect(finished.runner.rig.hardware).toContain("found");
  assertReplay(supported, finished);
  const resumedReplay = replayEvents(funded, [finished.eventLog.at(-1)!]);
  expect(resumedReplay.errors, "valid native replay from funded snapshot").toEqual([]);
  expect(hashState(resumedReplay.state)).toBe(hashState(finished));
  const shortened = structuredClone(funded);
  shortened.eventLog = shortened.eventLog.slice(-1);
  for (const snapshot of [shortened, JSON.parse(JSON.stringify(shortened)) as typeof funded]) {
    const resumed = apply(snapshot, finish);
    expect(hashState(resumed)).toBe(hashState(finished));
    expectSearchReceipt(resumed, supportedSearch.stateVersion, 3, "installed", [351]);
    for (const side of ["runner", "corp"] as const) {
      expect(getPlayerView(resumed, side).publicEvents.at(-1)?.publicPayload)
        .toEqual(getPlayerView(finished, side).publicEvents.at(-1)?.publicPayload);
      expect(getPlayerView(resumedReplay.state, side).publicEvents.at(-1)?.publicPayload)
        .toEqual(getPlayerView(finished, side).publicEvents.at(-1)?.publicPayload);
    }
  }
});

it.each([1, 5])(
  "keeps the hardware without another payment with %i starting credits",
  (credits) => {
    const initial = fixture(credits);
    const search = play(initial);
    let state = choose(search, ["card_found"]);
    if (credits === 5) state = choose(state, []);
    expectSearchReceipt(state, search.stateVersion, credits === 5 ? 2 : 1, credits === 5 ? "declined" : "unavailable", [initial.cardInstances.found!.definitionId]);
    expect(state.runner.grip).toContain("found");
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.runner.rig.hardware).not.toContain("found");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingRunnerDrawInstall).toBeUndefined();
    assertReplay(initial, state);
  },
);

it("allows null selection and still shuffles without an install offer", () => {
  const initial = fixture();
  const search = play(initial);
  const state = choose(search, []);
  expectSearchReceipt(state, search.stateVersion, 1, "empty", []);
  expect(state.randomCounter).toBeGreaterThan(search.randomCounter);
  expect(state.runner.stack).toContain("found");
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(initial, state);
});

it("finds decks and chips, replaces an old deck and runs the normal install lifecycle permanently", () => {
  let initial = fixture(40);
  initial.runner.clicks = 2;
  add(initial, 334, "old_deck");
  initial.cardInstances.found!.definitionId = 334;
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === "old_deck",
    ),
  );
  const searched = play(initial);
  expect(
    searched
      .pendingChoice!.options.filter((o) => o.selectable !== false)
      .map((o) => o.value),
  ).toContain("found");
  expect(
    searched
      .pendingChoice!.options.filter((o) => o.selectable !== false)
      .some(
        (o) =>
          typeof o.value === "string" &&
          initial.cardInstances[o.value]!.definitionId === 357,
      ),
  ).toBe(true);
  let state = choose(searched, ["card_found"]);
  state = choose(state, [installOption(state, "found")]);
  expect(state.runner.rig.hardware).toContain("found");
  expect(state.runner.rig.hardware).not.toContain("old_deck");
  expect(state.runner.heap).toContain("old_deck");
  expect(state.runner.credits).toBe(initial.runner.credits - 11);
  expect(state.eventLog.at(-1)!.publicPayload.deckUniqueReplacement).toBe(true);
  expect(getPlayerView(state, "runner").own.memoryLimit).toBe(6);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  expect(state.runner.rig.hardware).toContain("found");
  assertReplay(initial, state);
});

it("rejects a different hand instance and a stale choice without paying", () => {
  const initial = fixture();
  add(initial, "R&D Interface", "other");
  const search = play(initial);
  const state = choose(search, ["card_found"]);
  const action = offer(state, "runner", (a) => a.type === "resolve_choice");
  const invalid = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["card_other"],
    },
  });
  expect(invalid.ok).toBe(false);
  expect(state.runner.credits).toBe(4);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: search.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [],
      },
    }).ok,
  ).toBe(false);
});

it.each(["found", "second", "decline"])(
  "reveals two distinct titles, can take exactly one paid route (%s)",
  (mode) => {
    const initial = fixture(5);
    add(initial, 668, "second", "stack");
    add(initial, 668, "copy", "stack");
    add(initial, 668, "already");
    const search = play(initial);
    expect(search.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 2,
    });
    expect(getPlayerView(search, "corp").pendingChoice).toBeUndefined();
    for (const ids of [
      ["card_second", "card_copy"],
      ["card_found", "card_second", "card_copy"],
    ]) {
      const action = offer(
        search,
        "runner",
        (a) => a.type === "resolve_choice",
      );
      const result = applyAction(search, {
        matchId: search.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: search.stateVersion,
        selectedChoices: {
          choiceId: search.pendingChoice!.choiceId,
          selectedOptionIds: ids,
        },
      });
      expect(result.ok).toBe(false);
    }
    const result = choose(search, ["card_found", "card_second"]);
    expectSearchReceipt(result, search.stateVersion, 1, "offered", [351, 668]);
    expect(result.runner.stack).toContain("copy");
    expect(result.runner.grip).toEqual(
      expect.arrayContaining(["found", "second", "already"]),
    );
    expect(result.pendingChoice!.options.map((o) => o.value).sort()).toEqual([
      "found",
      "second",
    ]);
    expect(result.pendingChoice!.maxSelections).toBe(1);
    for (const side of ["runner", "corp"] as const) {
      const p = getPlayerView(result, side).publicEvents.at(-1)!.publicPayload;
      expect(p).toMatchObject({
        publicRevealDefinitionIds: "351,668",
        movedCardCount: 2,
        shufflePerformed: true,
      });
    }
    const end = choose(
      result,
      mode === "decline" ? [] : [installOption(result, mode)],
    );
    expectSearchReceipt(end, search.stateVersion, 2, mode === "decline" ? "declined" : "installed", [351, 668]);
    expect(end.runner.credits).toBe(
      mode === "found" ? 0 : mode === "second" ? 2 : 4,
    );
    expect(end.runner.clicks).toBe(0);
    expect(end.pendingChoice).toBeUndefined();
    expect(end.pendingRunnerDrawInstall).toBeUndefined();
    for (const id of ["already", "found", "second"])
      expect(end.runner.grip.includes(id)).toBe(id !== mode);
    expect(end.randomCounter).toBe(result.randomCounter);
    assertReplay(initial, end);
  },
);
it("offers only affordable finds and completes the search before Pico inspects", () => {
  const initial = fixture(2);
  add(initial, 1236, "pico", "stack");
  const search = play(initial);
  const result = choose(search, ["card_pico", "card_found"]);
  expectSearchReceipt(result, search.stateVersion, 1, "offered", [1236, 351]);
  expect(result.pendingChoice!.options.map((o) => o.value)).toEqual(["pico"]);
  const next = choose(result, [installOption(result, "pico")]);
  expect(next.pendingChoice!.stackInspectionChronicle).toEqual({ originStateVersion: next.stateVersion, startId: CHRONICLE_DYNAMIC_START_BASE, step: 0 });
  expectSearchReceipt(next, search.stateVersion, 2, "installed", [1236, 351]);
  for (const side of ["corp","runner"] as const) {
    const events=getPlayerView(next,side).publicEvents;
    const event=events.at(-1)!;
    const claims=event.publicPayload.chronicleParts!;
    expect(claims.map(p=>p.startId)).toEqual([7,CHRONICLE_DYNAMIC_START_BASE]);
    const inspection=claims.find(p=>p.receipt.kind==="stackInspection")!;
    expect(readStackInspectionReceipt(event,inspection)).toMatchObject({phase:"opened"});
    const plan=projectChronicleSequences(events);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.byEventId.get(event.eventId)?.map(step=>step.part.startId)).toEqual([7,CHRONICLE_DYNAMIC_START_BASE]);
  }
  expect(next.runner.grip).toContain("found");
  expect(next.pendingChoice?.source).toMatch(
    /^p3_37.look_top_stack_take_matching:/,
  );
  expect(next.runner.credits).toBe(
    result.runner.credits - pico.engine.characteristics.numeric.installCost,
  );
  assertReplay(initial, next);
});
