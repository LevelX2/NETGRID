import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  daemonInstall,
  pavitRun,
} from "../../test-fixtures/hosted-install-and-fort";
import { removeFromAllZones } from "../state/zone-mutation";

function checkReplay(
  before: ReturnType<typeof daemonInstall>["state"],
  after: typeof before,
) {
  expect(validateGameState(after).ok).toBe(true);
  const replay = replayEvents(
    before,
    JSON.parse(JSON.stringify(after.eventLog.slice(before.eventLog.length))),
  );
  if (!replay.ok) throw Error(JSON.stringify(replay.errors));
  expect(hashState(replay.state)).toBe(hashState(after));
}

it("preserves the selected ICE and subtype when a full Daemon must replace a guest", () => {
  const f = daemonInstall();
  let state = f.state;
  state.runner.clicks = 5;
  for (const id of [224, 226, 227]) {
    const guest = moveRunnerCardCopyToGrip(state, id);
    state = apply(
      state,
      "runner",
      (a) => a.source === guest && a.payload?.hostOnCardId === f.host,
    );
  }
  for (const id of [f.widow, f.morph]) {
    const offers = getLegalActions(state, "runner").filter(
      (a) => a.source === id && a.payload?.hostOnCardId === f.host,
    );
    expect(offers).toHaveLength(id === f.widow ? 2 : 3);
    for (const action of offers) {
      expect(action.payload?.runnerProgramTrashBeforeInstall).toBe(true);
      const pending = apply(
        state,
        "runner",
        (a) => a.actionId === action.actionId,
      );
      const after = applyChoices(pending, "runner", [
        pending.pendingChoice!.options[0]!.id,
      ]);
      expect(after.cardInstances[id]).toMatchObject({
        hostedOn: f.host,
        ...(id === f.widow
          ? { selectedCardId: action.payload?.selectedCardId }
          : { selectedSubtype: action.payload?.selectedSubtype }),
      });
      checkReplay(state, after);
    }
  }
});

it("binds a free Daemon slot to the actual installed ICE, including when ordinary MU is full", () => {
  const { state, host, widow, targets } = daemonInstall();
  state.runner.memoryLimit = state.runner.memoryUsed;
  const offers = getLegalActions(state, "runner").filter(
    (a) => a.source === widow && a.payload?.hostOnCardId === host,
  );
  expect(offers).toHaveLength(2);
  expect(new Set(offers.map((a) => a.actionId)).size).toBe(2);
  const runnerView = getPlayerView(state, "runner");
  const view = JSON.stringify([runnerView, buildMatchPlayerOffer(runnerView)]);
  expect(
    runnerView.legalActions.filter(
      (a) => a.source === widow && a.payload?.hostOnCardId === host,
    ),
  ).toHaveLength(2);
  for (const [index, target] of targets.entries()) {
    expect(view).not.toContain(JSON.stringify(target));
    expect(view).not.toContain("Fire Wall");
    const action = offers.find((a) => a.payload?.selectedCardId === target)!;
    expect(action.payload).toMatchObject({
      selectedTargetServerId: "rd",
      selectedTargetIcePosition: index + 1,
    });
    expect(action.costs).toEqual([{ clicks: 1, credits: 9 }]);
    const install = () =>
      apply(state, "runner", (a) => a.actionId === action.actionId);
    const after = install();
    expect(after.cardInstances[widow]).toMatchObject({
      hostedOn: host,
      selectedCardId: target,
    });
    expect(after.runner.memoryUsed).toBe(state.runner.memoryUsed);
    expect(after.runner.credits).toBe(state.runner.credits - 9);
    checkReplay(state, after);
    const lostHost = structuredClone(state);
    removeFromAllZones(lostHost, host);
    expect(
      applyAction(lostHost, {
        matchId: lostHost.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: lostHost.stateVersion,
      }).ok,
    ).toBe(false);
    const stale = structuredClone(state);
    removeFromAllZones(stale, target);
    const before = hashState(stale);
    expect(
      applyAction(stale, {
        matchId: stale.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: stale.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(stale)).toBe(before);
  }
});

it("quotes and executes a new hosted ICE binding on a granted free reinstall", () => {
  const { state, host, widow, targets } = daemonInstall();
  const installed = apply(
    state,
    "runner",
    (a) =>
      a.source === widow &&
      !a.payload?.hostOnCardId &&
      a.payload?.selectedCardId === targets[0],
  );
  const registration = moveRunnerCardCopyToGrip(installed, 1201);
  installed.runner.credits = 0;
  const offers = getLegalActions(installed, "runner").filter(
    (a) =>
      a.source === registration &&
      a.payload?.targetCardId === widow &&
      a.payload.hostOnCardId === host,
  );
  expect(offers).toHaveLength(2);
  const offer = offers.find((a) => a.payload?.selectedCardId === targets[1])!;
  expect(offer.runnerProgramSwapQuote?.installCredits).toBe(0);
  const after = apply(
    installed,
    "runner",
    (a) => a.actionId === offer.actionId,
  );
  expect(after.cardInstances[widow]).toMatchObject({
    hostedOn: host,
    selectedCardId: targets[1],
  });
  expect(after.runner.clicks).toBe(installed.runner.clicks - 1);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.tags).toBe(installed.runner.tags + 1);
  checkReplay(installed, after);
});

it("never offers a targetless Black Widow and binds all Morphing Tool subtypes to Afreet", () => {
  const { state, host, widow, morph } = daemonInstall(false);
  const actions = getLegalActions(state, "runner");
  expect(actions.filter((a) => a.source === widow)).toEqual([]);
  const offers = actions.filter(
    (a) => a.source === morph && a.payload?.hostOnCardId === host,
  );
  expect(offers.map((a) => a.payload?.selectedSubtype).sort()).toEqual([
    "code_gate",
    "sentry",
    "wall",
  ]);
  for (const action of offers) {
    const after = apply(state, "runner", (a) => a.actionId === action.actionId);
    expect(after.cardInstances[morph]).toMatchObject({
      hostedOn: host,
      selectedSubtype: action.payload?.selectedSubtype,
    });
    expect(after.runner.credits).toBe(state.runner.credits - 10);
  }
});

it("does not grant a declaration window to another fort or after removing ICE", () => {
  const { declared, pavit, ice } = pavitRun(true);
  expect(declared.run?.unprotectedDeclarationServerId).toBeUndefined();
  // Reach the same server position after losing the only ICE, without passing it.
  removeFromAllZones(declared, ice!);
  const run = declared.run!;
  delete run.approachedIceId;
  run.position = { kind: "server", serverId: "r1" };
  run.phase = "movement";
  declared.activeSide = "corp";
  declared.timingPoint = "run.movement_rez_window";
  expect(
    getLegalActions(declared, "corp").some((a) => a.source === pavit),
  ).toBe(false);
  const other = pavitRun();
  const window = apply(
    other.declared,
    "runner",
    (a) => a.type === "continue_run",
  );
  window.run!.unprotectedDeclarationServerId = "r2";
  expect(
    getLegalActions(window, "corp").some((a) => a.source === other.pavit),
  ).toBe(false);
});

it("allows Pavit on the declared unprotected remote and binds the private replacement to it", () => {
  const { declared, pavit, asset, upgrade } = pavitRun();
  expect(declared.timingPoint).toBe("run.jack_out_window");
  expect(
    apply(declared, "runner", (a) => a.type === "jack_out").run,
  ).toBeUndefined();
  const window = apply(declared, "runner", (a) => a.type === "continue_run");
  const rez = getLegalActions(window, "corp").find(
    (a) => a.type === "rez_card" && a.source === pavit,
  )!;
  expect(rez).toBeDefined();
  const choice = apply(window, "corp", (a) => a.actionId === rez.actionId);
  expect(choice.corp.credits).toBe(0);
  expect(choice.pendingChoice?.side).toBe("corp");
  const view = JSON.stringify(getPlayerView(choice, "runner"));
  for (const id of [asset, upgrade])
    expect(view).not.toContain(JSON.stringify(id));
  const resolve = () =>
    applyChoices(JSON.parse(JSON.stringify(choice)), "corp", ["card_" + asset]);
  const done = resolve();
  expect(done.corp.hq).toContain(pavit);
  expect(done.corp.servers.find((s) => s.id === "r1")?.root).toEqual([asset]);
  const access = apply(done, "corp", (a) => a.type === "decline_rez");
  expect(access.run?.unprotectedDeclarationServerId).toBeUndefined();
  expect(access.timingPoint).toBe("access.resolve_card");
  checkReplay(declared, access);
  const expired = structuredClone(choice);
  delete expired.run!.unprotectedDeclarationServerId;
  expect(() => applyChoices(expired, "corp", ["card_" + asset])).toThrow();
  const declined = apply(window, "corp", (a) => a.type === "decline_rez");
  expect(declined.cardInstances[pavit]?.rezzed).toBe(false);
  expect(declined.corp.credits).toBe(2);
  expect(declined.run?.unprotectedDeclarationServerId).toBeUndefined();
  const poor = structuredClone(window);
  poor.corp.credits = 1;
  expect(getLegalActions(poor, "corp").some((a) => a.source === pavit)).toBe(
    false,
  );
  expect(
    applyAction(poor, {
      matchId: poor.matchId,
      side: "corp",
      actionId: rez.actionId,
      clientKnownStateVersion: poor.stateVersion,
    }).ok,
  ).toBe(false);
});
