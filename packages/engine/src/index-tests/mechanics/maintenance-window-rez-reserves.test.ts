import { describe, expect, it } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  toPublicEventForSide,
} from "../../index";
import { CARD_DEFINITIONS } from "../../card-definitions";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import {
  apply,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

import {
  reserveFixture,
  reservePayment,
} from "../../../../../tests/cards/rez-reserves/fixture";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../../game/payment/corp-rez-cost";
import {
  applyChoice,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
describe("finite hosted ICE rez reserves", () => {
  it("reports the failed Pirate Broadcast attempt only when the chosen ICE payment ends the run", () => {
    const f = reserveFixture({
      main: true, agendas: 0, station: true, cash: 20,
      iceTitle: "Simple Barrier ICE", extraCorpIds: [434], extraRunnerIds: [174],
    });
    const outer = putCorpIceOnServer(f.state, "hq", 434);
    const initial = toRunnerTurnFromCorpMain(f.state);
    initial.runner.credits = 2;
    const pirate = moveRunnerCardToGrip(initial, 174);
    const start = apply(initial, "runner", a => a.type === "play_event" && a.source === pirate);
    const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === outer);
    const paid = reservePayment(rez, []);
    if (!paid.ok) throw Error(paid.error.message);
    const passed = apply(paid.state, "runner", a => a.type === "continue_run");
    const approach = apply(passed, "runner", a => a.type === "continue_run");
    const choice = apply(approach, "corp", a => a.type === "rez_ice" && a.source === f.ice);
    const result = reservePayment(choice, [[f.station!, 1]]);
    if (!result.ok) throw Error(result.error.message);
    expect(choice.run?.runId).toBe(start.run!.runId);
    expect(result.state.run).toBeUndefined();
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(result.state, side).publicEvents;
      expect(events.at(-2)!.publicPayload.fortSequenceResult).toBeUndefined();
      expect(events.at(-1)!.publicPayload).toMatchObject({
        actionType: "rez_ice",
        cardDefinitionId: 589,
        encounterTaxPaid: 0,
        fortSequenceResult: {
          sourceDefinitionId: 174, runId: start.run!.runId,
          attemptedServerId: "hq", attackedServerId: "hq", runSuccessful: false,
          stage: "pending", nextServerId: "rd", remaining: 3, anyUnsuccessful: true,
        },
      });
    }
    const replay = replayEvents(
      initial,
      result.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
    expect(replay.state.eventLog.at(-1)!.publicPayload.fortSequenceResult).toEqual(
      result.state.eventLog.at(-1)!.publicPayload.fortSequenceResult,
    );
  });
  it("round-trips freely chosen source amounts through the normal numeric player offer and replays", () => {
    const f = reserveFixture({ agendas: 0, station: true, cash: 2 }),
      initial = structuredClone(f.state);
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice"),
      offer = buildMatchPlayerOffer(getPlayerView(state, "corp")),
      choice = offer.pendingChoice!;
    expect(choice).toMatchObject({
      presentationKey: "corp_ice_rez_payment",
      source: "corp.ice_rez_payment",
    });
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const action = offer.legalActions.find((a) => a.type === "resolve_choice")!,
      source = choice.options.find(
        (o) =>
          o.metadata?.corpIceRezPaymentSource?.sourceCardInstanceId ===
          f.station,
      )!;
    expect(
      offer.legalActions.every((a) => !("corpIceRezPaymentQuote" in a)),
    ).toBe(true);
    const result = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownMatchVersion: 1,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "chosen-reserve-amount",
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [source.id],
        selectedOptionAmounts: [1],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.corp.credits).toBe(0);
    expect(result.state.cardInstances[f.station!]!.counters?.bit).toBe(2);
    const replay = replayEvents(
      initial,
      result.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  });
  it.each([
    [0, 0],
    [1, 1],
    [2, 2],
  ])(
    "offers only affordable forced variants with automatic reserves and %i cash",
    (cash, count) => {
      const forced = CARD_DEFINITIONS.find(
        (d) => d.title === "Forged Activation Orders",
      )!;
      const f = reserveFixture({
        iceTitle: "Galatea",
        agendas: 1,
        main: true,
        cash,
        extraRunnerIds: [forced.id],
      });
      const initial = toRunnerTurnFromCorpMain(f.state);
      initial.runner.credits = 10;
      const event = moveRunnerCardToGrip(initial, forced.id);
      const target = apply(
        initial,
        "runner",
        (a) => a.type === "play_event" && a.source === event,
      );
      const decision = applyChoice(
        target,
        "runner",
        target.pendingChoice!.options.find((o) => o.value === f.ice)!.id,
      );
      const variants = decision.pendingChoice!.options.filter((o) =>
        o.id.startsWith("rez_ice"),
      );
      expect(variants).toHaveLength(count);
      for (const option of variants) {
        const result = applyChoice(decision, "corp", option.id);
        expect(result.pendingChoice).toBeUndefined();
        expect(result.cardInstances[f.ice]!.rezzed).toBe(true);
        expect(result.cardInstances[f.agendas[0]!]!.counters?.bit ?? 0).toBe(0);
        expect(result.corp.credits).toBe(
          cash + 5 - option.forcedIceRezPayment!.payment.creditCost,
        );
      }
    },
  );

  it("keeps variable forced rez variants executable with a separate reserve payment", () => {
    const forced = CARD_DEFINITIONS.find(
      (d) => d.title === "Forged Activation Orders",
    )!;
    const f = reserveFixture({
      iceTitle: "Galatea",
      agendas: 0,
      station: true,
      main: true,
      cash: 4,
      extraRunnerIds: [forced.id],
    });
    const initial = toRunnerTurnFromCorpMain(f.state);
    initial.runner.credits = 10;
    const event = moveRunnerCardToGrip(initial, forced.id);
    const target = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const decision = applyChoice(
      target,
      "runner",
      target.pendingChoice!.options.find((o) => o.value === f.ice)!.id,
    );
    expect(decision.pendingChoice?.options.map((o) => o.id)).toEqual([
      "rez_ice_1",
      "rez_ice_2",
      "trash_ice",
    ]);
    expect(getPlayerView(decision, "runner").pendingChoice).toBeUndefined();
    for (const option of decision.pendingChoice!.options.slice(0, 2)) {
      expect(option.forcedIceRezPayment?.optionId).toBe(option.id);
      expect(option.forcedIceRezQuote).toBeUndefined();
    }
    const drift = structuredClone(decision);
    drift.corp.credits++;
    expect(() => applyChoice(drift, "corp", "rez_ice_1")).toThrow();
    for (const id of ["rez_ice_1", "rez_ice_2"]) {
      const paying = applyChoice(decision, "corp", id);
      const pendingEvent = toPublicEventForSide(
        paying.eventLog.at(-1)!,
        "runner",
      );
      expect(pendingEvent.publicPayload.rezCostPaid).toBeUndefined();
      expect(JSON.stringify(pendingEvent)).not.toContain("Galatea");
      const cost = paying.pendingChoice!.corpIceRezPayment!.creditCost;
      expect([6, 7]).toContain(cost);
      const result = reservePayment(paying, [[f.station!, cost - 4]]);
      expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
        true,
      );
      if (!result.ok) return;
      expect(result.state.cardInstances[f.ice]!.rezzed).toBe(true);
      expect(result.state.corp.credits).toBe(0);
      expect(result.state.activeSide).toBe("runner");
      expect(
        replayEvents(
          initial,
          result.state.eventLog.slice(initial.eventLog.length),
        ),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(result.state),
      });
    }
  });
  it("opens a chosen forced-rez payment under its original choice and returns to the actual Runner main phase", () => {
    const forced = CARD_DEFINITIONS.find(
      (d) => d.title === "Forged Activation Orders",
    )!;
    const f = reserveFixture({
      agendas: 0,
      station: true,
      main: true,
      cash: 0,
      extraRunnerIds: [forced.id],
    });
    let state = toRunnerTurnFromCorpMain(f.state);
    state.runner.credits = 10;
    const event = moveRunnerCardToGrip(state, forced.id),
      initial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    state = applyChoice(
      state,
      "runner",
      state.pendingChoice!.options.find((o) => o.value === f.ice)!.id,
    );
    state = applyChoice(state, "corp", "rez_ice");
    expect(state.pendingChoice?.corpIceRezPayment?.creditCost).toBe(3);
    expect(
      JSON.stringify(toPublicEventForSide(state.eventLog.at(-1)!, "runner")),
    ).not.toContain("Wall of Static");
    const result = reservePayment(state, [[f.station!, 3]]);
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (!result.ok) return;
    expect(result.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(result.state.corp.credits).toBe(0);
    expect(result.state.corp.archives).toContain(f.station);
    expect(result.state.cardInstances[f.station!]!.counters?.bit ?? 0).toBe(0);
    expect(result.state.activeSide).toBe("runner");
    expect(result.state.run).toBeUndefined();
    expect(getLegalActions(result.state, "runner").length).toBeGreaterThan(0);
    const replay = replayEvents(
      initial,
      result.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  });
  it("keeps mandatory agenda-point costs distinct from all hosted ICE rez credits", () => {
    const glacier = CARD_DEFINITIONS.find((d) => d.title === "Glacier")!;
    const noPoints = reserveFixture({
      agendas: 0,
      station: true,
      cash: 0,
      iceTitle: glacier.title,
    });
    expect(
      getLegalActions(noPoints.state, "corp").some((a) => a.type === "rez_ice"),
    ).toBe(false);
    const funded = reserveFixture({ cash: 0, iceTitle: glacier.title });
    const state = apply(funded.state, "corp", (a) => a.type === "rez_ice");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[funded.agendas[0]!]!.agendaPointsSpent).toBe(1);
    expect(state.cardInstances[funded.agendas[0]!]!.counters?.bit).toBe(5);
  });
  it("does not load an agenda when stolen, pay either player's cash or expose it before access", () => {
    const f = reserveFixture({ agendas: 0, main: true, cash: 0 });
    const agenda = putCorpRootInRemote(f.state, 656);
    let state = toRunnerTurnFromCorpMain(f.state);
    const initial = structuredClone(state),
      corpCash = state.corp.credits,
      runnerCash = state.runner.credits;
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    state = apply(state, "runner", (a) => a.type === "access_card");
    state = apply(state, "runner", (a) => a.type === "steal_agenda");
    expect(state.runner.scoreArea).toContain(agenda);
    expect(state.cardInstances[agenda]!.counters?.bit).toBeUndefined();
    expect(state.corp.credits).toBe(corpCash);
    expect(state.runner.credits).toBe(runnerCash);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
  it("excludes a derezzed installed source even when it still has hosted credits", () => {
    const f = reserveFixture({ agendas: 0, station: true, cash: 0 });
    f.state.cardInstances[f.station!]!.rezzed = false;
    f.state.cardInstances[f.station!]!.faceup = false;
    expect(quoteCorpRezCost(f.state, f.ice).canPay).toBe(false);
    expect(
      getLegalActions(f.state, "corp").some((a) => a.type === "rez_ice"),
    ).toBe(false);
    expect(f.state.cardInstances[f.station!]!.counters?.bit).toBe(3);
  });
  it("retains Switch It On, Please's paid action and real three-credit reduction while its separate rez payment is chosen", () => {
    const f = reserveFixture({
      agendas: 1,
      station: true,
      main: true,
      extraCorpIds: [649],
      iceTitle: "Cerberus",
      cash: 0,
    });
    moveCorpCardToHq(f.state, 649);
    const initial = structuredClone(f.state),
      clicks = f.state.corp.clicks;
    let state = apply(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.payload?.targetCardId === f.ice,
    );
    expect(state.corp.clicks).toBe(clicks - 1);
    expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
    expect(state.pendingChoice?.corpIceRezPayment).toMatchObject({
      creditCost: 8,
      regularCreditsAvailable: 0,
    });
    expect(
      JSON.stringify(toPublicEventForSide(state.eventLog.at(-1)!, "runner")),
    ).not.toContain("Cerberus");
    const paid = reservePayment(state, [[f.station!, 3]]);
    expect(paid.ok, !paid.ok ? JSON.stringify(paid.error) : "").toBe(true);
    if (!paid.ok) return;
    state = paid.state;
    expect(state.corp.clicks).toBe(clicks - 1);
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.corp.archives).toContain(f.station);
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit ?? 0).toBe(0);
    expect(state.cardInstances[f.station!]!.counters?.bit ?? 0).toBe(0);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
  it("does not open a reserve payment or consume credits when a normal reduction makes the rez free", () => {
    const f = reserveFixture({ main: true, extraCorpIds: [649], cash: 0 });
    moveCorpCardToHq(f.state, 649);
    const state = apply(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.payload?.targetCardId === f.ice,
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(5);
  });
  it("automatically pays the actual Olivia discount without a quantity choice", () => {
    const discount = CARD_DEFINITIONS.find((d) =>
      cardImplementationForDefinitionId(d.id)?.fortRunWindows?.some(
        (w) => w.kind === "discounted_rez_ice_on_this_fort",
      ),
    )!;
    const f = reserveFixture({
      main: true,
      iceTitle: "Cerberus",
      cash: 0,
      extraCorpIds: [discount.id],
    });
    const source = putCorpRootInRemote(f.state, discount.id),
      old = f.state.corp.servers.find((s) => s.id === "r1")!;
    old.root = old.root.filter((id) => id !== source);
    f.state.corp.servers.find((s) => s.id === "hq")!.root.push(source);
    f.state.cardInstances[source]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "hq",
    };
    f.state.cardInstances[source]!.rezzed = true;
    f.state.cardInstances[source]!.faceup = true;
    let state = toRunnerTurnFromCorpMain(f.state);
    state.corp.credits = 0;
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const initial = structuredClone(state);
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "rez_ice" && a.payload?.discountedRezSourceCardId === source,
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBeUndefined();
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.run?.discountedRezUsedSourceIdsThisRun).toEqual([source]);
    expect(state.run?.temporaryDiscountedRezzedIceIds).toContain(f.ice);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
  it("offers and pays an exact variable rez variant using finite sources", () => {
    const variable = CARD_DEFINITIONS.find(
      (d) =>
        (d.rezCost ?? 0) < 5 &&
        cardImplementationForDefinitionId(d.id)?.variableRez?.kind ===
          "x_strength",
    )!;
    const f = reserveFixture({ iceTitle: variable.title, cash: 0 });
    const offered = getLegalActions(f.state, "corp")
      .filter(
        (a) =>
          a.type === "rez_ice" &&
          a.costs.reduce((n, c) => n + (c.credits ?? 0), 0) > 0,
      )
      .at(-1)!;
    expect(offered).toBeDefined();
    const price = offered.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
      value = offered.payload!.variableRezValue;
    const variableRule = cardImplementationForDefinitionId(variable.id)!.variableRez!;
    expect(variableRule.kind).toBe("x_strength");
    if (variableRule.kind !== "x_strength") throw Error("fixture must use X strength");
    expect(price).toBe((variable.rezCost ?? 0) + Number(value) * variableRule.additionalCostPerValue);
    const state = apply(
      f.state,
      "corp",
      (a) => a.actionId === offered.actionId,
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.ice]!.variableIceState?.value).toBe(value);
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit ?? 0).toBe(
      5 - price,
    );
  });
  it("does not treat the ICE reserve as credits for a root rez, advance, installation or unrelated operation", () => {
    const f = reserveFixture({ main: true, cash: 0, extraCorpIds: [649, 541] });
    const node = putCorpRootInRemote(f.state, 541);
    expect(quoteCorpRootRezCost(f.state, node).canPay).toBe(false);
    expect(quoteCorpRezCost(f.state, f.ice).canPay).toBe(true);
    const agenda = putCorpRootInRemote(f.state, 656);
    const actions = getLegalActions(f.state, "corp");
    expect(
      actions.some((a) => a.type === "rez_card" && a.source === node),
    ).toBe(false);
    expect(
      actions.some((a) => a.type === "advance_card" && a.source === agenda),
    ).toBe(false);
    expect(f.state.corp.credits).toBe(0);
    expect(f.state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(5);
  });
  it("rezzes both copies at zero credits, adding three to each separate reserve", () => {
    const f = reserveFixture({ agendas: 0, main: true, cash: 0 });
    const first = putCorpRootInRemote(f.state, 657);
    f.state.cardInstances[first]!.counters = { bit: 2 };
    const second = addCorpCardToHqForTest(f.state, 657, "second_rack");
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "corp",
      (a) => a.type === "rez_card" && a.source === first,
    );
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === second &&
        a.payload?.serverId === "new_remote",
    );
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === second,
    );
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[first]!.counters?.bit).toBe(5);
    expect(state.cardInstances[second]!.counters?.bit).toBe(3);
    expect(state.cardInstances[first]!.rezzed).toBe(true);
    expect(state.cardInstances[second]!.rezzed).toBe(true);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
  it("revalidates actual sources, current costs and state version when the payment is submitted", () => {
    const f = reserveFixture({ agendas: 0, station: true }),
      state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    const drift = structuredClone(state);
    drift.cardInstances[f.station!]!.counters = { bit: 4 };
    expect(reservePayment(drift, [[f.station!, 3]]).ok).toBe(false);
    const gone = structuredClone(state);
    gone.cardInstances[f.station!]!.rezzed = false;
    expect(reservePayment(gone, [[f.station!, 3]]).ok).toBe(false);
    const action = getLegalActions(state, "corp")[0]!;
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion - 1,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: [],
          selectedOptionAmounts: [],
        },
      }).ok,
    ).toBe(false);
    expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
    expect(state.cardInstances[f.station!]!.counters?.bit).toBe(3);
  });
  it("loads five on score and automatically pays without a quantity choice", () => {
    const f = reserveFixture();
    expect(f.state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(5);
    expect(f.state.corp.credits).toBe(0);
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.ice,
    );
    expect(state.corp.credits).toBe(0);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(2);
    expect(state.corp.scoreArea).toContain(f.agendas[0]);
    expect(state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
  it("offers optional zero use and preserves every reserve when the normal pool pays", () => {
    const f = reserveFixture({ agendas: 0, station: true, cash: 3 });
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    const result = reservePayment(state, []);
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (!result.ok) return;
    expect(result.state.corp.credits).toBe(0);
    for (const id of f.agendas)
      expect(result.state.cardInstances[id]!.counters?.bit).toBe(5);
    expect(result.state.cardInstances[f.station!]!.counters?.bit).toBe(3);
  });
  it("combines chosen partial amounts from several sources and normal credits without draining other sources", () => {
    const f = reserveFixture({ agendas: 2, station: true, cash: 1 });
    f.state.cardInstances[f.agendas[0]!]!.counters = { bit: 1 };
    f.state.cardInstances[f.agendas[1]!]!.counters = {};
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    const result = reservePayment(state, [[f.station!, 1]]);
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (!result.ok) return;
    expect(result.state.corp.credits).toBe(0);
    expect(result.state.cardInstances[f.agendas[0]!]!.counters?.bit ?? 0).toBe(
      0,
    );
    expect(result.state.cardInstances[f.agendas[1]!]!.counters?.bit ?? 0).toBe(
      0,
    );
    expect(result.state.cardInstances[f.station!]!.counters?.bit).toBe(2);
  });
  it("trashes an exhausted installed source after payment while retaining exhausted scored sources", () => {
    const f = reserveFixture({ station: true, iceTitle: "Cerberus", cash: 3 });
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    const result = reservePayment(state, [[f.station!, 3]]);
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (!result.ok) return;
    expect(result.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(result.state.corp.archives).toContain(f.station);
    expect(result.state.corp.scoreArea).toContain(f.agendas[0]);
    expect(
      result.state.cardInstances[f.agendas[0]!]!.counters?.bit,
    ).toBeUndefined();
    expect(result.state.corp.credits).toBe(0);
  });
  it("does not reveal the unrezzed ICE or mutate the source while its payment choice is open", () => {
    const f = reserveFixture({ agendas: 0, station: true });
    const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    expect(
      getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!.ice[0]!
        .known,
    ).toBe(false);
    const event = toPublicEventForSide(state.eventLog.at(-1)!, "runner");
    expect(JSON.stringify(event)).not.toContain(f.iceDefinition.title);
    expect(state.cardInstances[f.station!]!.counters?.bit).toBe(3);
    const result = reservePayment(state, [[f.station!, 3]]);
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (result.ok)
      expect(result.state.eventLog.at(-1)!.publicPayload).toMatchObject({
        actionType: "rez_ice",
        cardDefinitionId: f.iceDefinition.id,
      });
  });
  it.each(
    (
      [
        [],
        [["bad", 1]],
        [["source", 6]],
        [["source", 4]],
        [["source", 1.5]],
        [["source", -1]],
        [
          ["source", 1],
          ["source", 2],
        ],
      ] as [string, number][][]
    ).map((entries) => ({ entries })),
  )(
    "rejects invalid or insufficient allocation $entries atomically",
    ({ entries }) => {
      const f = reserveFixture({ agendas: 0, station: true });
      const state = apply(f.state, "corp", (a) => a.type === "rez_ice");
      const before = hashState(state);
      const result = reservePayment(
        state,
        entries.map(([id, amount]) => [
          id === "source" ? f.station! : id,
          amount,
        ]),
      );
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(before);
    },
  );
});
