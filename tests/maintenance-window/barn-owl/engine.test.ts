import { localizedCardText } from "../../fixtures/card-localizations";
import { expect, it } from "vitest";
import {
  applyAction,
  CARD_DEFINITIONS_BY_ID,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { finalizeCardSpec } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c58_barn_owl.card-spec";
import {
  BARN_OWL,
  apply,
  offer,
  choose,
  fixture,
  breakIndexes,
  continueEncounter,
  resolveTrace,
  assertReplay,
} from "./fixture";

it("registers the localized Common with its printed rez cost and subroutines", () => {
  expect(() => finalizeCardSpec(cardSpec)).not.toThrow();
  const view = getPublicCardView(BARN_OWL)!;
  expect(view.localizations).toMatchObject({
    de: localizedCardText,
    en: localizedCardText,
    fr: localizedCardText,
  });
  expect(view.localizations!.de).toMatchObject({
    title: "Schleiereule",
    flavorText: cardSpec.text.localizations.de.flavorText,
    rulesText: cardSpec.text.localizations.de.rulesText,
  });
  expect(view.localizations!.en).toMatchObject({
    title: "Barn Owl",
    flavorText: cardSpec.text.flavorText,
    rulesText: cardSpec.text.rulesText,
  });
  for (const text of Object.values(view.localizations!))
    expect(text.subtitle).toBeUndefined();
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c58",
    collectorNumber: "MW-C58",
    rarity: "common",
  });
  expect(CARD_DEFINITIONS_BY_ID[BARN_OWL]).toMatchObject({
    rezCost: 4,
    strength: 3,
    subtypes: ["sentry", "bloodhound"],
    subroutines: [
      { type: "initiate_trace", traceLimit: 4 },
      { type: "end_the_run" },
    ],
  });
});

it("revalidates the native four-credit rez", () => {
  const f = fixture();
  expect(f.state.corp.credits).toBe(f.beforeRez.corp.credits - 4);
  expect(
    getPlayerView(f.installed, "runner").servers.find((s) => s.id === "hq")!
      .ice[0]!.known,
  ).toBe(false);
  const state = f.beforeRez;
  const rez = offer(state, "corp", "rez_ice", (a) => a.source === f.source);
  for (const [side, version] of [
    ["runner", state.stateVersion],
    ["corp", state.stateVersion - 1],
  ] as const) {
    const hash = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: rez.actionId,
        clientKnownStateVersion: version,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  state.corp.credits = 3;
  const hash = hashState(state);
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "rez_ice" && a.source === f.source,
    ),
  ).toBe(false);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: rez.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(hash);
  state.corp.credits = 4;
  const exact = structuredClone(state);
  const rezzed = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === f.source),
  );
  expect(rezzed.corp.credits).toBe(0);
  expect(rezzed.cardInstances[f.source]!.rezzed).toBe(true);
  assertReplay(exact, rezzed);
  assertReplay(f.before, f.state);
});

it.each([
  { broken: [], trace: true, end: true },
  { broken: [0], trace: false, end: true },
  { broken: [1], trace: true, end: false },
  { broken: [0, 1], trace: false, end: false },
])(
  "resolves separately broken subroutines $broken in printed order",
  ({ broken, trace, end }) => {
    const f = fixture({ breaker: true });
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    let state = breakIndexes(f.state, broken);
    expect(state.runner.credits).toBe(
      f.state.runner.credits - (broken.length ? 2 + 2 * broken.length : 0),
    );
    state = continueEncounter(state);
    expect(!!state.trace).toBe(trace);
    if (trace) {
      expect(state.trace).toMatchObject({ traceLimit: 4, status: "corp_bid" });
      for (const side of ["corp", "runner"] as const)
        expect(
          getPlayerView(state, side).publicEvents.at(-1)?.publicPayload
            .resolvedEffects,
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "resolve_subroutine",
              sourceDefinitionId: BARN_OWL,
              subroutineIndex: 0,
              subroutineType: "initiate_trace",
              traceLimit: 4,
            }),
          ]),
        );
      expect(state.run).toBeDefined();
      expect(state.pendingChoice?.side).toBe("corp");
      expect(getLegalActions(state, "runner")).toEqual([]);
      state = choose(state, "bid_0");
      expect(state.run).toBeDefined();
      expect(state.runner.tags).toBe(f.state.runner.tags);
      expect(state.pendingChoice?.side).toBe("runner");
      state = choose(state, "bid_0");
      expect(state.runner.tags).toBe(f.state.runner.tags + 1);
      expect(state.run).toBeDefined();
      expect(state.trace).toBeUndefined();
      state = continueEncounter(state);
    }
    expect(!!state.run).toBe(!end);
    expect(state.runner.tags).toBe(f.state.runner.tags + (trace ? 1 : 0));
    assertReplay(f.before, state);
  },
);

it.each([
  { profile: "modern_open", runnerBid: 4, tags: 0 },
  { profile: "classic_blind", runnerBid: 0, tags: 0 },
  { profile: "classic_blind_corp_ties", runnerBid: 0, tags: 1 },
] as const)(
  "uses $profile ties and still ends the run independently",
  ({ profile, runnerBid, tags }) => {
    const f = fixture({ profile });
    let state = continueEncounter(f.state);
    const credits = state.runner.credits;
    state = choose(state, "bid_0");
    if (profile !== "modern_open") {
      const view = getPlayerView(state, "runner");
      expect(view.trace).not.toHaveProperty("corpBid");
      expect(view.trace).not.toHaveProperty("traceValue");
      expect(
        JSON.stringify(view.publicEvents.at(-1)?.publicPayload),
      ).not.toMatch(/corpBid|corpCreditBid|PaymentCommitment/);
    }
    state = choose(state, `bid_${runnerBid}`);
    expect(state.runner.credits).toBe(credits - runnerBid);
    expect(state.runner.tags).toBe(f.state.runner.tags + tags);
    expect(state.eventLog.at(-1)?.publicPayload.traceSuccessful).toBe(tags > 0);
    expect(state.run).toBeDefined();
    state = continueEncounter(state);
    expect(state.run).toBeUndefined();
    assertReplay(f.before, state);
  },
);

it.each([true, false])(
  "waits for ordinary tag prevention (avoid=%s), then preserves the independent stop",
  (avoid) => {
    const f = fixture({ prevention: true });
    let state = resolveTrace(continueEncounter(f.state));
    expect(state.pendingChoice?.source).toBe("v120.event_modification.avoid");
    expect(state.runner.tags).toBe(f.state.runner.tags);
    expect(state.run).toBeDefined();
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const option = state.pendingChoice!.options.find((o) =>
      o.id.includes(f.prevention!),
    )!;
    state = choose(state, avoid ? option.id : "pass");
    expect(state.runner.tags).toBe(f.state.runner.tags + (avoid ? 0 : 1));
    expect(state.runner.heap.includes(f.prevention!)).toBe(avoid);
    state = continueEncounter(state);
    expect(state.run).toBeUndefined();
    assertReplay(f.before, state);
  },
);

it("rejects forged, unaffordable, stale and wrong-side trace bids without mutation", () => {
  const f = fixture();
  const state = continueEncounter(f.state);
  const action = offer(state, "corp", "resolve_choice");
  const choice = state.pendingChoice!;
  expect(choice.options.some((o) => o.id === "bid_0")).toBe(true);
  for (const [side, version, choiceId, option] of [
    ["corp", state.stateVersion, choice.choiceId, "bid_5"],
    ["runner", state.stateVersion, choice.choiceId, "bid_0"],
    ["corp", state.stateVersion - 1, choice.choiceId, "bid_0"],
    ["corp", state.stateVersion, "foreign-choice", "bid_0"],
  ] as const) {
    const hash = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: version,
        selectedChoices: { choiceId, selectedOptionIds: [option] },
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
});
