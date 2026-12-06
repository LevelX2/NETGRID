import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { quoteCorpRezCost } from "../../../packages/engine/src/game/payment/corp-rez-cost";
import { purgeVirusCounters } from "../../../packages/engine/src/game/turn/turn-basic-execution";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r33_troublemaker.card-spec";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  assertReplay,
  choose,
  offer,
} from "../repair-reactive-group/fixture";

const TROUBLEMAKER = 687;
function fixture(copies = 1, iceDefinitionId = 449) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "troublemaker-native",
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards.filter(
            (c) => ![TROUBLEMAKER, 47, 367].includes(c.id),
          ),
          { id: TROUBLEMAKER, quantity: 3 },
          { id: 47, quantity: 1 },
          { id: 367, quantity: 1 },
        ],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards.filter(
            (c) => ![iceDefinitionId, 531, 424].includes(c.id),
          ),
          { id: iceDefinitionId, quantity: 3 },
          { id: 531, quantity: 1 },
          { id: 424, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 50;
  state.corp.credits = 50;
  state.runner.clicks = 12;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  const sources: string[] = [];
  for (let n = 0; n < copies; n++) {
    const id = [
      ...state.runner.grip,
      ...state.runner.stack,
      ...state.runner.heap,
    ].find((id) => state.cardInstances[id]?.definitionId === TROUBLEMAKER)!;
    state.runner.grip = state.runner.grip.filter((x) => x !== id);
    state.runner.stack = state.runner.stack.filter((x) => x !== id);
    state.runner.heap = state.runner.heap.filter((x) => x !== id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    const credits = state.runner.credits,
      clicks = state.runner.clicks;
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
    expect(state.runner.credits).toBe(credits - 2);
    expect(state.runner.clicks).toBe(clicks - 1);
    sources.push(id);
  }
  expect(state.runner.memoryUsed).toBe(copies);
  return { state, ice, sources };
}
const counters = (state: GameState) =>
  state.purgeableRunnerVirusCounters?.corp?.chaos ?? 0;
const start = (state: GameState, server = "hq") =>
  apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    ),
  );
function finish(state: GameState, stopAfterPass = false): GameState {
  for (let n = 0; state.run && n < 60; n++) {
    if (stopAfterPass && state.run.hasPassedIce) return state;
    if (state.pendingChoice)
      throw Error("Unexpected choice: " + JSON.stringify(state.pendingChoice));
    const actions = getLegalActions(state, state.activeSide);
    const next = [
      "decline_rez",
      "resolve_subroutine",
      "continue_run",
      "access_card",
      "steal_agenda",
      "decline_trash",
    ]
      .map((type) => actions.find((a) => a.type === type))
      .find(Boolean);
    if (!next)
      throw Error(
        "Missing continuation at " +
          state.timingPoint +
          ": " +
          actions.map((a) => a.type),
      );
    state = apply(state, next);
  }
  if (state.run) throw Error("Run failed to finish");
  return state;
}

describe("Troublemaker through normal CardSpec discovery and engine actions", () => {
  it("binds the approved bilingual card and uses the ordinary shared virus pool", () => {
    expect(cardSpec.identity.cardDefinitionId).toBe(TROUBLEMAKER);
    expect(cardSpec.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-r33",
      rarity: "rare",
    });
    expect(cardSpec.rules.references[0]!.reference).toMatch(
      /^studio:card:mw-r33:[a-f0-9]{64}$/,
    );
    expect(cardSpec.text.localizations.de.title).toBe("Störenfried");
    expect("maintenance" in cardSpec.engine).toBe(false);
  });

  it("stacks three active copies over three qualified successes and resets passage for naked Archives", () => {
    const f = fixture(3);
    const before = structuredClone(f.state);
    let state = f.state;
    for (let n = 1; n <= 3; n++) {
      state = finish(start(state));
      expect(counters(state)).toBe(n * 3);
    }
    state = finish(start(state, "archives"));
    expect(counters(state)).toBe(9);
    expect(state.runner.rig.programs).toEqual(
      expect.arrayContaining(f.sources),
    );
    assertReplay(before, state);
  });

  it("counts rezzed and unrezzed passages only once per copy, without requiring a break", () => {
    for (const rezzed of [false, true]) {
      const f = fixture(1, 489);
      const second = putCorpIceCopyOnServer(f.state, "hq", 489);
      for (const id of [f.ice, second]) {
        f.state.cardInstances[id]!.rezzed = rezzed;
        f.state.cardInstances[id]!.faceup = rezzed;
      }
      const before = structuredClone(f.state);
      const state = finish(start(f.state));
      expect(counters(state)).toBe(1);
      assertReplay(before, state);
    }
    const f = fixture();
    let state = start(f.state);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_ice"),
    );
    state = finish(state); // Unbroken Data Wall ends the run.
    expect(counters(state)).toBe(0);
  });

  it("evaluates source activity at success, then awards nothing a second time at run end", () => {
    const f = fixture(0);
    let state = finish(start(f.state), true);
    expect(counters(state)).toBe(0);
    // Model an installation completed after passage, before the success boundary.
    const source = moveRunnerCardToGrip(state, TROUBLEMAKER);
    state.runner.grip = state.runner.grip.filter((id) => id !== source);
    state.runner.rig.programs.push(source);
    state.runner.memoryUsed += 1;
    state.cardInstances[source]!.zone = { side: "runner", zone: "rigPrograms" };
    const before = structuredClone(state);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    expect(counters(state)).toBe(1); // Before any HQ access decision.
    state = finish(state);
    expect(counters(state)).toBe(1);
    assertReplay(before, state);
    const removed = fixture();
    let removedRun = finish(start(removed.state), true);
    const removedSource = removed.sources[0]!;
    removedRun.runner.rig.programs = removedRun.runner.rig.programs.filter(
      (id) => id !== removedSource,
    );
    removedRun.runner.heap.push(removedSource);
    removedRun.runner.memoryUsed -= 1;
    removedRun.cardInstances[removedSource]!.zone = {
      side: "runner",
      zone: "heap",
    };
    expect(counters(finish(removedRun))).toBe(0);
  });

  it.each([0, 1, 3, 4, 5, 9])(
    "pays every complete pair from M=%i once, even without any installed program",
    (amount) => {
      const f = fixture(0);
      const second = putCorpIceCopyOnServer(f.state, "hq", 449);
      f.state.corp.servers.find((s) => s.id === "hq")!.ice =
        f.state.corp.servers
          .find((s) => s.id === "hq")!
          .ice.filter((id) => id !== second);
      f.state.corp.servers.find((s) => s.id === "rd")!.ice.push(second);
      f.state.cardInstances[second]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: "rd",
      };
      f.state.purgeableRunnerVirusCounters = {
        corp: { chaos: amount, tax: 3 },
      };
      f.state.poxCountersByServer = { hq: 2 };
      const before = structuredClone(f.state);
      let state = start(f.state);
      const rez = offer(
        state,
        "corp",
        (a) => a.type === "rez_ice" && a.source === f.ice,
      );
      const credits = state.corp.credits;
      expect(rez.costs[0]?.credits).toBe(1 + Math.floor(amount / 2));
      state = apply(state, rez);
      expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
      expect(state.corp.credits).toBe(credits - 1 - Math.floor(amount / 2));
      expect(counters(state)).toBe(amount % 2);
      expect(state.purgeableRunnerVirusCounters?.corp?.tax).toBe(3);
      expect(state.poxCountersByServer?.hq).toBe(2);
      expect(quoteCorpRezCost(state, f.ice).finalCredits).toBe(1);
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        expect(
          (side === "corp" ? view.own : view.opponent).identity.counterDisplays,
        ).toEqual(
          expect.arrayContaining(
            amount % 2
              ? [expect.objectContaining({ counterType: "chaos", amount: 1 })]
              : [],
          ),
        );
      }
      state = finish(state);
      state = start(state, "rd");
      const nextRez = offer(
        state,
        "corp",
        (a) => a.type === "rez_ice" && a.source === second,
      );
      expect(nextRez.costs[0]?.credits).toBe(1);
      state = apply(state, nextRez);
      expect(counters(state)).toBe(amount % 2);
      state = finish(state);
      assertReplay(before, state);
    },
  );

  it("revalidates full costs and stateVersion without consuming counters on decline or rejection", () => {
    const f = fixture(0);
    f.state.purgeableRunnerVirusCounters = { corp: { chaos: 5 } };
    const state = start(f.state);
    const rez = offer(state, "corp", (a) => a.type === "rez_ice");
    for (const change of [
      (s: GameState) => {
        s.corp.credits = 2;
      },
      (s: GameState) => {
        s.purgeableRunnerVirusCounters!.corp!.chaos = 7;
        s.corp.credits = 3;
      },
    ]) {
      const changed = structuredClone(state);
      change(changed);
      const before = hashState(changed);
      expect(
        getLegalActions(changed, "corp").some((a) => a.type === "rez_ice"),
      ).toBe(false);
      expect(
        applyAction(changed, {
          matchId: changed.matchId,
          side: "corp",
          actionId: rez.actionId,
          clientKnownStateVersion: changed.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(changed)).toBe(before);
    }
    const before = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: rez.actionId,
        clientKnownStateVersion: state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
    const declined = apply(
      state,
      offer(state, "corp", (a) => a.type === "decline_rez"),
    );
    expect(counters(declined)).toBe(5);
    expect(declined.corp.credits).toBe(state.corp.credits);
  });

  it("composes with Running Interference and ordinary virus purging", () => {
    const f = fixture(0);
    f.state.purgeableRunnerVirusCounters = { corp: { chaos: 5, tax: 3 } };
    const event = moveRunnerCardToGrip(f.state, 47);
    const before = structuredClone(f.state);
    let state = apply(
      f.state,
      offer(
        f.state,
        "runner",
        (a) =>
          a.type === "play_event" &&
          a.source === event &&
          a.payload?.serverId === "hq",
      ),
    );
    const rez = offer(state, "corp", (a) => a.type === "rez_ice");
    expect(rez.costs[0]?.credits).toBe(4); // Printed 1 + Interference 1 + Chaos 2.
    state = apply(state, rez);
    expect(counters(state)).toBe(1);
    state = finish(state);
    assertReplay(before, state);
    expect(purgeVirusCounters(state)).toBe(4);
    expect(state.purgeableRunnerVirusCounters).toBeUndefined();
  });

  it.each([449, 92])(
    "charges the persistent pool on effect-driven base-cost-waived rez of ICE %i",
    (iceDefinitionId) => {
      const f = fixture(0, iceDefinitionId);
      let state = f.state;
      const agenda = putCorpRootInRemote(state, 424);
      state.cardInstances[agenda]!.advancementCounters = 5;
      state.purgeableRunnerVirusCounters = { corp: { chaos: 5 } };
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "end_turn"),
      );
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "mandatory_draw"),
      );
      const before = structuredClone(state);
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === agenda,
        ),
      );
      const option = state.pendingChoice!.options.find((o) =>
        o.id.startsWith("rez_" + f.ice + "_"),
      )!;
      expect(option).toBeDefined();
      const price = option.metadata!.creditCost as number;
      expect(price).toBeGreaterThanOrEqual(2);
      const credits = state.corp.credits;
      state = choose(state, option.id);
      expect(state.corp.credits).toBe(credits - price);
      expect(counters(state)).toBe(1);
      expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
      assertReplay(before, state);
    },
  );

  it("lets Code Viral Cache preserve two Corp-pool counters on forgoing, then consumes the protected pair on rez", () => {
    const f = fixture();
    let state = finish(start(f.state));
    const cache = moveRunnerCardToGrip(state, 367);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === cache,
      ),
    );
    state.purgeableRunnerVirusCounters = { corp: { chaos: 5, tax: 3 } };
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    const before = structuredClone(state);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "purge_runner_virus_counters"),
    );
    expect(state.corpActionDebt?.forgoActionsPending).toBe(3);
    const choice = state.pendingChoice!;
    expect(
      choice.options.filter((o) => o.id.startsWith("corp_pool:chaos:")),
    ).toHaveLength(5);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: ["corp_pool:chaos:1", "corp_pool:chaos:2"],
      },
    );
    expect(counters(state)).toBe(2);
    expect(state.purgeableRunnerVirusCounters?.corp?.tax).toBeUndefined();
    expect(state.runner.rig.programs).toContain(f.sources[0]);
    expect(state.runner.rig.resources).toContain(cache);
    expect(state.activeSide).toBe("corp");
    assertReplay(before, state);
    // A later run consumes Cache-protected counters as a rez consequence.
    for (let n = 0; n < 4 && state.activeSide === "corp"; n++) {
      const forgo = getLegalActions(state, "corp").find(
        (a) => a.type === "forgo_action",
      );
      if (!forgo) break;
      state = apply(state, forgo);
    }
    if (state.activeSide === "corp") state = toRunnerTurnFromCorpMain(state);
    let next = start(state);
    const rez = offer(next, "corp", (a) => a.type === "rez_ice");
    expect(rez.costs[0]?.credits).toBe(2);
    next = apply(next, rez);
    expect(counters(next)).toBe(0);
    assertReplay(before, next);
  });

  it("resolves incoming counters individually through Superserum and Disinfectant, then resumes the same success", () => {
    const f = fixture(3);
    f.state.corpRunnerVirusCounterPreventionCharges = 2;
    const before = structuredClone(f.state);
    const serum = finish(start(f.state));
    expect(counters(serum)).toBe(1);
    expect(serum.corpRunnerVirusCounterPreventionCharges).toBeUndefined();
    assertReplay(before, serum);

    const g = fixture(3);
    const disinfectant = putCorpRootInRemote(g.state, 531);
    g.state.cardInstances[disinfectant]!.rezzed = true;
    g.state.cardInstances[disinfectant]!.faceup = true;
    const origin = structuredClone(g.state);
    let state = finish(start(g.state), true);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    expect(state.pendingVirusCounterPrevention?.targets).toHaveLength(3);
    const credits = state.corp.credits;
    state = choose(state, "prevent_" + disinfectant);
    expect(state.corp.credits).toBe(credits - 1);
    expect(counters(state)).toBe(2);
    expect(state.pendingVirusCounterPrevention).toBeUndefined();
    state = finish(state);
    expect(counters(state)).toBe(2);
    assertReplay(origin, state);
  });
});
