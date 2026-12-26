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
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={pair}
              side={side}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const visible = accessibleCreditText(html);
        const archives = t("server.archives");
        const server = secondSuccess ? archives : t("server.rd");
        expect(visible).toContain(
          t("details.aubreyPaid", { source, price: 2 }),
        );
        expect(visible).toContain(
          t("details.aubreyRunStarted", {
            source,
            ordinal: 1,
            server: archives,
          }),
        );
        expect(visible).toContain(
          t("details.aubreyRunStarted", { source, ordinal: 2, server }),
        );
        expect(visible).toContain(
          t("details.aubreySucceeded", {
            source,
            ordinal: 1,
            server: archives,
          }),
        );
        expect(visible).toContain(
          t(
            secondSuccess ? "details.aubreySucceeded" : "details.aubreyFailed",
            { source, ordinal: 2, server },
          ),
        );
        expect(visible).toContain(
          t("details.aubreyPairDebt", {
            source,
            debt: secondSuccess ? 1 : 2,
            successes: secondSuccess ? 2 : 1,
          }),
        );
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
                    new Set(closed ? ["turn:Zug 2 - Runner"] : []),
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
