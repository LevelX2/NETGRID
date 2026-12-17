import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  aubrey,
  aubreyActivate,
  aubreyFixture,
  aubreyLaunch,
  driveAubreyRun,
} from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { localizedActionButtonLabel } from "../../app/action-board/localized-label";
import { actionPresentationText } from "../../i18n/action-presentation";
import { chronicleTurnSideByEventId } from "./model/projection";
import { ChroniclePanel } from "./ChroniclePanel";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";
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
      const hash = hashState(done);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(done, side).publicEvents;
        const pair = events.filter(
          (e) => e.publicPayload.runnerEndRunPairSourceDefinitionId === aubrey,
        );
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
        const visible = accessibleCreditMarkup(html)
          .replace(/<[^>]*>/g, "")
          .replace(/&#x27;/g, "'")
          .replace(/&amp;/g, "&");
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
