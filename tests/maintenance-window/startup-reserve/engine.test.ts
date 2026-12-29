import { describe, expect, it } from "vitest";
import { cardSpec as rack } from "../../../packages/cards/src/specs/maintenance-window/mw_c16_reserve-substation.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  toPublicEventForSide,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import { cardImplementationForDefinitionId } from "../../../packages/engine/src/card-implementations/registry";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  reserveFixture,
  reservePayment,
} from "../../cards/rez-reserves/fixture";

function fixedIce(credits: number) {
  const definition = CARD_DEFINITIONS.find(
    (d) =>
      d.type === "ice" &&
      d.rezCost === credits &&
      Object.keys(cardImplementationForDefinitionId(d.id) ?? {}).every((k) =>
        ["cardDefinitionId", "subroutines"].includes(k),
      ),
  );
  if (!definition) throw Error("missing fixed-price ICE fixture");
  return definition.title;
}

describe("On Standby compulsory ICE rez payment", () => {
  it.each([false, true])(
    "pays oldest first, with stable-ID ties (simultaneous=%s)",
    (simultaneous) => {
      const f = reserveFixture({ agendas: 2, iceTitle: fixedIce(6), cash: 10 });
      const [older, younger] = simultaneous ? [...f.agendas].sort() : f.agendas;
      if (simultaneous)
        f.state.cardInstances[younger!]!.scoredAtStateVersion =
          f.state.cardInstances[older!]!.scoredAtStateVersion!;
      f.state.corp.scoreArea.reverse();
      f.state.cardInstances[older!]!.counters = { bit: 3 };
      f.state.cardInstances[younger!]!.counters = { bit: 5 };
      const initial = structuredClone(f.state);
      const quote = getLegalActions(f.state, "corp").find(
        (a) => a.type === "rez_ice",
      )!.corpIceRezPaymentQuote!;
      expect(
        quote.sources.map((s) => [s.sourceCardInstanceId, s.automaticAmount]),
      ).toEqual([
        [older, 3],
        [younger, 3],
      ]);
      const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
      expect(state.pendingChoice).toBeUndefined();
      expect(state.cardInstances[older!]!.counters?.bit).toBeUndefined();
      expect(state.cardInstances[younger!]!.counters?.bit).toBe(2);
      expect(state.corp.credits).toBe(f.state.corp.credits);
      expect(state.corp.scoreArea).toHaveLength(2);
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      const changedOrder = structuredClone(initial);
      changedOrder.cardInstances[older!]!.scoredAtStateVersion! += 1;
      expect(hashState(changedOrder)).not.toBe(hashState(initial));
    },
  );

  it.each([false, true])(
    "forces three agenda credits and offers only the optional remainder (station=%s)",
    (useStation) => {
      const f = reserveFixture({
        station: true,
        iceTitle: fixedIce(4),
        cash: 1,
      });
      f.state.cardInstances[f.agendas[0]!]!.counters = { bit: 3 };
      const initial = structuredClone(f.state);
      const waiting = apply(f.state, "corp", (a) => a.type === "rez_ice");
      expect(waiting.pendingChoice!.options.map((o) => o.id)).toEqual([
        `ice_rez_credit:${f.station}`,
      ]);
      expect(waiting.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(3);
      expect(getPlayerView(waiting, "runner").pendingChoice).toBeUndefined();
      expect(
        getPlayerView(waiting, "runner").servers.find((s) => s.id === "hq")!
          .ice[0]!.known,
      ).toBe(false);
      expect(
        JSON.stringify(
          toPublicEventForSide(waiting.eventLog.at(-1)!, "runner"),
        ),
      ).not.toContain(f.iceDefinition.title);
      const drift = structuredClone(waiting);
      drift.cardInstances[f.agendas[0]!]!.counters = { bit: 2 };
      const driftHash = hashState(drift);
      expect(reservePayment(drift, [[f.station!, 1]]).ok).toBe(false);
      expect(hashState(drift)).toBe(driftHash);
      const waitingHash = hashState(waiting);
      const forged = reservePayment(waiting, [[f.agendas[0]!, 1]]);
      expect(forged.ok).toBe(false);
      expect(hashState(waiting)).toBe(waitingHash);
      const result = reservePayment(
        waiting,
        useStation ? [[f.station!, 1]] : [],
      );
      if (!result.ok) throw Error(result.error.message);
      expect(result.state.cardInstances[f.ice]!.rezzed).toBe(true);
      expect(result.state.pendingChoice).toBeUndefined();
      expect(
        result.state.cardInstances[f.agendas[0]!]!.counters?.bit,
      ).toBeUndefined();
      expect(result.state.cardInstances[f.station!]!.counters?.bit).toBe(
        rack.engine.lifecycle.on_rez[0]!.amount - (useStation ? 1 : 0),
      );
      expect(result.state.corp.credits).toBe(useStation ? 1 : 0);
      expect(
        getPlayerView(result.state, "corp").own.scoreArea.find(
          (c) => c.instanceId === f.agendas[0],
        )!.agendaPoints,
      ).toBe(2);
      const replay = replayEvents(
        initial,
        result.state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result.state));
    },
  );

  it("uses only the actual final price and retains a partial reserve", () => {
    const f = reserveFixture({ iceTitle: fixedIce(2), cash: 10 });
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(3);
    expect(state.corp.credits).toBe(f.state.corp.credits);
  });

  it("rejects unavailable coverage and a stale rez without partial consumption", () => {
    const f = reserveFixture({ iceTitle: fixedIce(4), cash: 1 });
    f.state.cardInstances[f.agendas[0]!]!.counters = { bit: 3 };
    const action = getLegalActions(f.state, "corp").find(
      (a) => a.type === "rez_ice",
    )!;
    const before = hashState(f.state);
    const stale = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
    f.state.corp.credits = 0;
    const unfundedBefore = hashState(f.state);
    expect(
      getLegalActions(f.state, "corp").some((a) => a.type === "rez_ice"),
    ).toBe(false);
    const unfunded = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(unfunded.ok).toBe(false);
    expect(hashState(f.state)).toBe(unfundedBefore);
    expect(f.state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(3);
    expect(f.state.cardInstances[f.ice]!.rezzed).toBe(false);
  });

  it("pays a fully funded Switch It On, Please immediately and keeps its later-run projection explicitly unknown", () => {
    const f = reserveFixture({
      agendas: 2,
      main: true,
      extraCorpIds: [649],
      iceTitle: "Cerberus",
      cash: 0,
    });
    moveCorpCardToHq(f.state, 649);
    const action = getLegalActions(f.state, "corp").find(
      (a) => a.type === "play_operation" && a.payload?.targetCardId === f.ice,
    )!;
    expect(
      action.corpIceRezPaymentQuote?.sources.map((s) => s.automaticAmount),
    ).toEqual([5, 3]);
    expect(
      JSON.parse(String(action.payload!.operationPaidRezRunQuoteJson)).postRez,
    ).toMatchObject({
      complete: false,
      reason: "effective_run_projection_unavailable",
    });
    const initial = structuredClone(f.state);
    const state = apply(f.state, "corp", (a) => a.actionId === action.actionId);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.cardInstances[f.agendas[1]!]!.counters?.bit).toBe(2);
    expect(state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("pays actual additional rez credits even when Priority Requisition waives the base price", () => {
    const f = reserveFixture({ main: true, cash: 0, extraCorpIds: [424] });
    const agenda = putCorpRootInRemote(f.state, 424);
    f.state.cardInstances[agenda]!.advancementCounters = 5;
    f.state.purgeableRunnerVirusCounters = { corp: { chaos: 5 } };
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === agenda,
    );
    const option = state.pendingChoice!.options.find((o) =>
      o.id.startsWith(`rez_${f.ice}_`),
    )!;
    expect(option).toBeDefined();
    state = applyChoice(state, "corp", option.id);
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(3);
    expect(state.corp.credits).toBe(0);
    expect(state.purgeableRunnerVirusCounters?.corp?.chaos).toBe(1);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("includes Running Interference before draining the compulsory reserve", () => {
    const f = reserveFixture({
      main: true,
      cash: 3,
      iceTitle: fixedIce(4),
      extraRunnerIds: [47],
    });
    let state = toRunnerTurnFromCorpMain(f.state);
    state.corp.credits = 3;
    state.runner.credits = 10;
    const event = moveRunnerCardToGrip(state, 47);
    const initial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === event &&
        a.payload?.serverId === "hq",
    );
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_ice",
    )!;
    expect(rez.corpIceRezPaymentQuote?.creditCost).toBe(8);
    state = apply(state, "corp", (a) => a.actionId === rez.actionId);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBeUndefined();
    expect(state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("fails closed when the mandatory source lacks its scoring-order binding", () => {
    const f = reserveFixture();
    delete f.state.cardInstances[f.agendas[0]!]!.scoredAtStateVersion;
    expect(() => getLegalActions(f.state, "corp")).toThrow(
      "corp_ice_rez_automatic_source_scoring_binding_invalid",
    );
  });
});
