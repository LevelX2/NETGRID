import { expect, it } from "vitest";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, PublicEventPayload, PublicGameEvent } from "@netgrid/shared";
import { MECHANIC_SMOKE_DECKS, apply, applyChoice, applyChoices, moveCorpCardToArchives, moveCorpCardToHq, putCorpRootInRemote, installRunnerProgramForTest, installRunnerResourceForTest, putCorpIceOnServer, putRunnerCardOnTopOfStack, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";
import { formatChronicleEvent } from "../features/chronicle/chronicle";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { temporaryProgramInstall } from "../../../packages/engine/src/test-fixtures/temporary-program-install";
import corpus from "./__fixtures__/chronicle-localization-corpus.json";
import { archivesRevealFromLatestEvent } from "../features/actions/access-review-derivation";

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

it.each(["stack", "heap"] as const)("keeps the public %s temporary-install origin (native)", origin => {
  const { installed } = temporaryProgramInstall(origin);
  const expected = origin === "stack"
    ? ["aus dem Stack", "from the Stack", "depuis la Pile"]
    : ["aus der Ablage", "from the Heap", "depuis le Tas"];
  for (const side of sides) for (const [i, locale] of locales.entries()) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(installed.eventLog.at(-1)!))
      : getPlayerView(installed, side).publicEvents.at(-1)!;
    const view = presentation(listPublicCardViews(), locale, side), item = view.show(event);
    expect(item.diagnostic).toBeUndefined();
    expect(item.resultLines?.find(row => row.key === "temporary:installed")?.text).toContain(expected[i]);
    expect(item.resultLines?.find(row => row.key === "temporary:laterReturn")?.text).toBe(view.translate("details.returnsAtTurnEnd"));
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

it("rejects an unbound temporary origin fact instead of inventing it (synthetic)", () => {
  const event = synthetic(116, { searchReveal: "invented" });
  const view = presentation(listPublicCardViews(), "de", "runner");
  const item = view.show(event);
  expect(item.diagnostic).toBe("temporary-program-install-invalid");
  expect(item.resultLines?.some(row => row.key === "temporary:installed")).not.toBe(true);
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


it.each([0, 1, 2])("keeps the common agenda grammar and published names for %i reveals (synthetic)", count => {
  const ids = ["588", "415"].slice(0, count).join(",");
  const names = ["Simple Agenda", "Hostile Takeover"].slice(0, count).join("||");
  const event = synthetic(106, { sourceDefinitionId: 526, revealedCount: count, gainedCredits: count,
    publicRevealDefinitionIds: ids, publicRevealTitles: names });
  for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, "runner");
    const item = view.show(event);
    const expected = locale === "de" ? ["keine Agenda", "eine Agenda", "2 Agenden"]
      : locale === "en" ? ["no agendas", "one agenda", "2 agendas"] : ["aucun projet", "un projet", "2 projets"];
    expect(item.title).toContain(expected[count]);
    if (count === 0) {
      expect(item.description).toBeUndefined();
      expect(item.title).not.toContain("0 Credit");
    } else {
      const cards = { ...view.cardPresentationsById };
      delete cards[415];
      const partial = formatChronicleEvent(event, "runner", { cardPresentationsById: cards, translate: view.translate });
      expect(partial.description).toContain(cards[588]!.title);
      if (count === 2) expect(partial.description).toContain("Hostile Takeover");
    }
  }
});

it("rejects conflicting public reveal lists instead of shortening them (synthetic)", () => {
  const event = synthetic(106, { revealedCount: 2, gainedCredits: 2,
    publicRevealDefinitionIds: "588,415", publicRevealTitles: "Simple Agenda" });
  const view = presentation(listPublicCardViews(), "de", "runner");
  expect(() => view.show(event)).toThrow("chronicle_revealed_card_titles_unbound");
});

it("keeps Short Circuit's actual public reveal in every language (synthetic)", () => {
  const row = corpus.cases.find(row => row.payload.actionType === "resolve_choice" && row.payload.hiddenZoneAction === "v1911_short_circuit_search" && row.payload.publicRevealDefinitionId !== undefined)!;
  const event = synthetic(row.id);
  for (const [i, locale] of locales.entries()) {
    const view = presentation(listPublicCardViews(), locale, "runner"), item = view.show(event);
    expect(item.title).toContain(["vorgezeigt", "revealed", "révélé"][i]);
  }
});

it.each(["review", "finish"] as const)("keeps the exposed target and its exact position at %s (synthetic)", step => {
  const event = synthetic(95, { hiddenZoneAction: "expose_installed_card_" + step });
  for (const side of sides) for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, side), item = view.show(event);
    expect(item.cardDefinitionId).toBe(606);
    expect(item.cardTitle).toBe("Simple Upgrade");
    expect(item.title).toContain(locale === "fr" ? "racine 1" : "Root 1");
    expect(item.title).toContain("Remote 1".replace("Remote", view.translate("server.remote")));
  }
});

it("keeps every exposed card paired with its position and rejects shifted lists (synthetic)", () => {
  const row = corpus.cases.find(row => row.payload.hiddenZoneAction === "multi_expose_installed_corp_cards");
  if (!row) throw Error("expose_corpus_case_missing");
  const event = synthetic(row.id);
  for (const side of sides) for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, side), text = view.show(event).description;
    expect(text).toContain("Simple Barrier ICE" + " (HQ ICE 1)");
    expect(text).toContain("Simple Economy Asset" + " (Remote 1 Root 1)");
    const broken = { ...event, publicPayload: { ...event.publicPayload, exposedServerLabels: "HQ ICE 1" } };
    expect(() => view.show(broken)).toThrow("chronicle_exposed_positions_unbound");
  }
});

it.each([115, 127])("keeps the actual public Stack reveal beside installation phase %i (synthetic)", id => {
  const event = synthetic(id, { sourceDefinitionId: 271, publicRevealKind: "reveal" });
  for (const side of sides) for (const [i, locale] of locales.entries()) {
    const view = presentation(listPublicCardViews(), locale, side), item = view.show(event);
    expect(item.description).toContain(["aus dem Stack vorgezeigt", "revealed from the Stack", "révélé depuis la Pile"][i]);
    expect(item.description).toContain("Simple Decoder");
    if (id === 127) expect(item.title).toContain(locale === "fr" ? "UM" : "MU");
    else expect(item.title).toContain(testCardTitle(271, locale));
  }
});

it("preserves the whole public Archives reveal with a partially loaded catalog (synthetic)", () => {
  const event = synthetic(180);
  for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, "runner");
    const item = formatChronicleEvent(event, "runner", {
      translate: view.translate, cardPresentationsById: {
        22: { title: testCardTitle(22, locale) }, 491: { title: testCardTitle(491, locale) },
      },
    });
    expect(item.description).toContain("Fire Wall");
    expect(item.description).toContain(testCardTitle(491, locale));
  }
});

it("keeps the newly opened dice choice and actual rolled/queued amounts (synthetic)", () => {
  const event = { ...synthetic(95), publicPayload: {
    actor: "runner", actionType: "resolve_choice", sourceDefinitionId: 316,
    v1921RunnerEventAbility: "random_dice_loop", randomDiceLoopRolls: "1",
    randomDiceSplitGainedCredits: 0, randomDiceSplitSetAsideDice: 2,
    randomDiceLoopRolledDice: 1, randomDiceLoopQueuedBeforeRolls: 2,
    randomDiceLoopRemainingDice: 1, randomDiceSplitChoiceOpened: true,
  } } satisfies PublicGameEvent;
  for (const side of sides) for (const [i, locale] of locales.entries()) {
    const item = presentation(listPublicCardViews(), locale, side).show(event);
    expect(item.description).toContain(["1 von 2", "1 of 2", "1 des 2"][i]);
    expect(item.description).toContain(["weitere Entscheidung", "another choice", "autre choix"][i]);
    expect(item.description).not.toContain("abgeschlossen");
  }
});

it.each([0, 1, 2])("keeps the top-five reveal and one actual shuffle for %i chosen programs (synthetic)", count => {
  const event = synthetic(345, {
    selectedCount: count, publicRevealDefinitionIds: [591, 597].slice(0, count).join(","),
    publicRevealDefinitionId: count ? 591 : undefined,
  });
  for (const side of sides) for (const [i, locale] of locales.entries()) {
    const view = presentation(listPublicCardViews(), locale, side), item = view.show(event);
    const shuffle = view.translate("details.stackShuffled");
    expect(item.description?.split(shuffle).length).toBe(2);
    expect(item.title).not.toContain(": .");
    if (count) {
      expect(item.title).toContain("Simple Decoder");
      expect(item.title).toContain(["vorgezeigt", "reveal", "révéler"][i]);
    }
  }
});

function nativeArchivesRecovery(source: 22 | 1014) {
  let state = createGameAfterSetup({
    seed: "chronicle-public-archives-titles-" + source,
    runnerDeck: MECHANIC_SMOKE_DECKS.hiddenZone.runner,
    corpDeck: { id: "archive-titles", name: "Archive titles", side: "corp", identity: 3,
      cards: [...[22, 1014, 457, 491, 586].map(id => ({ id, quantity: 1 })),
        { id: 588, quantity: 10 }, { id: 596, quantity: 10 }] },
  });
  state = apply(state, "corp", action => action.type === "mandatory_draw");
  state.corp.credits = 20;
  const recovered = source === 1014 ? [586] : [457, 491];
  const targets = recovered.map(id => moveCorpCardToArchives(state, id));
  const card = source === 1014 ? putCorpRootInRemote(state, source) : moveCorpCardToHq(state, source);
  if (source === 1014) {
    state.cardInstances[card]!.faceup = true;
    state.cardInstances[card]!.rezzed = true;
  }
  const initial = structuredClone(state);
  state = apply(state, "corp", action => action.source === card &&
    (source === 1014 ? action.payload?.corpAbility === "recover_installed_source_archives_card" : action.type === "play_operation"));
  const selected = targets.map(id => {
    const option = state.pendingChoice!.options.find(option => option.value === id);
    if (!option) throw Error("native_archives_target_missing");
    return option.id;
  });
  state = applyChoices(JSON.parse(JSON.stringify(state)), "corp", selected);
  return { initial, state, recovered };
}

it.each([22, 1014] as const)("keeps native public Archive names and comma titles for source %i", source => {
  const { initial, state, recovered } = nativeArchivesRecovery(source);
  const expected = recovered.map(id => testCardTitle(id, "en")).join("|");
  expect(state.eventLog.at(-1)!.publicPayload.archivesRevealTitles).toBe(expected);
  const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  for (const side of sides) {
    const read = (actual: GameState) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(actual.eventLog.at(-1)!))
      : getPlayerView(actual, side).publicEvents.at(-1)!;
    const event = read(state);
    expect(read(replay.state)).toEqual(event);
    expect(event.publicPayload.archivesRevealDefinitionIds).toBe(recovered.join(","));
    expect(JSON.stringify(event)).not.toMatch(/privatePayload|selectedCardIds/);
    for (const locale of locales) {
      const view = presentation(listPublicCardViews(), locale, side), item = view.show(event);
      expect(item.resultLines).toEqual([{
        key:"archivesRecovery:moved",
        text:view.translate("resultList.archivesRecoveryRevealed",{
          count:recovered.length,cards:recovered.map(id=>testCardTitle(id,locale)).join(", "),
        }),
        cardDefinitionIds:recovered,
      }]);
      for (const id of recovered) expect(view.render([event], "full")).toContain(testCardTitle(id, locale));
      const partial = { ...view.cardPresentationsById };
      for (const id of recovered) delete partial[id];
      const result = formatChronicleEvent(event, side, { translate: view.translate, cardPresentationsById: partial });
      expect(result.resultLines).toEqual([{
        key:"archivesRecovery:moved",
        text:view.translate("resultList.archivesRecoveryRevealed",{
          count:recovered.length,cards:recovered.map(id=>testCardTitle(id,"en")).join(", "),
        }),
        cardDefinitionIds:recovered,
      }]);
    }
  }
});

it("keeps a comma title as one Archive-review card without a catalog (synthetic)", () => {
  const event = { ...synthetic(95), publicPayload: {
    actor: "runner", actionType: "start_run", serverId: "archives", hiddenZoneAction: "archives_breach_reveal",
    archivesRevealCount: 2, archivesRevealDefinitionIds: "586,457",
    archivesRevealTitles: "Washington, D.C., City Grid|Fire Wall",
  } } satisfies PublicGameEvent;
  const review = archivesRevealFromLatestEvent(event, {}, "runner");
  expect(review?.revealedCards?.map(card => card.title)).toEqual(["Washington, D.C., City Grid", "Fire Wall"]);
});

it("uses the published Gypsy Agenda ID and whole reveal list even with a partial catalog (synthetic)", () => {
  const event = { ...synthetic(95), publicPayload: {
    actor: "runner", actionType: "resolve_choice", sourceDefinitionId: 42,
    accessReplacement: "reveal_rd_until_agenda_store_in_hq", hiddenZoneAction: "gypsy_schedule_analyzer_reveal_next",
    publicRevealDefinitionIds: "596,588", publicRevealTitles: "Simple Economy Operation||Simple Agenda",
    revealedAgendaDefinitionIds: "588", revealedCount: 2,
  } } satisfies PublicGameEvent;
  for (const side of sides) for (const locale of locales) {
    const view = presentation(listPublicCardViews(), locale, side);
    const item = formatChronicleEvent(event, side, { translate: view.translate,
      cardPresentationsById: { 42: { title: testCardTitle(42, locale) }, 596: { title: "Simple Economy Operation" } } });
    expect(item.title).toContain("Simple Agenda");
    expect(item.description).toContain("Simple Economy Operation, Simple Agenda");
    expect(item.description).toContain(view.translate("details.gypsyAgendaPending"));
    expect(item.description).not.toContain(view.translate("details.gypsyContinuePending"));
  }
});
