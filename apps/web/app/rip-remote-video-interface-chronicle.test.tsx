import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { actionPresentationText } from "../i18n/action-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  remoteVideo,
  remoteVideoAccess,
  remoteVideoFixture,
} from "../../../tests/cards/remote-video-interface/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows the source, optional access decision and paid action from both sides in %s",
  (locale, messages) => {
    const f = remoteVideoFixture({ installed: true });
    const accessed = remoteVideoAccess(f.state);
    const view = getPlayerView(accessed, "runner");
    const cardLanguage = locale === "de" ? "de" : "en";
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        {
          ...card,
          title: card.localizations?.[cardLanguage]?.title ?? card.title,
        },
      ]),
    );
    for (const list of [
      view.legalActions,
      buildMatchPlayerOffer(view).legalActions,
    ]) {
      const option = list.find(
        (a) =>
          a.payload?.agendaVoluntaryDeclineSourceDefinitionId === remoteVideo,
      )!;
      expect(option.type).toBe("decline_trash");
      expect(list.some((a) => a.type === "steal_agenda")).toBe(true);
      expect(actionButtonLabel(option, catalog, locale)).toContain(
        actionPresentationText(locale, "actionDeclineAgendaVoluntarily"),
      );
    }
    const declined = apply(
      accessed,
      "runner",
      (a) => a.type === "decline_trash",
    );
    expect(declined.runner.credits).toBe(accessed.runner.credits);
    expect(declined.corp.rd).toContain(f.agenda);
    expect(declined.runner.scoreArea).not.toContain(f.agenda);
    const current = getPlayerView(declined, "runner");
    for (const list of [
      current.legalActions,
      buildMatchPlayerOffer(current).legalActions,
    ]) {
      const option = list.find(
        (a) => a.type === "activated_card_ability" && a.source === f.sources[0],
      )!;
      expect(option.costs[0]?.clicks).toBe(1);
      expect(actionButtonLabel(option, catalog, locale)).toMatch(/\b5\b/u);
    }
    const paid = apply(
      declined,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.sources[0],
    );
    expect(paid.runner.credits - declined.runner.credits).toBe(5);
    expect(declined.runner.clicks - paid.runner.clicks).toBe(1);
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const title = catalog[remoteVideo]!.title;
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(paid, side).publicEvents.slice(-2);
      expect(
        events[0]?.publicPayload.agendaVoluntaryDeclineSourceDefinitionId,
      ).toBe(remoteVideo);
      expect(events[1]?.publicPayload).toMatchObject({
        sourceDefinitionId: remoteVideo,
        gainedCredits: 5,
        actionCostClicks: 1,
      });
      if (side === "runner")
        expect(events[1]?.publicPayload.sourceCardInstanceId).toBe(
          f.sources[0],
        );
      expect(events[1]?.publicPayload.creditChanges).toContainEqual(
        expect.objectContaining({
          side: "runner",
          before: declined.runner.credits,
          after: paid.runner.credits,
        }),
      );
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={cardLanguage}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = normalize(accessibleCreditText(markup));
      expect(text).toContain(title);
      expect(text).toContain(
        normalize(details("agendaDeclinedVoluntarily", { source: title })),
      );
      expect(text).toContain(normalize(details("compactGain", { amount: 5 })));
      expect(markup).not.toContain(f.agenda);
    }
  },
);
