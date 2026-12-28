import { expect, it } from "vitest";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, PublicEventPayload, PublicGameEvent } from "@netgrid/shared";
import { MECHANIC_SMOKE_DECKS, apply, applyChoice, installRunnerProgramForTest, installRunnerResourceForTest, putCorpIceOnServer, putRunnerCardOnTopOfStack, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import corpus from "./__fixtures__/chronicle-localization-corpus.json";

function synthetic(id: number, patch: PublicEventPayload = {}): PublicGameEvent {
  const row = corpus.cases.find(row => row.id === id);
  if (!row) throw Error("choice_corpus_case_missing");
  return { eventId: 1, type: "resolve_choice", stateVersionBefore: 4, stateVersionAfter: 5,
    publicPayload: { ...row.payload, ...patch } as PublicEventPayload };
}
const locales = ["de", "en", "fr"] as const;
const sides = ["corp", "runner", "observer"] as const;

it.each([
  ["insufficient_credits", ["nicht genügend Credits", "not enough credits", "pas assez de crédits"]],
  ["insufficient_memory", ["nicht genügend MU", "not enough MU", "pas assez de MU"]],
  ["unique_already_installed", ["bereits installiert", "already installed", "déjà installé"]],
] as const)("preserves the explicit %s installation reason (synthetic)", (reason, words) => {
  const event = synthetic(126, { installBlockedReason: reason });
  for (const side of sides) for (const [i, locale] of locales.entries()) {
    const view = presentation(listPublicCardViews(), locale, side);
    expect(view.show(event).description).toContain(words[i]);
    expect(view.render([event], "full")).toContain(words[i]);
  }
});

it.each(["public", "hidden"] as const)("keeps the public %s temporary-install origin (synthetic)", reveal => {
  const event = synthetic(116, { searchReveal: reveal, shuffled: reveal === "public" });
  const expected = reveal === "public"
    ? ["aus dem Stack", "from the Stack", "depuis la Pile"]
    : ["aus der Ablage", "from the Heap", "depuis le Tas"];
  for (const side of sides) for (const [i, locale] of locales.entries()) {
    const view = presentation(listPublicCardViews(), locale, side), item = view.show(event);
    expect(item.title).toContain(expected[i]);
    expect(item.description).toContain(view.translate("details.returnsAtTurnEnd"));
  }
});

it("keeps each installed Purge ICE bound to its actual fort (synthetic)", () => {
  const event = synthetic(369);
  for (const side of sides) for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, side);
    const ice = testCardTitle(486, locale), fort = view.translate("server.rd");
    const relation = locale === "de" ? ice + " vor " + fort
      : locale === "en" ? ice + " protecting " + fort : ice + " devant " + fort;
    expect(view.show(event).description).toContain(relation);
    expect(view.render([event], "full")).toContain(relation);
  }
});

function nativePostBidWindow(successCancel = false) {
  let state = toRunnerTurn(createGameAfterSetup({
    seed: "spotcheck-trace-post-bid-link", traceRulesProfile: "classic_blind",
    runnerDeck: { id: "choice-facts-runner", name: "Choice facts", side: "runner", identity: 587,
      cards: [{ id: 275, quantity: 1 }, { id: 393, quantity: 1 }, { id: 595, quantity: 10 },
        ...(successCancel ? [{ id: 187, quantity: 1 }] : [])] },
    corpDeck: { id: "choice-facts-corp", name: "Choice facts", side: "corp", identity: 3,
      cards: [{ id: 455, quantity: 1 }, { id: 588, quantity: 6 }, { id: 596, quantity: 6 }] },
  }));
  state.runner.credits = state.corp.credits = 10;
  const signpost = installRunnerProgramForTest(state, 275);
  const springboard = installRunnerResourceForTest(state, 393);
  const ice = putCorpIceOnServer(state, "rd", 455);
  if (successCancel) installRunnerResourceForTest(state, 187);
  const initial = structuredClone(state);
  state = apply(state, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  state = apply(state, "corp", a => a.type === "rez_ice" && a.source === ice);
  state = apply(state, "runner", a => a.type === "continue_run");
  state = applyChoice(state, "corp", "bid_2");
  state = applyChoice(state, "runner", "bid_0");
  return { state, initial, signpost, springboard };
}

it("keeps native post-bid Link totals and the next open choice beside its payment", () => {
  const f = nativePostBidWindow(), { initial, signpost, springboard } = f;
  let state = applyChoice(f.state, "runner", "trace_link_" + signpost);
  expect(state.trace).toMatchObject({ status: "post_bid_link", runnerLink: 2, runnerStrength: 2, postBidLinkBonus: 2 });
  expect(state.pendingChoice!.options.map(o => o.id)).toContain("trace_link_" + springboard);
  const opened = state;
  state = applyChoice(JSON.parse(JSON.stringify(state)), "runner", "trace_link_" + springboard);
  expect(state.trace).toBeUndefined();
  expect(state.runner.credits).toBe(8);
  const cards = listPublicCardViews();
  for (const [step, link, next] of [[opened, 2, true], [state, 3, false]] as const) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of sides) {
      const read = (actual: GameState) => side === "observer"
        ? spectatorEvent(projectEngineEventToPublicEvent(actual.eventLog.at(-1)!))
        : getPlayerView(actual, side).publicEvents.at(-1)!;
      const event = read(step);
      expect(read(replay.state)).toEqual(event);
      expect(JSON.stringify(event.publicPayload)).not.toMatch(/executionStack|privatePayload|postBidLinkUsedCardIds/);
      for (const [i, locale] of locales.entries()) {
        const view = presentation(cards, locale, side), item = view.show(event);
        const status = [
          "Runner-Link: " + link + "; Runner-Stärke: " + link + "; Linkbonus insgesamt: " + link,
          "Runner link: " + link + "; Runner strength: " + link + "; total Link bonus: " + link,
          "Liaison Runner : " + link + " ; force Runner : " + link + " ; bonus de liaison total : " + link,
        ][i]!;
        expect(item.description).toContain(status);
        const question = ["Weitere Linkwahl geöffnet.", "Another Link choice opened.", "Un autre choix de liaison est ouvert."][i]!;
        expect(item.description?.includes(question)).toBe(next);
        expect(view.render([event], "full")).toContain(status);
      }
    }
  }
});


it.each([
  ["reason", () => synthetic(126, { installBlockedReason: "invented" }), "chronicle_program_install_blocked_reason_invalid"],
  ["temporary origin", () => synthetic(116, { searchReveal: "invented" }), "chronicle_temporary_program_origin_missing"],
  ["Purge location", () => synthetic(369, { installedIceServerLabels: "" }), "chronicle_security_purge_install_locations_invalid"],
  ["Link progress", () => {
    const event = synthetic(355);
    delete event.publicPayload.runnerStrength;
    return event;
  }, "chronicle_post_bid_link_progress_missing"],
] as const)("rejects an unbound %s fact instead of inventing it (synthetic)", (_name, input, error) => {
  const view = presentation(listPublicCardViews(), "de", "runner");
  expect(() => view.show(input())).toThrow(error);
});

it("keeps two equal Purge ICE definitions paired with different public forts (synthetic)", () => {
  const event = synthetic(369, {
    revealedCount: 4, revealedIceCount: 2, installedIceCount: 2,
    publicRevealDefinitionIds: "486,486,596,594", installedIceDefinitionIds: "486,486",
    installedIceServerLabels: "R&D,HQ",
  });
  for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, "runner");
    const ice = testCardTitle(486, locale), description = view.show(event).description!;
    const relation = (fort: string) => locale === "de" ? ice + " vor " + fort
      : locale === "en" ? ice + " protecting " + fort : ice + " devant " + fort;
    const first = relation(view.translate("server.rd")), second = relation(view.translate("server.hq"));
    expect(description).toContain(first + "; " + second);
  }
});

it("rejects an unaffordable SMC selection before emitting an installation result", () => {
  let state = toRunnerTurn(createGameAfterSetup({
    seed: "choice-facts-smc-blocked",
    runnerDeck: { ...MECHANIC_SMOKE_DECKS.globalModifiers.runner, cards: [
      ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards.filter(c => ![271, 591].includes(c.id)),
      { id: 271, quantity: 1 }, { id: 591, quantity: 1 },
    ] }, corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
  }));
  const source = installRunnerProgramForTest(state, 271);
  const target = putRunnerCardOnTopOfStack(state, 591);
  state.runner.credits = 0;
  state.runner.memoryLimit = 8;
  const initial = structuredClone(state);
  state = apply(state, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  state = apply(state, "runner", a => a.type === "activated_card_ability" && a.source === source);
  expect(state.runner.heap).toContain(source);
  const option = state.pendingChoice!.options.find(o => o.value === target)!;
  expect(option.selectable).toBe(false);
  const action = getLegalActions(state, "runner").find(a => a.type === "resolve_choice")!;
  const before = hashState(state);
  const result = applyAction(state, {
    matchId: state.matchId, side: "runner", actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [option.id] },
  });
  expect(result.ok).toBe(false);
  expect(hashState(state)).toBe(before);
  expect(state.runner.stack).toContain(target);
  const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  expect(state.eventLog.at(-1)!.publicPayload.installBlockedReason).toBeUndefined();
});


it("keeps the native success-reaction window separate from unclaimed Link progress", () => {
  const f = nativePostBidWindow(true), state = applyChoice(f.state, "runner", "pass");
  expect(state.pendingChoice?.presentationKey).toBe("trace_success_cancel");
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
    traceStep: "post_bid_link",
  });
  expect(state.eventLog.at(-1)!.publicPayload.postBidTraceLinkBonus).toBeUndefined();
  const replay = replayEvents(f.initial, state.eventLog.slice(f.initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  for (const side of sides) {
    const event = side === "observer" ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
      : getPlayerView(state, side).publicEvents.at(-1)!;
    for (const locale of locales) {
      const view = presentation(listPublicCardViews(), locale, side);
      const item = view.show(event);
      expect([item.title, item.description].join(" ")).not.toContain(view.translate("trace.postBidUpdated"));
      expect(() => view.render([event], "full")).not.toThrow();
    }
  }
});
