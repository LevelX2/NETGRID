import { expect, it } from "vitest";
import {
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { assertCardSpecContract } from "../../../packages/cards/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c60_spot-check.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { normalHqIceInstallIndex } from "../../../packages/engine/src/game/install/corp-ice-placement";
import { printedDieRewardParameters } from "../../../packages/cards/src/engine/printed-die-reward";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  base,
  encounter,
  legacyRewardFixture,
  nativeRewardFixture,
  roll,
  installFixture,
  apply,
  offer,
  choose,
  finishRun,
  assertReplay,
  withRewardParameters,
} from "./fixture";

it("registers the installation option and reserved printing", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity.cardDefinitionId).toBe(1223);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c60",
    collectorNumber: "MW-C60",
    rarity: "common",
  });
  expect(cardSpec.engine.installCapabilities).toMatchObject([
    { kind: "choose_position_on_normal_hq_install" },
  ]);
  expect(cardSpec.rules.references).toEqual([
    {
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-56f3d3ec-3b47-4dad-b799-a4ffc16c43a6:7781d13e97fe4938188c01872404eccd436c891b57e4cdef266741ed2629ce04",
    },
  ]);
});

it("offers n+1 exact paid positions and rederives every recipient of the after-install board", () => {
  const f = installFixture(),
    state = f.state;
  const actions = getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "hq",
  );
  expect(actions.map((a) => a.payload?.iceInstallIndex).sort()).toEqual([
    0, 1, 2,
  ]);
  expect(new Set(actions.map((a) => a.actionId)).size).toBe(3);
  for (const action of actions) {
    const index = Number(action.payload?.iceInstallIndex);
    expect(action.costs).toEqual([{ clicks: 1, credits: 2 }]);
    const q = JSON.parse(action.payload!.postInstallFortRunQuoteJson as string);
    expect(q.complete).toBe(true);
    const installed = apply(state, action);
    const actual = getPlayerView(installed, "corp").servers.find(
      (s) => s.id === "hq",
    )!;
    expect(actual.ice.map((c) => c.instanceId)).toEqual(
      index === 0
        ? [f.source, f.minotaur, f.boreas]
        : index === 1
          ? [f.minotaur, f.source, f.boreas]
          : [f.minotaur, f.boreas, f.source],
    );
    expect(q.iceOrder).toEqual(actual.ice.map((c) => c.instanceId));
    for (const id of [f.minotaur, f.boreas])
      expect(
        q.ice.find((c: { instanceId: string }) => c.instanceId === id)
          .effectiveRunQuote,
      ).toEqual(actual.ice.find((c) => c.instanceId === id)!.effectiveRunQuote);
    expect(
      actual.ice.find((c) => c.instanceId === f.boreas)!.effectiveRunQuote!
        .effectiveStrength,
    ).toBe(index === 2 ? 1 : 4);
    expect(installed.corp.credits).toBe(state.corp.credits - 2);
    expect(installed.corp.clicks).toBe(state.corp.clicks - 1);
    expect(installed.cardInstances[f.source]!.rezzed).toBe(false);
    const enemy = getPlayerView(installed, "runner");
    expect(enemy.servers.find((s) => s.id === "hq")!.ice[index]!.known).toBe(
      false,
    );
    expect(JSON.stringify(enemy.publicEvents.at(-1))).not.toContain(
      '"cardDefinitionId":1223',
    );
    // Fixture variation after installation: test relative receivers independently of
    // approach timing. Native rez execution is covered by every encounter below.
    const rezzed = structuredClone(installed);
    Object.assign(rezzed.cardInstances[f.source]!, {
      rezzed: true,
      faceup: true,
    });
    const min = getPlayerView(rezzed, "corp")
      .servers.find((s) => s.id === "hq")!
      .ice.find((c) => c.instanceId === f.minotaur)!;
    expect(
      min.effectiveRunQuote!.subroutines.filter(
        (s) => s.type === "end_the_run",
      ),
    ).toHaveLength(index === 0 ? 1 : 2);
    assertReplay(state, installed);
  }
  const invalid = {
    ...actions[0]!,
    payload: { ...actions[0]!.payload, iceInstallIndex: 3 },
  };
  expect(() => normalHqIceInstallIndex(state, invalid, 2)).toThrow(
    "normal_hq_ice_install_position_invalid",
  );
  for (const credits of [0, 1]) {
    const poor = structuredClone(state);
    poor.corp.credits = credits;
    const before = hashState(poor);
    expect(
      applyAction(poor, {
        matchId: poor.matchId,
        side: "corp",
        actionId: actions[0]!.actionId,
        clientKnownStateVersion: poor.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(poor)).toBe(before);
  }
  const f0 = base();
  expect(
    getLegalActions(f0.state, "corp").filter(
      (a) =>
        a.type === "install_card" &&
        a.source === f0.source &&
        a.payload?.serverId === "new_remote",
    ),
  ).toHaveLength(1);
});

it("requires five credits to rez Spot Check and charges exactly that amount", () => {
  const { before, source } = encounter();
  const price = cardSpec.engine.characteristics.numeric.rezCost;
  expect(price).toBe(5);
  before.corp.credits = price;
  const approach = apply(
    before,
    offer(before, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  const rez = offer(approach, "corp", "rez_ice", (a) => a.source === source);
  expect(rez.costs).toEqual([{ credits: price }]);

  const short = structuredClone(approach);
  short.corp.credits = price - 1;
  expect(
    getLegalActions(short, "corp").some(
      (a) => a.type === "rez_ice" && a.source === source,
    ),
  ).toBe(false);
  const after = apply(approach, rez);
  expect(after.corp.credits).toBe(0);
  expect(after.cardInstances[source]!.rezzed).toBe(true);
  assertReplay(before, after);
});

it("executes all six deterministic faces: exactly one branch, then a separate ETR", () => {
  const seen = new Set<number>();
  for (let n = 0; n < 60 && seen.size < 6; n++) {
    const f = encounter(`spot-check-${n}`);
    const beforeHash = hashState(f.state);
    getLegalActions(f.state, "corp");
    getPlayerView(f.state, "runner");
    getPlayerView(f.state, "corp");
    expect(hashState(f.state)).toBe(beforeHash);
    const state = roll(f.state);
    const payload = state.eventLog.at(-1)!.publicPayload;
    const effects = payload.resolvedEffects as {
      subroutineType?: string;
      dieRoll?: number;
    }[];
    const die = effects.find(
      (effect) => effect.subroutineType === "random_damage",
    )!.dieRoll!;
    expect(die).toBeGreaterThanOrEqual(1);
    expect(die).toBeLessThanOrEqual(6);
    seen.add(die);
    expect(
      effects.filter((effect) => effect.subroutineType === "random_damage"),
    ).toEqual([expect.objectContaining({ dieRoll: die })]);
    expect(effects).toContainEqual(
      expect.objectContaining({ subroutineType: "end_the_run" }),
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run).toBeUndefined();
    expect(state.corp.hq).toEqual(f.state.corp.hq);
    expect(state.corp.credits).toBe(f.state.corp.credits + (die <= 3 ? 2 : 0));
    expect(state.runner.grip).toHaveLength(
      f.state.runner.grip.length - (die >= 4 ? 2 : 0),
    );
    expect(state.randomCounter).toBeGreaterThan(f.state.randomCounter);
    if (die <= 3) expect(state.randomCounter).toBe(f.state.randomCounter + 1);
    assertReplay(f.before, state);
  }
  expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
});

it("breaks either routine independently and never rolls for a broken reward", () => {
  const f = nativeRewardFixture("damage", true);
  let pumped = f.state;
  for (let n = 0; n < 3; n++)
    pumped = apply(pumped, offer(pumped, "runner", "pump_breaker"));
  for (const index of [0, 1]) {
    const broken = apply(
      pumped,
      offer(
        pumped,
        "runner",
        "break_subroutine",
        (a) => a.payload?.subroutineIndex === index,
      ),
    );
    const state = roll(broken);
    if (index === 0) {
      expect(state.randomCounter).toBe(broken.randomCounter);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.run).toBeUndefined();
    } else {
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.grip).toHaveLength(f.state.runner.grip.length - 2);
      expect(state.run).toBeDefined();
      expect(state.run!.lastIcePassage?.executedSubroutineCount).toBe(1);
    }
    assertReplay(f.before, state);
  }
});

it("declines safely on empty R&D while an accepted draw loses; replaced drawing reports its actual result", () => {
  for (const amount of [0, 1]) {
    const f = legacyRewardFixture("draw");
    f.state.corp.archives.push(...f.state.corp.rd);
    for (const id of f.state.corp.rd)
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    f.state.corp.rd = [];
    const before = structuredClone(f.state);
    const state = choose(roll(f.state), `draw_${amount}`);
    expect(state.winner).toBe(amount === 1 ? "runner" : null);
    assertReplay(before, state);
  }
  const f = legacyRewardFixture("draw");
  addRezzedCorpRootForTest(f.state, 29, "r20", "spot-check-spg");
  let state = choose(roll(f.state), "draw_1");
  expect(state.pendingCorpDraw).toBeDefined();
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
    corpDrawChoiceOpened: { sourceDefinitionId: 29, base: 1, count: 2, drawSourceDefinitionId: 1223 },
  });
  state = choose(state, state.pendingChoice!.options[0]!.id);
  expect(state.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
    expect.objectContaining({
      kind: "draw_cards",
      amount: 2,
      sourceDefinitionId: 1223,
    }),
  );
  expect(finishRun(state).run).toBeUndefined();
  assertReplay(f.state, finishRun(state));
});

it("resumes a replaced credit gain without rolling or gaining again", () => {
  const f = nativeRewardFixture("credit", false, true);
  let state = roll(f.state),
    counter = state.randomCounter;
  expect(state.pendingChoice?.source).not.toContain(
    "printed_subroutine.optional_draw",
  );
  expect(state.pendingChoice).toBeDefined();
  const decline = state.pendingChoice!.options.find((o) => o.value === 0)!;
  state = choose(state, decline.id);
  state = finishRun(state);
  expect(state.run).toBeUndefined();
  expect(state.randomCounter).toBe(counter);
  expect(state.corp.credits).toBe(f.state.corp.credits + 2);
  assertReplay(f.before, state);
});

it("rejects stale, foreign and altered draw decisions without mutation", () => {
  const f = legacyRewardFixture("draw"),
    state = roll(f.state),
    action = offer(state, "corp", "resolve_choice");
  const player = {
    matchId: state.matchId,
    side: "corp" as const,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["draw_1"],
    },
  };
  for (const p of [
    { ...player, side: "runner" as const },
    { ...player, clientKnownStateVersion: state.stateVersion - 1 },
    {
      ...player,
      selectedChoices: {
        ...player.selectedChoices,
        selectedOptionIds: ["draw_2"],
      },
    },
  ]) {
    const hash = hashState(state);
    expect(applyAction(state, p).ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  for (const drift of ["derez", "broken", "source", "subroutine"]) {
    const changed = structuredClone(state);
    if (drift === "derez") changed.cardInstances[f.source]!.rezzed = false;
    if (drift === "broken") changed.run!.brokenSubroutineIndexes = [0, 1];
    if (drift === "source")
      changed.pendingChoice!.sourceCardInstanceId = "foreign";
    if (drift === "subroutine")
      changed.pendingChoice!.printedSubroutineDraw!.originalSubroutine.drawAmount = 2;
    expect(applyAction(changed, player).ok).toBe(false);
  }
});

it.each([0, 5])(
  "executes independent credit (%s), draw-count and face-partition parameters through the native owner",
  (creditAmount) => {
    const parameters = {
      dieFaces: 6 as const,
      creditOnResults: [2, 4, 6],
      creditAmount,
      drawAmount: 2,
    };
    const seen = new Set<string>();
    for (let n = 0; n < 40 && seen.size < 2; n++) {
      const f = encounter(`spot-check-parameter-${n}`);
      withRewardParameters(f.state, f.source, parameters);
      const before = structuredClone(f.state);
      const publicRoutine = getPlayerView(f.state, "corp").servers.find(
        (s) => s.id === "hq",
      )!.ice[0]!.effectiveRunQuote!.subroutines[1]!;
      expect(publicRoutine.dieReward).toEqual(parameters);
      let state = roll(f.state);
      if (state.pendingChoice) {
        seen.add("draw");
        expect(state.pendingChoice.options.map((o) => o.value).sort()).toEqual([
          0, 2,
        ]);
        expect(
          getPlayerView(state, "corp").pendingChoice!.options.find(
            (o) => o.id === "draw_2",
          )!.corpDrawChoiceQuote?.baseDrawCount,
        ).toBe(2);
        const hq = state.corp.hq.length;
        state = choose(state, "draw_2");
        expect(state.corp.hq.length).toBe(hq + 2);
        state = finishRun(state);
      } else {
        seen.add("credit");
        expect(state.corp.credits).toBe(f.state.corp.credits + creditAmount);
        expect(
          state.eventLog.at(-1)!.publicPayload.resolvedEffects,
        ).toContainEqual(
          expect.objectContaining({
            subroutineType: "roll_die_credit_or_optional_draw",
            amount: creditAmount,
          }),
        );
      }
      expect(state.run).toBeUndefined();
      assertReplay(before, state);
    }
    expect(seen.size).toBe(2);
  },
);

it("preserves effect-driven innermost placement and rolls nothing while bypassing unrezzed ice", () => {
  const f = base("spot-check-jenny");
  while (f.state.corp.hq.length > 5) {
    const id = f.state.corp.hq.find((id) => id !== f.source)!;
    f.state.corp.hq.splice(f.state.corp.hq.indexOf(id), 1);
    f.state.corp.rd.push(id);
    f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  let state = toRunnerTurnFromCorpMain(f.state);
  addRezzedCorpRootForTest(state, 571, "r1", "spot-jenny");
  const outer = putCorpIceOnServer(state, "r1", 622);
  const before = structuredClone(state),
    counter = state.randomCounter;
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
  );
  for (let n = 0; !state.pendingChoice && n < 10; n++) {
    const action =
      getLegalActions(state, "corp").find((a) => a.type === "decline_rez") ??
      getLegalActions(state, "runner").find((a) => a.type === "continue_run");
    if (!action) throw Error("jenny_approach_route_missing");
    state = apply(state, action);
  }
  const option = state.pendingChoice!.options.find(
    (o) => o.value === f.source,
  )!;
  expect(option).toBeDefined();
  const credits = state.corp.credits;
  state = choose(state, option.id);
  expect(state.corp.servers.find((s) => s.id === "r1")!.ice).toEqual([
    f.source,
    outer,
  ]);
  expect(state.corp.credits).toBe(credits - 1);
  expect(state.run?.approachedIceId).toBe(f.source);
  state = apply(state, offer(state, "corp", "decline_rez"));
  expect(state.randomCounter).toBe(counter);
  assertReplay(before, state);
});

it("validates independent die parameters, including zero credits and multiple draws", () => {
  const p = {
    dieFaces: 6,
    creditOnResults: [2, 4, 6],
    creditAmount: 0,
    drawAmount: 2,
  };
  expect(printedDieRewardParameters(p)).toEqual(p);
  for (const changed of [
    { drawAmount: 0 },
    { creditAmount: -1 },
    { dieFaces: 8 },
    { creditOnResults: [1, 1] },
    { creditOnResults: [] },
    { creditOnResults: [7] },
  ])
    expect(() => printedDieRewardParameters({ ...p, ...changed })).toThrow();
});
