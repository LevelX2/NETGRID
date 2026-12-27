import {
  keepOnlyCorpHqCard, moveCorpCardToHq, moveCorpCardToArchives, putCorpIceCopyOnServer,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest, addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { ReadingPosition } from "../match-rail/reading-position";
import type { PublicGameEvent } from "@netgrid/shared";
import {
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "../../../server/src/event-projection";
import { visibleEventTail } from "../../../server/src/multiplayer-payload";
import {
  advancePublicEventHistory,
  initialPublicEventHistory,
} from "../../../server/src/public-event-history";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  redactPublicEventForSide,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  offer,
  assertReplay,
  aubrey,
  aubreyActivate,
  aubreyFixture,
  aubreyLaunch,
  choose,
  driveAubreyRun,
  toNextAubreyTurn,
} from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { localizedActionButtonLabel } from "../../app/action-board/localized-label";
import { actionPresentationText } from "../../i18n/action-presentation";
import { chronicleTurnSideByEventId } from "./model/projection";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };

function renderPair(
  events: PublicGameEvent[], side: "runner" | "corp", locale: keyof typeof messages,
  detailMode: "simple" | "medium" | "full", cards: Record<number, { title: string }>,
) {
  return accessibleCreditText(renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
      <ChroniclePanel events={events} side={side} displayMode="text-card" detailMode={detailMode}
        cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
    </IntlProvider>,
  ));
}

it.each(["de", "en", "fr"] as const)(
  "renders Aubrey's actual cost, two run starts and results, and next-turn action debt in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = cards[aubrey]!.title;
    for (const secondSuccess of [true, false]) {
      const fixture = aubreyFixture({ credits: 2, wall: !secondSuccess });
      const activated = getLegalActions(fixture.state, "runner").find(
        (a) => a.payload?.runnerEndRunPairAction === "begin",
      )!;
      expect(localizedActionButtonLabel(activated, locale, cards)).toBe(
        actionPresentationText(locale, "aubreyActivate", {
          source,
          credits: 2,
        }),
      );
      const begin = aubreyActivate(fixture);
      expect(fixture.state.runner.credits - begin.runner.credits).toBe(2);
      expect(begin.runner.clicks).toBe(fixture.state.runner.clicks);
      const first = driveAubreyRun(aubreyLaunch(begin));
      const next = getLegalActions(first, "runner").find(
        (a) =>
          a.payload?.runnerEndRunPairOrdinal === 2 &&
          a.payload?.serverId === "rd",
      )!;
      expect(localizedActionButtonLabel(next, locale, cards)).toBe(
        actionPresentationText(locale, "aubreyRun", {
          source,
          ordinal: 2,
          server: actionPresentationText(locale, "serverRd"),
        }),
      );
      const done = driveAubreyRun(
        aubreyLaunch(first, secondSuccess ? "archives" : "rd"),
        secondSuccess,
      );
      expect(done.run).toBeUndefined();
      expect(done.activeSide).toBe("corp");
      const debt = secondSuccess ? 1 : 2;
      const followingTurn = toNextAubreyTurn(done);
      expect(followingTurn.runner.clicks).toBe(4 - debt);
      assertReplay(fixture.state, done);
      const hash = hashState(done);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(done, side).publicEvents;
        const pair = events.filter(
          (e) => e.publicPayload.runnerEndRunPairSourceDefinitionId === aubrey,
        );
        const starts = pair.filter(
          (e) => e.publicPayload.runnerEndRunPairStarted === true,
        );
        expect(starts).toHaveLength(2);
        expect(starts[0]?.publicPayload.runnerEndRunPairLaunchServerId).toBe(
          "archives",
        );
        expect(starts[1]?.publicPayload.runnerEndRunPairLaunchServerId).toBe(
          secondSuccess ? "archives" : "rd",
        );
        expect(starts[0]?.publicPayload.runnerEndRunPairRunId).not.toBe(
          starts[1]?.publicPayload.runnerEndRunPairRunId,
        );
        expect(
          pair
            .filter((e) => e.publicPayload.runnerEndRunPairReceipt === "result")
            .map((e) => e.publicPayload.runnerEndRunPairRunSuccessful),
        ).toEqual([true, secondSuccess]);
        expect(pair.at(-1)?.publicPayload.runnerEndRunPairDebtAdded).toBe(debt);
        const sides = chronicleTurnSideByEventId(events);
        expect(pair.every((e) => sides[e.eventId] === "runner")).toBe(true);
        const archives = t("server.archives");
        const server = secondSuccess ? archives : t("server.rd");
        const ctx = { translate: t as unknown as ChronicleTranslate, cardPresentationsById: cards };
        for (const event of pair) {
          const p = event.publicPayload;
          const fort = p.runnerEndRunPairLaunchServerId ?? p.runnerEndRunPairResultServerId;
          if (!fort) continue;
          const target = ctx.translate("server." + fort);
          const title = formatChronicleEvent(event, side, ctx).title;
          expect(title.split(target), title).toHaveLength(2);
          expect(title).toContain(source);
          expect(formatChronicleEvent(event, side, { ...ctx, runGroupServerId: "r7" }).title).toBe(title);
          const cue = deriveOpponentActionCues({
            playerView: getPlayerView(done, side), events: [event], viewerSide: side, includeOwnActions: true,
            translate: ctx.translate, contextByEventId: { [event.eventId]: ctx },
          })[0]!;
          expect(cue.title).toBe(title);
          if (p.runnerEndRunPairStarted) {
            expect(p.serverId).toBe(fort);
            expect(p.runnerEndRunPairRunId).toBe(event.stateVersionAfter);
            expect(title).toContain(t("details.aubreyRunStarted", {
              source, ordinal: Number(p.runnerEndRunPairOrdinal), server: target,
            }));
            if (p.runnerEndRunPairReceipt === "result") {
              expect(p.result).toBe("ended");
              expect(cue.sound).toBe("run_success");
              expect(title).toContain(t("details.activatedRunCompleted"));
            }
          } else {
            expect(title).toContain(t("details.aubreyFailed", { source, ordinal: 2, server }));
            expect(renderPair([event], side, locale, "simple", cards)).toContain(server);
          }
        }
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = renderPair(pair, side, locale, mode, cards);
          expect(visible.split(archives), visible).toHaveLength(secondSuccess ? 3 : 2);
          if (!secondSuccess) expect(visible.split(server), visible).toHaveLength(2);
          expect(visible).toContain(t("group.run", { server }));
          expect(visible).toContain(t("details.aubreyPaid", { source, price: 2 }));
          for (const ordinal of [1, 2])
            expect(visible).toContain(t("details.groupedAubreyRunStarted", { source, ordinal }));
          expect(visible.split(t("details.activatedRunCompleted"))).toHaveLength(secondSuccess ? 3 : 2);
          if (!secondSuccess) expect(visible).toContain(t("details.groupedAubreyFailed", { source, ordinal: 2 }));
          expect(visible).toContain(t("details.aubreyPairDebt", {
            source, debt, successes: secondSuccess ? 2 : 1,
          }));
        }
      }
      expect(hashState(done)).toBe(hash);
    }
  },
);

it("keeps both Archives runs in Runner turn 2 across replay, live tails and rejoin", () => {
  const fixture = aubreyFixture({ credits: 2, clicks: 0 });
  const paid = aubreyActivate(fixture);
  expect(paid.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
    "nextTurnSide",
  );
  const first = driveAubreyRun(aubreyLaunch(paid));
  const done = driveAubreyRun(aubreyLaunch(first));
  expect(first.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
    "nextTurnSide",
  );
  expect(done.eventLog.at(-1)?.publicPayload.nextTurnSide).toBe("corp");
  const drawn = apply(
    done,
    offer(done, "corp", (a) => a.type === "mandatory_draw"),
  );
  assertReplay(fixture.state, drawn);
  const eventLog = drawn.eventLog.map((event) =>
    projectEngineEventToServerRecord("aubrey", event, false, 0),
  );
  let history = initialPublicEventHistory();
  const stored = eventLog.map((event) => {
    const next = advancePublicEventHistory(history, event.publicPayload);
    history = next.after;
    return { ...event, history: next.stored };
  });
  const start = eventLog.findIndex(
    (e) => e.publicPayload.publicPayload.runnerEndRunPairStarted,
  );
  expect(start).toBeGreaterThan(0);
  for (const side of ["runner", "corp"] as const) {
    const project = (event: PublicGameEvent) =>
      redactPublicEventForSide(event, side);
    const live = visibleEventTail({ eventLog }, project);
    const tail = visibleEventTail({ eventLog: stored.slice(start) }, project);
    expect(visibleEventTail({ eventLog: stored }, project)).toEqual(live);
    expect(tail).toEqual(live.slice(start));
    expect(
      visibleEventTail(
        {
          eventLog: eventLog.slice(start),
          publicHistoryPrefix: stored[start]!.history.before,
        },
        project,
      ),
    ).toEqual(tail);
    expect(
      tail.filter((e) => e.publicPayload.runnerEndRunPairStarted),
    ).toHaveLength(2);
    for (const event of tail.slice(0, -1)) {
      expect(event.publicPayload).toMatchObject({
        chronicleTurnSide: "runner",
        chronicleTurnNumber: 2,
      });
    }
    expect(tail.at(-1)?.publicPayload).toMatchObject({
      chronicleTurnSide: "corp",
      chronicleTurnNumber: 3,
    });
    const replay = projectReplayEventsForPerspective(eventLog, side);
    expect(
      replay
        .filter((e) => e.publicPayload.nextTurnSide)
        .map((e) => e.publicPayload.nextTurnSide),
    ).toEqual(["runner", "corp"]);
    for (const events of [live, replay, tail]) {
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const panel = (closed: boolean) =>
          renderToStaticMarkup(
            <IntlProvider
              locale="de"
              messages={de}
              timeZone="Europe/Berlin"
              onError={(e) => {
                throw e;
              }}
            >
              <ChroniclePanel
                events={events}
                side={side}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="de"
                cardDetailsById={{}}
                onFocusCard={() => {}}
                rail={{
                  header: () => null,
                  collapsed: false,
                  groups: [
                    new Set(closed ? ["turn:runner:2"] : []),
                    () => {},
                  ],
                  reading: new ReadingPosition("top"),
                }}
              />
            </IntlProvider>,
          );
        const open = panel(false);
        expect(
          open.match(/aria-label="Zug 2 - Runner einklappen"/gu),
        ).toHaveLength(1);
        expect(
          open.match(/<button class="chronicleGroup run\b/gu),
        ).toHaveLength(2);
        const closed = panel(true);
        expect(closed).toContain('aria-label="Zug 2 - Runner ausklappen"');
        expect(closed).not.toMatch(/<button class="chronicleGroup run\b/u);
        expect(closed).toContain("Zug 3 - Korp");
      }
    }
  }
});


it.each([2, 3, 4, 0])("keeps the second launch, roll and outcome in order (die %i, zero for blocked)", die => {
  const f = aubreyFixture({ credits: die ? 2 : 3, tax: !die });
  const first = driveAubreyRun(aubreyLaunch(aubreyActivate(f)));
  const before = die ? first : f.state;
  const launch = die === 4 ? "archives" : "hq";
  function finish() {
    if (!die) return apply(first, offer(first, "runner", a => a.payload?.runnerEndRunPairAction === "blocked"));
    first.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
    for (let n = 0; n < 80; n++) {
      first.seed = "aubrey-roll-" + n;
      const after = aubreyLaunch(first, launch);
      if (getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload.resolvedEffects?.some(
        e => e.reason === "cyber_psychosis_run_die" && e.dieRoll === die,
      )) return after;
    }
    throw Error("missing_aubrey_roll");
  }
  const done = finish();
  assertReplay(before, done);
  const target = die === 2 ? "rd" : launch;
  if (die === 2) expect(done.run?.attackedServerId).toBe(target);
  else expect(done.run).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(done, side);
    const event = view.publicEvents.at(-1)!;
    const p = event.publicPayload;
    if (die) {
      expect(p).toMatchObject({
        runnerEndRunPairLaunchServerId: launch, serverId: target,
        runnerEndRunPairStarted: true, runnerEndRunPairRunId: event.stateVersionAfter,
        runnerEndRunPairOrdinal: 2,
      });
      if (die !== 2) expect(p).toMatchObject({
        runnerEndRunPairRunSuccessful: die === 4, runnerEndRunPairResultServerId: target,
        result: "ended", runnerEndRunPairDebtAdded: die === 4 ? 1 : 2,
      });
    } else {
      expect(p).toMatchObject({ runnerEndRunPairBlocked: true, runnerEndRunPairDebtAdded: 2 });
      expect(p.runnerEndRunPairStarted).not.toBe(true);
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(listPublicCardViews().map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const source = cards[aubrey]!.title;
      const ctx = { translate: t, cardPresentationsById: cards };
      const standalone = formatChronicleEvent(event, side, ctx).title;
      const check = (text: string, grouped: boolean) => {
        if (!die) {
          expect(text).toContain(t("details.aubreyPairBlocked", { source, debt: 2, successes: 1 }));
          expect(text).not.toContain(t("details.groupedAubreyRunStarted", { source, ordinal: 2 }));
          return;
        }
        const fort = t("server." + target);
        const declared = t("server." + launch);
        const roll = cards[1308]!.title;
        expect(text.split(fort), text).toHaveLength(2);
        if (grouped) expect(text).toContain(t("group.run", { server: fort }));
        if (die === 2) {
          expect(text).toContain(t("details.aubreyRunDeclared", { source, ordinal: 2, server: declared }));
          expect(text.split(declared)).toHaveLength(2);
        }
        expect(text.split(roll), text).toHaveLength(2);
        expect(text.indexOf(roll)).toBeGreaterThan(text.indexOf(source));
        if (die === 2) return;
        const outcome = t(die === 4 ? "details.activatedRunCompleted" : "details.runFailed");
        expect(text.indexOf(outcome), text).toBeGreaterThan(text.indexOf(roll));
        expect(text.indexOf(t("details.aubreyPairDebt", {
          source, successes: die === 4 ? 2 : 1, debt: die === 4 ? 1 : 2,
        }))).toBeGreaterThan(text.indexOf(outcome));
      };
      check(standalone, false);
      if (die) {
        const cue = deriveOpponentActionCues({
          viewerSide: side, playerView: view, events: [event], translate: t,
          includeOwnActions: true, contextByEventId: { [event.eventId]: ctx },
        })[0]!;
        expect(cue.title).toBe(standalone);
        expect(cue.sound).toBe(die === 2 ? "run_start" : die === 3 ? "run_stopped" : "run_success");
      }
      for (const mode of ["simple", "medium", "full"] as const)
        check(renderPair([event], side, locale, mode, cards), true);
    }
  }
});

it.each([
  ["jack_out", 1], ["jack_out", 2], ["steal_agenda", 1], ["steal_agenda", 2],
  ["trash_accessed_card", 1], ["trash_accessed_card", 2],
] as const)("keeps the separate %s alongside result %i", (action, ordinal) => {
  const trash = action === "trash_accessed_card";
  const f = aubreyFixture({ credits: trash ? 12 : 2 });
  const exit = action === "jack_out";
  const fort = exit ? "rd" : trash ? "hq" : "archives";
  const card = trash ? 544 : 432;
  if (exit || ordinal === 2) putCorpIceCopyOnServer(f.state, "rd", 491);
  if (trash) keepOnlyCorpHqCard(f.state, moveCorpCardToHq(f.state, card));
  else if (!exit) moveCorpCardToArchives(f.state, card);
  const paid = aubreyActivate(f);
  const before = ordinal === 1 ? paid :
    driveAubreyRun(aubreyLaunch(paid, exit ? "archives" : "rd"), exit);
  const started = aubreyLaunch(before, fort);
  function trashTarget() {
    let state = started;
    for (let step = 0; step < 12; step++) {
      const next = offer(state, state.activeSide, a => ["continue_run", "decline_rez", "access_card", "trash_accessed_card"].includes(a.type));
      state = apply(state, next);
      if (next.type === "trash_accessed_card") return state;
    }
    throw Error("missing_aubrey_access");
  }
  const done = trash ? trashTarget() : driveAubreyRun(started, !exit);
  assertReplay(f.state, done);
  if (ordinal === 1) expect(done.runnerTurnFlags?.runnerEndRunPair?.outcomes).toEqual([!exit]);
  else expect(done.activeSide).toBe("corp");
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(done, side);
    const events = view.publicEvents.slice(before.eventLog.length);
    const result = events.at(-1)!;
    expect(result.type).toBe(action);
    expect(result.publicPayload).toMatchObject({
      runnerEndRunPairOrdinal: ordinal, runnerEndRunPairReceipt: "result",
      runnerEndRunPairSourceDefinitionId: aubrey,
      ...(!exit ? { cardDefinitionId: card } : {}),
      ...(ordinal === 2 ? { runnerEndRunPairDebtAdded: 2 } : {}),
      runnerEndRunPairResultServerId: fort, runnerEndRunPairRunSuccessful: !exit,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(listPublicCardViews().map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const source = cards[aubrey]!.title;
      const server = t("server." + fort);
      const ctx = { translate: t, cardPresentationsById: cards };
      const title = formatChronicleEvent(result, side, ctx).title;
      expect(title).toContain(source);
      expect(title.split(server), title).toHaveLength(2);
      const grouped = t(exit ? "details.groupedAubreyFailed" : "details.groupedAubreySucceeded",
        { source, ordinal });
      if (exit) {
        expect(title).toContain(t("event.runJackedOutBeforeAccess",
          { subject: t(side === "runner" ? "actor.you" : "actor.runner"), server }));
      } else expect(title).toContain(cards[card]!.title);
      for (const mode of ["simple", "medium", "full"] as const) {
        const text = renderPair(events, side, locale, mode, cards);
        expect(text).toContain(grouped);
        expect(text.split(server), text).toHaveLength(2);
        if (!exit) expect(text).toContain(cards[card]!.title);
        expect(renderPair([result], side, locale, mode, cards)).toContain(server);
      }
    }
  }
});

it.each([
  ["pass", 1], ["pass", 2], ["end", 1], ["end", 2], ["pay", 1], ["pay", 2],
] as const)("retains the run-start choice %s before result %i", (choice, ordinal) => {
  const f = aubreyFixture({ credits: 6 });
  const siren = choice === "pass";
  const effect = siren ? 132 : 1106;
  if (siren) {
    f.state.corp.credits = 4;
    addRezzedCorpRootForTest(f.state, effect, "r1", "siren");
  } else {
    f.state.runner.tags = 2;
    const id = addCorpCardToHqForTest(f.state, effect, "scored-net-matrix");
    removeFromAllZones(f.state, id);
    f.state.corp.scoreArea.push(id);
    Object.assign(f.state.cardInstances[id]!, { faceup: true, zone: { side: "corp", zone: "scoreArea" } });
  }
  const paid = aubreyActivate(f);
  const before = ordinal === 1 ? paid : choose(aubreyLaunch(paid), siren ? "pass" : "pay");
  const started = aubreyLaunch(before);
  const done = choose(started, choice);
  const success = choice !== "end";
  expect(done.run).toBeUndefined();
  expect(started.runner.credits - done.runner.credits).toBe(choice === "pay" ? 2 : 0);
  assertReplay(f.state, done);
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(done, side);
    const events = view.publicEvents.slice(before.eventLog.length);
    const result = events.at(-1)!;
    expect(result.type).toBe("resolve_choice");
    expect(result.publicPayload).toMatchObject({
      runnerEndRunPairOrdinal: ordinal, runnerEndRunPairReceipt: "result",
      runnerEndRunPairResultServerId: "archives", runnerEndRunPairRunSuccessful: success,
      ...(siren ? { startOfRunRedirectDecision: "pass", originalServerId: "archives" }
        : { scoredRunStartTollStatus: success ? "paid" : "ended" }),
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(listPublicCardViews().map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const source = cards[aubrey]!.title;
      const server = t("server.archives");
      const ctx = { translate: t, cardPresentationsById: cards };
      function check(text: string, grouped: boolean) {
        const outcome = t("details." + (grouped || siren ? "groupedAubrey" : "aubrey") +
          (success ? "Succeeded" : "Failed"), { source, ordinal, server });
        if (siren) expect(text).toMatch(/abgelehnt|declined to redirect|Redirection .* refusée/u);
        else expect(text).toContain(t(success ? "details.scoredRunStartTagTollPaid" : "details.scoredRunStartTagTollEnded",
          { source: cards[effect]!.title, credits: 2, remaining: 0 }));
        // The panel shows the latest action first. The earlier offer names the same source.
        const decision = text.indexOf(cards[effect]!.title);
        expect(decision, text).toBeGreaterThanOrEqual(0);
        expect(text.indexOf(outcome), text).toBeGreaterThan(decision);
        if (ordinal === 2) expect(text.indexOf(t("details.aubreyPairDebt", {
          source, successes: success ? 2 : 1, debt: success ? 1 : 2,
        })), text).toBeGreaterThan(text.indexOf(outcome));
        expect(text.split(server), text).toHaveLength(2);
      }
      const title = formatChronicleEvent(result, side, ctx).title;
      check(title, false);
      expect(formatChronicleEvent(result, side, { ...ctx, runGroupServerId: "r1" }).title).toBe(title);
      const cue = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [result], translate: t,
        includeOwnActions: true, contextByEventId: { [result.eventId]: ctx },
      })[0]!;
      expect(cue.title).toBe(title);
      const opening = formatChronicleEvent(events[0]!, side, ctx).title;
      expect(opening).toContain(cards[effect]!.title);
      expect(opening.split(server), opening).toHaveLength(2);
      for (const mode of ["simple", "medium", "full"] as const) {
        const text = renderPair(events, side, locale, mode, cards);
        expect(text).toContain(t("group.run", { server }));
        check(text, true);
        check(renderPair([result], side, locale, mode, cards), false);
      }
    }
  }
});
