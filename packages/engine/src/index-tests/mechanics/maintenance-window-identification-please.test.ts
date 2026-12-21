import { localizedCardText } from "../../../../../tests/fixtures/card-localizations";
import { expect, it } from "vitest";
import { createRuntimeCardSnapshot } from "../../../../catalog/src/index";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import { openSuccessfulRunTagToll } from "../../game/run/successful-run-tag-toll";
import { getPublicCardView } from "../../../../cards/src/server/index";
import {
  fixture,
  run,
  choose,
  apply,
  offer,
  assertReplay,
  finishRun,
  IDENTIFICATION,
} from "../../../../../tests/maintenance-window/identification-please/fixture";

it("binds the approved localized card and normal discovery", () => {
  const card = getPublicCardView(IDENTIFICATION)!;
  expect(card.localizations?.de.title).toBe("Bitte ausweisen");
  expect(card.localizations?.en.title).toBe("Identification, Please");
  expect(card.localizations).toMatchObject({
    de: localizedCardText,
    en: localizedCardText,
    fr: localizedCardText,
  });
  const entry = createRuntimeCardSnapshot({
    excludedSetIds: ["testset"],
  }).cards.find((c) => c.catalogCardId === IDENTIFICATION);
  expect(entry).toMatchObject({
    catalogCardId: IDENTIFICATION,
    setId: "maintenance-window",
    statuses: {
      playable: true,
      human_playable: true,
      ai_supported: true,
      deck_legal: true,
      format_legal: true,
      blocked: false,
    },
  });
});
it.each(["hq", "rd", "new_remote"] as const)(
  "resolves a local success before access on %s without ICE",
  (fort) => {
    const f = fixture(2, 1, fort),
      before = f.state;
    let state = run(f);
    expect(state.run?.successful).toBe(true);
    expect(state.run?.breach).toBeUndefined();
    expect(state.pendingChoice?.source).toBe("successful_run.tag_toll");
    expect(
      getPlayerView(state, "runner").pendingChoice?.sourceCardDefinitionId,
    ).toBe(IDENTIFICATION);
    state = choose(state, "pay");
    expect(state.runner.credits).toBe(0);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.runner.tags).toBe(0);
    expect(state.run?.breach).toBeDefined();
    assertReplay(before, state);
  },
);
it.each(["pay", "take_tag"])(
  "allows R&D Mole after the successful-run toll (%s) before the breach",
  (option) => {
    const f = fixture(6, 1, "rd", true, true, 205);
    const toll = run(f);
    expect(toll.pendingChoice?.source).toBe("successful_run.tag_toll");
    let state = choose(toll, option);
    const mole = offer(
      state,
      "runner",
      (a) => a.payload?.cardImplementationAbilityTiming === "access_start",
    );
    expect(state.run?.breach).toBeUndefined();
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain("R&D Mole");
    state = apply(state, mole);
    expect(state.runner.tags).toBe(option === "pay" ? 0 : 1);
    expect(state.runner.credits).toBe(option === "pay" ? 0 : 2);
    expect(state.runner.heap).toContain(mole.source);
    expect(state.corp.rd).toEqual(f.state.corp.rd);
    expect(state.run?.breach).toBeUndefined();
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    expect(state.run?.breach?.queue.filter((entry) => entry.zone === "rd"))
      .toHaveLength(3);
    assertReplay(f.state, state);
  },
);
it.each([0, 1, 2])(
  "allows the tag at %s credits and only offers a complete payment",
  (credits) => {
    const f = fixture(credits);
    f.state.runner.tags = 1;
    let state = run(f);
    expect(state.pendingChoice!.options.map((o) => o.id)).toEqual(
      credits < 2 ? ["take_tag"] : ["pay", "take_tag"],
    );
    state = choose(state, "take_tag");
    expect(state.runner.tags).toBe(2);
    expect(state.runner.credits).toBe(credits);
    expect(state.run?.breach).toBeDefined();
    assertReplay(f.state, state);
  },
);
it.each([3, 4])(
  "rechecks separate copies after each payment (%s credits)",
  (credits) => {
    const f = fixture(credits, 2);
    let state = choose(run(f), "pay");
    expect(state.runner.credits).toBe(credits - 2);
    expect(state.run?.breach).toBeUndefined();
    expect(state.pendingChoice!.options.map((o) => o.id)).toEqual(
      credits === 3 ? ["take_tag"] : ["pay", "take_tag"],
    );
    state = choose(state, credits === 3 ? "take_tag" : "pay");
    expect(state.runner.credits).toBe(credits === 3 ? 1 : 0);
    expect(state.runner.tags).toBe(credits === 3 ? 1 : 0);
    expect(state.run?.breach).toBeDefined();
    assertReplay(f.state, state);
  },
);
it.each(["remove_1", "remove_0"] as const)(
  "settles the actual Toll tag before the independent R22 choice (%s)",
  (option) => {
    const f = fixture(5, 1, "rd", true);
    let state = choose(run(f), "take_tag");
    expect(state.runner.tags).toBe(1);
    expect(state.pendingAddTagContinuation).toMatchObject({
      kind: "successful_run_tag_toll", receivedTags: 1,
    });
    expect(state.imminentEvent).toBeUndefined();
    expect(state.eventModificationWindow).toBeUndefined();
    expect(state.pendingChoice?.source).toBe("runner.post_tag_receipt_remove_one");
    state = choose(state, option);
    expect(state.runner.tags).toBe(option === "remove_1" ? 0 : 1);
    expect(state.runner.credits).toBe(5);
    expect(state.pendingAddTagContinuation).toBeUndefined();
    expect(state.pendingRunTagReceiptRemoval).toBeUndefined();
    expect(state.runner.grip).toEqual(f.state.runner.grip);
    expect(state.runner.heap.some((id) => state.cardInstances[id]!.definitionId === 678)).toBe(option === "remove_1");
    expect(state.run?.breach).toBeDefined();
    for (const side of ["corp", "runner"] as const)
      expect(getPlayerView(state, side).publicEvents.at(-1)?.publicPayload).toMatchObject({
        tagTollStatus: "tag", tagTollTagsAdded: 1,
        runTagReceiptRemovalSourceDefinitionId: 678,
        runTagReceiptRemovalAccepted: option === "remove_1",
      });
    assertReplay(f.state, state);
  },
);
it("rejects stale, foreign and no-longer-funded choices atomically", () => {
  const state = run(fixture(2)),
    action = offer(state, "runner", (a) => a.type === "resolve_choice");
  const selectedChoices = {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: ["pay"],
  };
  for (const [side, version] of [
    ["corp", state.stateVersion],
    ["runner", state.stateVersion - 1],
  ] as const) {
    const before = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: version,
        selectedChoices,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
  }
  state.runner.credits = 1;
  const before = hashState(state);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(before);
});
it("ignores another fort, inactive sources and aborted runs; a later run triggers again", () => {
  expect(run(fixture(2), "hq").pendingChoice).toBeUndefined();
  expect(run(fixture(2, 1, "rd", false, false)).pendingChoice).toBeUndefined();
  const f = fixture(6);
  const abort = fixture(6);
  const ice = addRezzedCorpIceForTest(abort.state, 443, "rd", "tag_toll_abort");
  abort.state.cardInstances[ice]!.rezzed = false;
  abort.state.cardInstances[ice]!.faceup = false;
  let state = apply(
    abort.state,
    offer(
      abort.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  for (
    let n = 0;
    n < 4 &&
    !getLegalActions(state, "runner").some((a) => a.type === "jack_out");
    n++
  )
    state = apply(
      state,
      offer(
        state,
        state.activeSide,
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      ),
    );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "jack_out"),
  );
  expect(state.run).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.credits).toBe(6);
  assertReplay(abort.state, state);
  state = finishRun(choose(run(f), "pay"));
  expect(run({ ...f, state }).pendingChoice?.source).toBe(
    "successful_run.tag_toll",
  );
});
it("pays with unrestricted run credits and does not repeat for multiaccess or refund after trash", () => {
  const f = fixture(0, 1, "new_remote");
  f.state.corp.badPublicity = 2;
  const before = structuredClone(f.state);
  let state = run(f);
  for (let n = 0; n < 8 && !state.pendingChoice; n++)
    state = apply(
      state,
      offer(
        state,
        state.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  state = choose(state, "pay");
  expect(state.runner.credits).toBe(0);
  expect(state.run!.badPublicityCredits).toBe(0);
  assertReplay(before, state);
  const multi = fixture(5);
  state = apply(
    multi.state,
    offer(
      multi.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  state.run!.accessCount = 3;
  const multiBefore = structuredClone(state);
  for (let n = 0; n < 8 && !state.pendingChoice; n++)
    state = apply(
      state,
      offer(
        state,
        state.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  state = choose(state, "pay");
  expect(state.run!.breach!.queue.length).toBe(4);
  state = finishRun(state);
  expect(
    state.eventLog.filter((event) => event.publicPayload.runBecameSuccessful),
  ).toHaveLength(1);
  expect(state.runner.credits).toBe(3);
  assertReplay(multiBefore, state);
  const trash = fixture(5, 1, "new_remote");
  state = choose(run(trash), "pay");
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  expect(state.corp.archives).toContain(trash.sources[0]);
  expect(state.runner.credits).toBe(0);
  assertReplay(trash.state, state);
});

it.each([
  [0, 3],
  [3, 2],
] as const)(
  "preserves independent generic price/tag parameters %s/%s through payment and prevention",
  (creditCost, tags) => {
    for (const decision of ["pay", "take_tag"]) {
      const f = fixture(5, 1, "rd", true, true, 373),
        captured = run(f);
      // Explicit generic-owner fixture: vary the serialized triggered obligation,
      // leaving the real card registry and its approved values unchanged.
      const toll = captured.run!.successfulRunTagTolls![0]!;
      toll.creditCost = creditCost;
      toll.tags = tags;
      delete captured.pendingChoice;
      openSuccessfulRunTagToll(captured);
      captured.pendingChoice!.stateVersion = captured.stateVersion;
      const before = structuredClone(captured);
      let state = choose(captured, decision);
      if (decision === "take_tag") {
        const o = state.pendingChoice!.options.find((o) =>
          o.id.startsWith("card_implementation_avoid_tag_"),
        )!;
        state = choose(state, o.id);
      }
      expect(state.runner.credits).toBe(
        decision === "pay" ? 5 - creditCost : 5,
      );
      expect(state.runner.tags).toBe(decision === "pay" ? 0 : tags - 1);
      expect(state.run?.breach).toBeDefined();
      assertReplay(before, state);
    }
  },
);
it("resumes a real cost-support window before committing the full payment", () => {
  const f = fixture(1, 1, "rd", true, true, 191);
  const before = structuredClone(f.state);
  let state = choose(run(f), "pay");
  expect(state.runnerCostPenaltySupportWindow).toBeDefined();
  expect(state.run?.breach).toBeUndefined();
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "activated_card_ability"),
  );
  state = choose(state, "pay");
  expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(state.runner.credits).toBe(2);
  expect(state.runner.tags).toBe(0);
  expect(state.run?.breach).toBeDefined();
  assertReplay(before, state);
});
it("keeps unrevealed access identities private while waiting for the Runner", () => {
  const f = fixture(2),
    top = f.state.corp.rd[0]!,
    state = run(f);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(state, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      tagTollOpenedDefinitionId: IDENTIFICATION,
      tagTollCreditCost: 2,
      tagTollTagAmount: 1,
    });
    expect(JSON.stringify(event)).not.toContain(top);
  }
});
