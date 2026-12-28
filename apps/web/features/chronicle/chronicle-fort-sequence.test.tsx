import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { reserveFixture, reservePayment } from "../../../../tests/cards/rez-reserves/fixture";
import { avoid, chooseValue, fixture } from "../../../../tests/maintenance-window/not-my-address/fixture";
import { ReadingPosition } from "../match-rail/reading-position";
import {
  addCorpCardToHqForTest, addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest, addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply, applyChoice, installRunnerHardwareForTest, keepOnlyCorpArchivesCards,
  putCorpCardOnTopOfRd, toRunnerTurn, v192CardReleaseGame,
  moveRunnerCardToGrip, putCorpIceOnServer, toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chronicleServerLabel } from "./model/chronicle-public-location";
import { chronicleRunGroupFromEvent } from "./model/grouping";
import { accessibleCreditText, markupElementTexts } from "../../test-utils/markup";
import { coalesceActionCues, cueOwnsAction, deriveOpponentActionCues, filterActionCues } from "../../app/action-cues";
import { accessPresentationOwnsActionCue } from "../actions/access-presentation";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { formatChronicleEffectItems, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const catalog = listPublicCardViews();

const variants = ["agenda", "tax", "abort", "redirect", "trapdoor", "dropp", "bonus", "reserve", "win", "winAfterMiss", "trace"] as const;

function resolveSequence(mode: typeof variants[number]) {
  if (mode === "trace") {
    const { state: initial, sources } = fixture();
    const ice = putCorpIceOnServer(initial, "hq", 461);
    addRunnerHandCard(initial, "private-pirate", 174);
    const start = apply(initial, "runner", a => a.type === "play_event" && a.source === "private-pirate");
    const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice);
    const trace = apply(rez, "runner", a => a.type === "continue_run" && a.payload?.encounterContinue === true);
    const pending = chooseValue(chooseValue(trace, 0), 0);
    return replayed(initial, avoid(pending, sources[0]!));
  }
  if (mode === "reserve") {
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
    return replayed(initial, result.state);
  }
  const initial = toRunnerTurn(v192CardReleaseGame("native-chronicle-sequence"));
  initial.runner.credits = mode === "tax" ? 1 : 12;
  addRunnerHandCard(initial, "private-pirate", 174);
  keepOnlyCorpArchivesCards(initial, []);
  putCorpCardOnTopOfRd(initial, 596);
  if (mode === "win") {
    initial.agendaPointsToWin = 2;
    for (const id of initial.corp.hq) delete initial.cardInstances[id];
    initial.corp.hq = [];
    addCorpCardToHqForTest(initial, 63, "initial");
  }
  if (mode === "winAfterMiss") {
    initial.agendaPointsToWin = 2;
    addRezzedCorpIceForTest(initial, 95, "hq", "end");
  }
  if (mode === "agenda" || mode === "winAfterMiss") {
    const agenda = addRezzedCorpRootForTest(initial, 63, "r1", "actual-agenda");
    initial.cardInstances[agenda]!.faceup = initial.cardInstances[agenda]!.rezzed = false;
  }
  if (mode === "tax") addRezzedCorpRootForTest(initial, 544, "r1", "tax");
  if (mode === "abort" || mode === "redirect") {
    initial.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
    initial.seed = mode === "abort" ? "seq-run-8" : "seq-run-1";
  }
  if (mode === "trapdoor") {
    addRezzedCorpIceForTest(initial, 18, "rd", "outside");
    addRezzedCorpRootForTest(initial, 28, "r1", "target-root");
    initial.corp.credits = 0;
  }
  if (mode === "dropp") {
    initial.traceRulesProfile = "modern_open";
    addCorpCardToHqForTest(initial, 1037, "spike");
    addRezzedCorpRootForTest(initial, 567, "hq", "crystal");
    addRezzedCorpIceForTest(initial, 451, "hq", "ice");
    addInstalledRunnerProgramForTest(initial, 231, "dropp");
  }
  if (mode === "bonus") {
    addRunnerHandCard(initial, "extra-run-source", 335);
    installRunnerHardwareForTest(initial, 335);
  }
  let state = apply(initial, "runner", a => a.type === "play_event" && a.source === "private-pirate");
  if (mode === "dropp") {
    const pending = apply(state, "runner", a => a.type === "break_subroutine");
    state = applyChoice(pending, "corp", "decline");
  } else {
    for (let i = 0; i < 24 && !state.winner && (state.run || state.runnerTurnFlags?.pendingSequences?.length); i++) {
      if ((mode === "abort" || mode === "redirect") && !state.run) break;
      state = apply(state, state.activeSide, a =>
        a.payload?.multiServerSuccessSequenceRun === true ||
        a.payload?.runnerAbility === "multi_server_success_sequence_failed" ||
        a.payload?.runnerAbility === "decline_successful_run_extra_run" ||
        ["steal_agenda", "access_card", "decline_rez", "decline_trash", "continue_run"].includes(a.type),
      );
    }
  }
  return replayed(initial, state);
}

function replayed(initial: GameState, state: GameState) {
  const events = state.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, events);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  return { state, replay: replay.state, count: events.length };
}

it.each(variants)("reports the actual Pirate Broadcast attempt, next fort and cost after %s", mode => {
  const { state, replay, count } = resolveSequence(mode);
  const last = state.eventLog.at(-1)!.publicPayload.fortSequenceResult!;
  expect(last.stage).toBe(mode === "tax" ? "unavailable" : mode === "trapdoor" || mode === "winAfterMiss" ? "failed" :
    mode === "agenda" || mode === "bonus" ? "scored" : "pending");
  if (mode === "win" || mode === "winAfterMiss") expect(state.winner).toBe("runner");
  if (mode === "redirect") expect(last).toMatchObject({
    attemptedServerId: "hq", attackedServerId: "rd", runSuccessful: true, anyUnsuccessful: true,
  });
  if (mode === "abort" || mode === "dropp" || mode === "reserve") expect(last).toMatchObject({ runSuccessful: false });
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(state, side);
    const events = view.publicEvents.slice(-count);
    expect(getPlayerView(replay, side).publicEvents.slice(-count)).toEqual(events);
    const ids = events.flatMap(publicChronicleCardDefinitionIds);
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(catalog.filter(c => ids.includes(c.cardDefinitionId)).map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const ctx = { translate: t, cardPresentationsById: cards };
      const title = cards[174]!.title;
      const label = (id: string) => chronicleServerLabel(id, t);
      const cues = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events, includeOwnActions: true, translate: t,
        contextByEventId: Object.fromEntries(events.map(event => [event.eventId, ctx])),
      });
      const outcomes = filterActionCues(coalesceActionCues(null, [], cues),
        cue => !accessPresentationOwnsActionCue(cue.actionType)).queue;
      const required: string[] = [];
      for (const event of events) {
        const p = event.publicPayload;
        const start = p.fortSequenceStart;
        const end = p.fortSequenceResult;
        const target = end && end.stage !== "unavailable" ? end.attackedServerId : p.serverId;
        if (start) {
          expect(chronicleRunGroupFromEvent(event)?.serverId).toBe(p.serverId);
          const standalone = formatChronicleEvent(event, side, ctx);
          const grouped = formatChronicleEvent(event, side, { ...ctx, runGroupServerId: p.serverId ?? null });
          expect(standalone.title, standalone.title).toContain(title);
          expect(standalone.title, standalone.title).toContain(label(p.serverId!));
          expect(grouped.title, grouped.title).not.toContain(label(p.serverId!));
          if (start.attemptedServerId !== p.serverId)
            expect(grouped.title).toContain(label(start.attemptedServerId));
          if (!start.first) {
            expect(standalone.title).toMatch(/ohne Aktion|without spending an action|sans dépenser d.action/iu);
            expect(standalone.title).not.toMatch(/bonus/iu);
          }
          expect(cues.find(c => c.eventId === event.eventId && cueOwnsAction(c))?.title).toBe(standalone.title);
        }
        if (!end) continue;
        if (end.stage === "unavailable") {
          const unavailable = formatChronicleEvent(event, side, ctx);
          expect(unavailable.title, unavailable.title).toContain(title);
          expect(unavailable.title).toContain(label(end.attemptedServerId));
          expect(unavailable.title).toMatch(/nächste Aktion|next action|prochaine action/iu);
          expect(cues.filter(c => c.eventId === event.eventId)).toHaveLength(1);
          required.push(unavailable.title);
          continue;
        }
        const items = (group?: string) => withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, t, {
          runGroupServerId: group ?? null,
        }).filter(item => item.cardDefinitionId === 174);
        const results = items();
        expect(results, mode + " " + p.actionType).toHaveLength(1);
        const single = results[0]!;
        const grouped = items(target)[0]!;
        expect(single.visibility).toBe("public");
        expect(single.title).toContain(title);
        expect(single.title).toContain(label(end.attackedServerId));
        expect(grouped.title, grouped.title).not.toContain(label(end.attackedServerId));
        if (end.attemptedServerId !== end.attackedServerId)
          expect(grouped.title).toContain(label(end.attemptedServerId));
        if (p.gameEndReason) {
          expect(grouped.title).not.toMatch(/nächst|next|suivant/iu);
          expect(grouped.title).toMatch(/Spielende|game over|fin de partie/iu);
        } else if (end.stage === "pending") {
          expect(grouped.title).toMatch(/nächst|next|suivant/iu);
          if (end.nextServerId !== end.attackedServerId)
            expect(grouped.title).toContain(label(end.nextServerId));
          if (end.anyUnsuccessful) expect(grouped.title).toMatch(/verfehlt|missed|manqué/iu);
        }
        if (end.stage === "failed" && !p.gameEndReason)
          expect(grouped.title).toMatch(/nächste Aktion|next action|prochaine action/iu);
        if (end.stage === "scored")
          expect(grouped.title).toContain({ de: "1 Agendapunkt", en: "1 agenda point", fr: "1 point d’Agenda" }[locale]);
        if (mode === "trace") {
          const opening = events.at(-2)!;
          const input = {
            viewerSide: side, playerView: view, events, translate: t,
            contextByEventId: Object.fromEntries(events.map(e => [e.eventId, ctx])),
          };
          const updates = deriveOpponentActionCues({ ...input, lastPresentedEventId: opening.eventId });
          expect(updates.filter(c => c.traceTagOutcome?.pending === false)).toHaveLength(1);
          expect(updates.filter(c => c.title === single.title)).toHaveLength(1);
          expect(updates.map(c => c.eventId)).toEqual([opening.eventId, event.eventId]);
          expect(deriveOpponentActionCues({ ...input, lastPresentedEventId: event.eventId })).toEqual([]);
          const isolated = deriveOpponentActionCues({ ...input, events: [event] });
          expect(isolated.filter(c => c.title === single.title)).toHaveLength(1);
        }
        const visible = outcomes.filter(c => c.eventId === event.eventId && c.title === single.title);
        expect(visible).toHaveLength(1);
        expect(cueOwnsAction(visible[0]!)).toBe(false);
        expect(visible[0]!.relatedCard).toBeUndefined();
        if (locale === "de")
          expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, undefined).some(i => i.title === single.title)).toBe(true);
        if (event === events.at(-1) && !start) {
          const run = events.map(chronicleRunGroupFromEvent).filter(r => r !== null).at(-1)!;
          const render = (closed: boolean) => accessibleCreditText(renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
              <ChroniclePanel events={closed ? events : [event]} side={side} displayMode="text-card" detailMode="simple"
                cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}}
                rail={{ header: () => null, collapsed: false, reading: new ReadingPosition("top"),
                  groups: [new Set(closed ? [run.key] : []), () => {}] }} />
            </IntlProvider>,
          ));
          expect(render(true)).not.toContain(grouped.title);
          expect(render(false)).toContain(single.title);
        }
        required.push(grouped.title);
      }
      const offers = events.filter(e => e.publicPayload.runEndBonusRunOfferDefinitionId === 335);
      if (mode === "bonus") {
        expect(offers.length).toBeGreaterThan(0);
        const decision = t("details.bonusRunOffered", { source: cards[335]!.title });
        for (const event of offers) {
          expect(event.publicPayload.fortSequenceResult).toBeDefined();
          const same = outcomes.filter(c => c.eventId === event.eventId);
          const resultIndex = same.findIndex(c => c.actionType === "fort_sequence_result");
          expect(resultIndex).toBeGreaterThanOrEqual(0);
          expect(same.filter(c => c.title === decision)).toHaveLength(1);
          expect(same.findIndex(c => c.title === decision)).toBeGreaterThan(resultIndex);
        }
      }
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={events} side={side} displayMode="text-card" detailMode={detailMode}
              cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        const titles = markupElementTexts(html, "strong").join(" ");
        for (const sentence of required) expect(titles, text).toContain(sentence);
        if (mode === "bonus") {
          const decision = t("details.bonusRunOffered", { source: cards[335]!.title });
          expect(titles.split(decision), text).toHaveLength(offers.length + 1);
        }
        if (mode === "agenda") expect(titles, text).toContain(cards[63]!.title);
        expect(text).not.toMatch(/private-pirate|actual-agenda|p354_|multi_server_success/u);
      }
    }
  }
});
