import { removeFromAllZones } from "../../game/state/zone-mutation";
import { corpRunRootRezWindowKey } from "../../game/run/run-rez-window";
import {
  pavitJennyPosition,
  pavitJennyPassageFixture,
  pavitRez,
} from "../../test-fixtures/pavit-new-passage";
import {
  prepareIceReserve,
  deployIceReserve,
} from "../../test-fixtures/ice-reserve-fixture";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  createGameAfterSetup,
  applyAction,
} from "../../index";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  applyChoices,
  putCorpRootInRemote,
  putCorpIceOnServer,
  moveCorpCardToHq,
  keepOnlyCorpHqCards,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
  installRunnerProgramForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const fort = (s: GameState) => s.corp.servers.find((s) => s.id === "r1")!;
const rez = (p: string) => (a: LegalAction) =>
  a.type === "rez_card" && a.source === p;
function checkpoint(s: GameState, p: string) {
  for (let n = 0; n < 16; n++) {
    if (
      s.run?.position.kind === "server" &&
      s.timingPoint === "run.movement_rez_window" &&
      getLegalActions(s, "corp").some(rez(p))
    )
      return s;
    if (s.run?.position.kind === "ice")
      expect(getLegalActions(s, "corp").some(rez(p))).toBe(false);
    const a = getLegalActions(s, s.activeSide).find((a) =>
      ["decline_rez", "continue_run"].includes(a.type),
    );
    if (!a) throw Error("no_pass:" + s.timingPoint);
    s = apply(s, s.activeSide, (x) => x.actionId === a.actionId);
  }
  throw Error("no_actual_window");
}
function replay(i: GameState, s: GameState) {
  const r = replayEvents(i, s.eventLog.slice(i.eventLog.length));
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(s));
  expect(r.state.randomDrawRecords).toEqual(s.randomDrawRecords);
  for (const side of ["corp", "runner"] as const) {
    const { publicEvents: a, ...av } = getPlayerView(r.state, side),
      { publicEvents: b, ...bv } = getPlayerView(s, side);
    expect(av).toEqual(bv);
    expect(a.filter((e) => e.stateVersionAfter > i.stateVersion)).toEqual(
      b.filter((e) => e.stateVersionAfter > i.stateVersion),
    );
  }
}
function setup(withIce: boolean, swap: boolean, jenny = false) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `p31-pavit-${withIce}-${swap}-${jenny}`,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[127, 576, 571, 457, 449, 606, 594].map((id) => ({
            id,
            quantity: 1,
          })),
        ],
      },
    }),
  );
  const p = putCorpRootInRemote(state, 127);
  const omni = swap ? putCorpRootInRemote(state, 576) : undefined;
  if (omni) {
    state.cardInstances[omni]!.rezzed = true;
    state.cardInstances[omni]!.faceup = true;
  }
  const j = jenny ? putCorpRootInRemote(state, 571) : undefined;
  const old = withIce ? putCorpIceOnServer(state, "r1", 457) : undefined;
  const hqIce = moveCorpCardToHq(state, 449),
    asset = moveCorpCardToHq(state, 594),
    upgrade = moveCorpCardToHq(state, 606);
  keepOnlyCorpHqCards(state, [hqIce, asset, upgrade]);
  state.corp.credits = 12;
  return { state, p, omni, j, old, hqIce, asset, upgrade };
}
it.each([false, true])(
  "C – native declaration or actual last passage, protected=%s",
  (withIce) => {
    const f = setup(withIce, false),
      initial = structuredClone(f.state);
    const declared = apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    if (!withIce) {
      expect(declared.run?.unprotectedDeclarationServerId).toBe("r1");
      expect(
        apply(declared, "runner", (a) => a.type === "jack_out").run,
      ).toBeUndefined();
    } else expect(declared.run?.unprotectedDeclarationServerId).toBeUndefined();
    let window = checkpoint(declared, f.p);
    expect(window.run?.lastPassedIceId).toBe(withIce ? f.old : undefined);
    expect(
      getLegalActions(window, "corp").some((a) => a.type === "install_card"),
    ).toBe(false);
    const before = window.corp.credits;
    const declined = apply(window, "corp", (a) => a.type === "decline_rez");
    expect(declined.cardInstances[f.p]!.rezzed).toBe(false);
    expect(declined.corp.credits).toBe(before);
    window = apply(window, "corp", rez(f.p));
    expect(window.corp.credits).toBe(before - 2);
    expect(window.pendingChoice?.side).toBe("corp");
    expect(getPlayerView(window, "runner").pendingChoice).toBeUndefined();
    const done = applyChoices(window, "corp", [`card_${f.asset}`]);
    expect(fort(done).root).toEqual([f.asset]);
    expect(done.corp.hq).toContain(f.p);
    expect(fort(done).ice).toEqual(withIce ? [f.old] : []);
    replay(initial, done);
  },
);
it("C – actual HQ swap of already passed unrezzed layer in movement window", () => {
  const f = setup(true, true),
    initial = structuredClone(f.state);
  const begun = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  let state = checkpoint(begun, f.p);
  expect(state.run?.lastPassedIceId).toBe(f.old);
  const actualPassage = structuredClone(state.run?.lastIcePassage);
  expect(fort(state).ice).toEqual([f.old]);
  expect(state.cardInstances[f.old!]!.rezzed).toBe(false);
  const offer = getLegalActions(state, "corp").find(
    (a) =>
      a.source === f.omni && a.payload?.v1918UpgradeAbility === "hq_ice_swap",
  )!;
  expect(offer).toBeDefined();
  const credits = state.corp.credits;
  state = apply(state, "corp", (a) => a.actionId === offer.actionId);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  state = applyChoice(state, "corp", `card_${f.hqIce}`);
  expect(fort(state).ice).toEqual([f.hqIce]);
  expect(state.corp.hq).toContain(f.old);
  expect(state.corp.credits).toBe(credits);
  expect(state.run?.position.kind).toBe("server");
  expect(state.cardInstances[f.hqIce]!.rezzed).toBe(false);
  expect(state.run?.lastPassedIceId).toBe(f.old);
  expect(state.run?.lastIcePassage).toEqual(actualPassage);
  // This is a replacement of a passed slot, not the installation of an extra layer.
  expect(getLegalActions(state, "corp").some(rez(f.p))).toBe(true);
  state = apply(state, "corp", rez(f.p));
  expect(state.corp.credits).toBe(credits - 2);
  const done = state.pendingChoice
    ? applyChoices(state, "corp", [`card_${f.asset}`, `card_${f.upgrade}`])
    : state;
  expect(fort(done).root).toEqual(expect.arrayContaining([f.asset, f.upgrade]));
  expect(fort(done).ice).toEqual([f.hqIce]);
  expect(done.corp.hq).toEqual(expect.arrayContaining([f.p, f.omni]));
  replay(initial, done);
  console.log(
    JSON.stringify({
      swappedAfterPass: true,
      payment: 2,
      old: f.old,
      new: f.hqIce,
      finalRunPosition: done.run?.position,
      hash: hashState(done),
    }),
  );
});
it("C – Jenny inserts an extra ICE only after the root window is passed, reopens approach", () => {
  const f = setup(true, false, true),
    initial = structuredClone(f.state);
  let state = checkpoint(
    apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
    f.p,
  );
  const firstPass = state.run?.lastPassedIceId;
  state = apply(state, "corp", rez(f.j!));
  // The movement root window must still allow Pavit; no newly installed layer yet.
  expect(fort(state).ice).toEqual([f.old]);
  expect(getLegalActions(state, "corp").some(rez(f.p))).toBe(true);
  state = apply(state, "corp", (a) => a.type === "decline_rez");
  expect(state.pendingChoice?.side).toBe("corp");
  const o = state.pendingChoice!.options.find(
    (o) =>
      o.value === f.hqIce ||
      o.id === `ice_${f.hqIce}` ||
      o.id === `card_${f.hqIce}`,
  )!;
  expect(o).toBeDefined();
  const before = state.corp.credits;
  state = applyChoice(state, "corp", o.id);
  expect(fort(state).ice).toContain(f.hqIce);
  expect(fort(state).ice).toHaveLength(2);
  expect(state.corp.credits).toBe(before - 1);
  expect(state.run?.position.kind).toBe("ice");
  expect(state.run?.approachedIceId).toBe(f.hqIce);
  expect(getLegalActions(state, "corp").some(rez(f.p))).toBe(false);
  const afterInstall = structuredClone(state);
  const states = [
    {
      timing: state.timingPoint,
      position: state.run?.position,
      passed: state.run?.lastPassedIceId,
    },
  ];
  let jackOutObserved = false;
  for (
    let n = 0;
    n < 12 && state.run && state.timingPoint !== "access.resolve_card";
    n++
  ) {
    const actions = getLegalActions(state, state.activeSide);
    if (actions.some((a) => a.type === "jack_out")) {
      jackOutObserved = true;
      expect(
        apply(state, state.activeSide, (a) => a.type === "jack_out").run,
      ).toBeUndefined();
    }
    // Capture the first actual Pavit offer, if any, rather than invent a new root window.
    if (getLegalActions(state, "corp").some(rez(f.p))) break;
    const a = actions.find((a) =>
      ["decline_rez", "continue_run"].includes(a.type),
    );
    if (!a) throw Error("no_pass_after_jenny:" + state.timingPoint);
    state = apply(state, state.activeSide, (x) => x.actionId === a.actionId);
    states.push({
      timing: state.timingPoint,
      position: state.run?.position,
      passed: state.run?.lastPassedIceId,
    });
  }
  const offered = getLegalActions(state, "corp").some(rez(f.p));
  expect(fort(state).ice[0]).toBe(f.hqIce);
  expect(state.corp.credits).toBeGreaterThanOrEqual(2);
  expect(state.corp.hq).toEqual(expect.arrayContaining([f.asset, f.upgrade]));
  expect(state.cardInstances[f.p]!.rezzed).toBe(false);
  console.log(
    JSON.stringify({
      case: "Jenny actual new ICE passage",
      firstPass,
      afterInstallPhase: afterInstall.timingPoint,
      states,
      offered,
      jackOutObserved,
      events: state.eventLog
        .slice(afterInstall.eventLog.length)
        .map((e) => ({ type: e.type, payload: e.publicPayload })),
      finalHash: hashState(state),
    }),
  );
  expect(state.run?.lastPassedIceId).toBe(f.hqIce);
  expect(state.run?.lastPassedIceId).not.toBe(firstPass);
  expect(jackOutObserved).toBe(true);
  expect(offered).toBe(true);
  replay(initial, state);
});
it.each(["foreign", "poor"] as const)("C native non-offer for %s", (mode) => {
  const f = setup(false, false);
  if (mode === "poor") f.state.corp.credits = 1;
  const initial = structuredClone(f.state);
  let s = apply(
    initial,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.payload?.serverId === (mode === "foreign" ? "hq" : "r1"),
  );
  for (
    let i = 0;
    i < 12 && s.run && s.timingPoint !== "access.resolve_card";
    i++
  ) {
    expect(getLegalActions(s, "corp").some(rez(f.p))).toBe(false);
    const a = getLegalActions(s, s.activeSide).find((a) =>
      ["decline_rez", "continue_run"].includes(a.type),
    );
    if (!a) throw Error("no_pass:" + s.timingPoint);
    s = apply(s, s.activeSide, (x) => x.actionId === a.actionId);
  }
  expect(s.timingPoint).toBe("access.resolve_card");
  expect(getLegalActions(s, "corp").some(rez(f.p))).toBe(false);
  expect(s.cardInstances[f.p]!.rezzed).toBe(false);
  expect(s.corp.credits).toBe(initial.corp.credits);
  replay(initial, s);
});

it("binds the renewed native window to payment, a private replacement choice, and a second pass", () => {
  const f = pavitJennyPassageFixture();
  const {
    initial,
    firstWindow,
    firstDecline,
    inserted,
    secondPass,
    secondWindow,
  } = f;
  const firstOffer = getLegalActions(firstWindow, "corp").find(pavitRez(f.p))!;
  expect(firstOffer).toBeDefined();
  expect(firstDecline.run?.rootRezWindowPassedKeys).toContain(
    corpRunRootRezWindowKey(firstWindow.run!),
  );
  expect(inserted.run?.rootRezWindowPassedKeys).toEqual(
    firstDecline.run?.rootRezWindowPassedKeys,
  );
  expect(inserted.run?.lastIcePassage).toEqual(firstWindow.run?.lastIcePassage);
  expect(inserted.corp.credits).toBe(firstDecline.corp.credits - 1);
  expect(secondPass.run?.lastIcePassage).toMatchObject({
    iceId: f.hqIce,
    innermostServerId: "r1",
    passageNumber: firstWindow.run!.lastIcePassage!.passageNumber + 1,
  });
  expect(secondPass.run?.successfulRunInterventionUsedSourceIds).toContain(f.j);
  expect(secondWindow.timingPoint).toBe("run.movement_rez_window");
  expect(secondWindow.run?.rootRezWindowPassedKeys ?? []).not.toContain(
    corpRunRootRezWindowKey(secondWindow.run!),
  );
  const secondOffer = getLegalActions(secondWindow, "corp").find(
    pavitRez(f.p),
  )!;
  expect(secondOffer).toBeDefined();
  const before = structuredClone(secondWindow);
  const reject = applyAction(secondWindow, {
    matchId: secondWindow.matchId,
    side: "corp",
    actionId: firstOffer.actionId,
    clientKnownStateVersion: firstWindow.stateVersion,
  });
  expect(reject.ok).toBe(false);
  expect(reject.state).toEqual(before);
  expect(secondWindow).toEqual(before);
  const opened = apply(
    secondWindow,
    "corp",
    (a) => a.actionId === secondOffer.actionId,
  );
  expect(opened.corp.credits).toBe(secondWindow.corp.credits - 2);
  expect(opened.cardInstances[f.p]!.rezzed).toBe(true);
  expect(opened.pendingChoice?.options.map((o) => o.value)).toEqual(
    expect.arrayContaining([f.asset, f.upgrade, f.alternate]),
  );
  expect(opened.pendingChoice?.minSelections).toBe(2);
  expect(opened.pendingChoice?.maxSelections).toBe(2);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  const choiceAction = getLegalActions(opened, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const choiceBefore = structuredClone(opened);
  const invalid = applyAction(opened, {
    matchId: opened.matchId,
    side: "corp",
    actionId: choiceAction.actionId,
    clientKnownStateVersion: opened.stateVersion,
    selectedChoices: {
      choiceId: opened.pendingChoice!.choiceId,
      selectedOptionIds: [`card_${f.asset}`, `card_${f.alternate}`],
    },
  });
  expect(invalid.ok).toBe(false);
  expect(invalid.state).toEqual(choiceBefore);
  expect(opened).toEqual(choiceBefore);
  for (const selected of [
    [f.asset, f.upgrade],
    [f.alternate, f.upgrade],
  ]) {
    const done = applyChoices(
      opened,
      "corp",
      selected.map((id) => `card_${id}`),
    );
    expect(fort(done).root).toEqual(expect.arrayContaining(selected));
    expect(fort(done).root).toHaveLength(2);
    expect(done.corp.hq).toEqual(expect.arrayContaining([f.p, f.j]));
    expect(fort(done).ice).toEqual([f.hqIce, f.old]);
    expect(done.corp.credits).toBe(opened.corp.credits);
    for (const stage of [opened, done]) {
      const runner = getPlayerView(stage, "runner");
      const event = stage.eventLog.at(-1)!.publicPayload;
      expect(event).not.toHaveProperty("hqCandidateCount");
      for (const id of [f.asset, f.upgrade, f.alternate]) {
        expect(JSON.stringify(runner)).not.toContain(JSON.stringify(id));
        expect(JSON.stringify(event)).not.toContain(JSON.stringify(id));
      }
      expect(
        JSON.parse(JSON.stringify(getPlayerView(stage, "runner"))),
      ).toEqual(JSON.parse(JSON.stringify(runner)));
    }
    replay(initial, done);
  }
  const declined = apply(secondWindow, "corp", (a) => a.type === "decline_rez");
  expect(declined.timingPoint).toBe("access.resolve_card");
  expect(declined.corp.credits).toBe(secondWindow.corp.credits);
  expect(declined.run?.lastIcePassage).toEqual(secondPass.run?.lastIcePassage);
  expect(declined.run?.rootRezWindowPassedKeys).toContain(
    corpRunRootRezWindowKey(secondWindow.run!),
  );
  expect(getLegalActions(declined, "corp").some(pavitRez(f.p))).toBe(false);
  expect(declined.cardInstances[f.p]!.rezzed).toBe(false);
  replay(initial, declined);
  const aborted = apply(secondPass, "runner", (a) => a.type === "jack_out");
  expect(aborted.run).toBeUndefined();
  expect(aborted.corp.credits).toBe(secondPass.corp.credits);
  replay(initial, aborted);
  console.log(
    JSON.stringify({
      case: "renewed root rez and access branches",
      first: firstWindow.run?.lastIcePassage,
      second: secondPass.run?.lastIcePassage,
      rez: opened.eventLog.at(-1)?.publicPayload,
      declined: declined.eventLog.at(-1)?.publicPayload,
    }),
  );
});

it("Service Bay's actual installed spare part grants a new last-ICE window", () => {
  const state = apply(
    createGameAfterSetup({
      seed: "u57-service-bay",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[1229, 127, 491, 457, 594, 606, 588].map((id) => ({
            id,
            quantity: 1,
          })),
        ],
      },
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = 40;
  state.corp.clicks = 12;
  const source = moveCorpCardToHq(state, 1229),
    target = moveCorpCardToHq(state, 491);
  removeFromAllZones(state, target);
  state.corp.archives.unshift(target);
  Object.assign(state.cardInstances[target]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  const f = { source, target };
  const p = putCorpRootInRemote(state, 127);
  const old = putCorpIceOnServer(state, "r1", 457);
  const asset = moveCorpCardToHq(state, 594),
    upgrade = moveCorpCardToHq(state, 606),
    alternate = moveCorpCardToHq(state, 588);
  keepOnlyCorpHqCards(state, [source, asset, upgrade, alternate]);
  const initial = structuredClone(state);
  let s = prepareIceReserve(initial, f.source, f.target, "r1");
  // Only the prepared board is synthetic; spare-part selection, install and passage are actual actions.
  s = toRunnerTurnFromCorpMain(s);
  const first = checkpoint(
    apply(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
    p,
  );
  expect(first.run?.lastIcePassage?.iceId).toBe(old);
  s = apply(first, "corp", (a) => a.type === "decline_rez");
  expect(s.pendingChoice?.presentationKey).toBe("ice_reserve");
  const before = s.corp.credits;
  s = deployIceReserve(s, f.target);
  expect(fort(s).ice).toEqual([f.target, old]);
  expect(s.corp.credits).toBe(before);
  expect(s.run?.approachedIceId).toBe(f.target);
  expect(getLegalActions(s, "corp").some(rez(p))).toBe(false);
  s = apply(s, "corp", (a) => a.type === "decline_rez");
  expect(s.run?.lastIcePassage?.innermostServerId).toBe("r1");
  expect(s.run?.lastIcePassage?.iceId).toBe(f.target);
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(getLegalActions(s, "corp").some(rez(p))).toBe(true);
  const paid = apply(s, "corp", rez(p));
  expect(paid.corp.credits).toBe(s.corp.credits - 2);
  expect(paid.pendingChoice).toBeDefined();
  const done = applyChoices(paid, "corp", [`card_${asset}`, `card_${upgrade}`]);
  expect(fort(done).root).toEqual(expect.arrayContaining([asset, upgrade]));
  expect(fort(done).ice).toEqual([f.target, old]);
  replay(initial, done);
});

it("Dr. Dreff's temporary encounter does not create an installed last-ICE opportunity", () => {
  const f = pavitJennyPosition(570, 473);
  const state = f.state;
  // Use a real native ETR ICE in HQ and a prepared installed Wizard.
  installRunnerProgramForTest(state, 285);
  const initial = structuredClone(state);
  let s = checkpoint(
    apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
    f.p,
  );
  const first = s.run?.lastIcePassage!;
  s = apply(s, "corp", rez(f.j));
  s = apply(s, "corp", (a) => a.type === "decline_rez");
  const o = s.pendingChoice!.options.find((o) => o.value === f.hqIce)!;
  expect(o).toBeDefined();
  const before = s.corp.credits;
  s = applyChoice(s, "corp", o.id);
  expect(s.run?.encounteredIceId).toBe(f.hqIce);
  expect(fort(s).ice).toEqual([f.old]);
  expect(s.corp.credits).toBe(before - 1);
  // The actual break is legal against Quandary using Wizard, then real encounter completion.
  s = apply(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
  );
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(s.run?.lastIcePassage).toMatchObject({
    iceId: f.hqIce,
    passageNumber: first.passageNumber + 1,
  });
  expect(s.run?.lastIcePassage?.innermostServerId).toBeUndefined();
  expect(s.corp.archives).toContain(f.hqIce);
  expect(fort(s).ice).toEqual([f.old]);
  expect(s.run?.rootRezWindowPassedKeys).toContain(
    corpRunRootRezWindowKey({
      ...s.run!,
      position: { kind: "server", serverId: "r1" },
    }),
  );
  s = apply(s, "runner", (a) => a.type === "continue_run");
  expect(s.timingPoint).toBe("access.resolve_card");
  expect(getLegalActions(s, "corp").some(rez(f.p))).toBe(false);
  replay(initial, s);
});

it("a second installed passage does not bypass the two-credit requirement", () => {
  const f = pavitJennyPassageFixture(3);
  expect(f.firstWindow.corp.credits).toBe(3);
  expect(getLegalActions(f.firstWindow, "corp").some(rez(f.p))).toBe(true);
  expect(f.secondPass.corp.credits).toBe(1);
  expect(f.secondPass.run?.lastIcePassage?.iceId).toBe(f.hqIce);
  expect(f.secondWindow.timingPoint).toBe("access.resolve_card");
  expect(getLegalActions(f.secondWindow, "corp").some(rez(f.p))).toBe(false);
  expect(f.secondWindow.cardInstances[f.p]!.rezzed).toBe(false);
  replay(f.initial, f.secondWindow);
});

it("private HQ alternative identities do not affect the public receipt", () => {
  const f = pavitJennyPassageFixture(),
    twin = pavitJennyPassageFixture(12, 599);
  const a = apply(f.secondWindow, "corp", rez(f.p)),
    b = apply(twin.secondWindow, "corp", rez(twin.p));
  expect(
    a.pendingChoice?.options.find((o) => o.value === f.alternate)?.label,
  ).not.toBe(
    b.pendingChoice?.options.find((o) => o.value === twin.alternate)?.label,
  );
  expect(a.eventLog.at(-1)?.publicPayload).toEqual(
    b.eventLog.at(-1)?.publicPayload,
  );
  const av = getPlayerView(a, "runner"),
    bv = getPlayerView(b, "runner");
  expect(av).toEqual(bv);
  const x = applyChoices(a, "corp", [`card_${f.asset}`, `card_${f.upgrade}`]),
    y = applyChoices(b, "corp", [`card_${twin.asset}`, `card_${twin.upgrade}`]);
  expect(getPlayerView(x, "runner")).toEqual(getPlayerView(y, "runner"));
  expect(x.eventLog.at(-1)?.publicPayload).toEqual(
    y.eventLog.at(-1)?.publicPayload,
  );
  replay(f.initial, x);
  replay(twin.initial, y);
});
