import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  installRunnerResourceForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  reserveFixture,
  reservePayment,
} from "../../../../tests/cards/rez-reserves/fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";

import { encounterTax } from "./model/run-credit-payment";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const cases = [
  "rezzed",
  "rez",
  "unpaid",
  "rezzedUnpaid",
  "bank",
  "reserve",
  "reserveBank",
  "reserveUnpaid",
  "badPublicity",
  "root",
  "rootBank",
  "rootUnpaid",
] as const;

it.each(cases)("binds the encounter tax to the Runner after %s", (mode) => {
  const foreign = mode.startsWith("root");
  const rezzed = foreign || mode.startsWith("rezzed");
  const station = mode.startsWith("reserve");
  const bank = mode.toLowerCase().endsWith("bank");
  const unpaid = mode.toLowerCase().endsWith("unpaid");
  const bp = mode === "badPublicity" ? 1 : 0;
  const f = reserveFixture({
    main: true,
    iceTitle: "Simple Barrier ICE",
    agendas: 0,
    cash: 20,
    station,
    extraCorpIds: foreign ? [434, 535] : [434],
    extraRunnerIds: [191],
  });
  const outer = putCorpIceOnServer(f.state, "hq", 434);
  const root = foreign ? putCorpRootInRemote(f.state, 535) : undefined;
  if (rezzed)
    Object.assign(f.state.cardInstances[f.ice]!, {
      rezzed: true,
      faceup: true,
    });
  const initial = toRunnerTurnFromCorpMain(f.state);
  initial.runner.credits = bank || unpaid ? 1 : 5;
  initial.corp.badPublicity = bp;
  if (bank) installRunnerResourceForTest(initial, 191);
  const started = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const outerRez = apply(
    started,
    "corp",
    (a) => a.type === "rez_ice" && a.source === outer,
  );
  function confirm(state: typeof initial, useStation: boolean) {
    const result = reservePayment(state, useStation ? [[f.station!, 1]] : []);
    if (!result.ok) throw Error(result.error.message);
    return result.state;
  }
  const outerEntered = foreign
    ? apply(outerRez, "corp", (a) => a.type === "decline_rez")
    : station
      ? confirm(outerRez, false)
      : outerRez;
  const passed = apply(
    outerEntered,
    "runner",
    (a) => a.type === "continue_run",
  );
  expect(passed.run?.encounterTaxForFutureIce).toBe(2);
  const approach = apply(passed, "runner", (a) => a.type === "continue_run");
  const selected = foreign
    ? apply(approach, "corp", (a) => a.type === "rez_card" && a.source === root)
    : rezzed
      ? approach
      : apply(
          approach,
          "corp",
          (a) => a.type === "rez_ice" && a.source === f.ice,
        );
  const first = station ? confirm(selected, true) : selected;
  if (station) {
    expect(selected.pendingChoice?.source).toBe("corp.ice_rez_payment");
    expect(
      selected.eventLog.at(-1)!.publicPayload.encounterTaxForFutureIce,
    ).toBeUndefined();
    expect(
      selected.eventLog.at(-1)!.publicPayload.runCreditPayments,
    ).toBeUndefined();
    expect(first.corp.credits).toBe(approach.corp.credits - 2);
    expect(first.cardInstances[f.station!]!.counters?.bit ?? 0).toBe(
      selected.cardInstances[f.station!]!.counters!.bit! - 1,
    );
  }
  if (bank) {
    expect(first.runner.credits).toBe(1);
    expect(first.run?.pendingEncounterEntryIceId).toBe(f.ice);
    expect(getLegalActions(first, "runner").map((a) => a.type)).toEqual([
      "activated_card_ability",
    ]);
  }
  const funded = bank
    ? apply(first, "runner", (a) => a.type === "activated_card_ability")
    : first;
  const result = bank
    ? apply(funded, "runner", (a) => a.type === "continue_run")
    : first;
  if (unpaid) expect(result.run).toBeUndefined();
  else expect(result.run?.encounteredIceId).toBe(f.ice);
  expect(result.runner.credits).toBe(unpaid ? 1 : bank ? 2 : 3 + bp);
  expect(result.run?.badPublicityCredits ?? 0).toBe(0);
  const steps = result.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["runner", "corp", "observer"] as const) {
    const read = (state: typeof initial) =>
      side === "observer"
        ? state.eventLog
            .slice(-steps.length)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(state, side).publicEvents.slice(-steps.length);
    const events = read(result);
    expect(read(replay.state)).toEqual(events);
    const paid = events.at(-1)!;
    const p = paid.publicPayload;
    const opening = bank ? events.at(-3)! : undefined;
    if (foreign)
      expect((opening ?? paid).publicPayload).toMatchObject({
        actionType: "rez_card",
        cardDefinitionId: 535,
        serverId: "r1",
        encounterTaxServerId: "hq",
      });
    if (opening) {
      expect(opening.publicPayload).toMatchObject({
        actor: "corp",
        actionType: foreign ? "rez_card" : "rez_ice",
        runnerCostPenaltySupportWindowOpened: true,
        encounterTaxForFutureIce: 2,
        encounterTaxSource: 434,
        targetIceDefinitionId: 589,
      });
      expect(encounterTax(opening)).toMatchObject({
        status: "pending",
        server: "hq",
        source: 434,
        ice: 589,
        due: 2,
      });
      expect(opening.publicPayload.encounterTaxPaid).toBeUndefined();
      expect(opening.publicPayload.runCreditPayments).toBeUndefined();
      expect(p.runnerCostPenaltySupportWindowId).toBe(
        opening.publicPayload.runnerCostPenaltySupportWindowId,
      );
    }
    if (station)
      expect((opening ?? paid).publicPayload).toMatchObject({
        corpIceRezHostedCreditsPaid: 1,
        corpIceRezRegularCreditsPaid: 2,
        rezCostPaid: 3,
      });
    expect(p).toMatchObject({
      actor: bank || (rezzed && !foreign) ? "runner" : "corp",
      serverId: foreign && !bank ? "r1" : "hq",
      encounterTaxServerId: "hq",
      encounterTaxForFutureIce: 2,
      encounterTaxSource: 434,
      targetIceDefinitionId: 589,
      encounterTaxPaid: unpaid ? 0 : 2,
      result: unpaid ? "ended" : "continued",
    });
    expect(publicChronicleCardDefinitionIds(paid)).toEqual(
      expect.arrayContaining([434, 589]),
    );
    expect(encounterTax(paid)).toMatchObject({
      status: unpaid ? "unpaid" : "paid",
      source: 434,
      ice: 589,
      server: "hq",
      due: 2,
      ...(!unpaid
        ? {
            payment: {
              payer: "runner",
              total: 2,
              poolCredits: 2 - bp,
              badPublicityCredits: bp,
            },
          }
        : {}),
    });
    if (mode === "reserve" && side === "runner") {
      const invalid = structuredClone(paid);
      delete invalid.publicPayload.encounterTaxServerId;
      expect(() => encounterTax(invalid)).toThrow(
        "chronicle_encounter_tax_context_invalid",
      );
      Object.assign(invalid.publicPayload, {
        encounterTaxServerId: "new_remote",
      });
      expect(() => encounterTax(invalid)).toThrow(
        "chronicle_encounter_tax_context_invalid",
      );
      const bad = structuredClone(paid);
      bad.publicPayload.runCreditPayments!.push(...p.runCreditPayments!);
      expect(() => encounterTax(bad)).toThrow(
        "chronicle_encounter_tax_payment_unbound",
      );
      delete bad.publicPayload.runCreditPayments;
      expect(() => encounterTax(bad)).toThrow(
        "chronicle_encounter_tax_payment_unbound",
      );
      delete bad.publicPayload.encounterTaxSource;
      expect(() => encounterTax(bad)).toThrow(
        "chronicle_encounter_tax_context_invalid",
      );
    }
    if (unpaid) expect(p.runCreditPayments).toBeUndefined();
    else
      expect(p.runCreditPayments).toEqual([
        {
          purpose: "encounterTax",
          runId: started.run!.runId,
          amount: 2,
          poolCredits: 2 - bp,
          hiddenHostedCredits: 0,
          temporaryCredits: 0,
          badPublicityCredits: bp,
          reserves: [],
        },
      ]);
  }
});
