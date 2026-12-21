import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  exposureRunFixture,
  resolveExposureToAccess,
  startExposureRun,
} from "../../../tests/cards/exposure-run/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Enthüllungsrun",
    "AP-Begegnung",
    "Hinterhalt-Zugriff",
    "2 passende Cyberpunk-Ressourcen bringen 4",
  ],
  [
    "en",
    en,
    "Exposure Run",
    "AP encounter",
    "Ambush access",
    "Gained 4 from 2 eligible Cyberpunk resources",
  ],
  [
    "fr",
    fr,
    "Exposure Run",
    "Rencontre d’une glace AP",
    "Accès à une Embuscade",
    "2 ressources Cyberpunk admissibles rapportent 4",
  ],
] as const)(
  "renders both distinct payouts from both perspectives in %s",
  (locale, messages, title, ap, ambush, amount) => {
    const f = exposureRunFixture();
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const before = getPlayerView(f.state, "runner");
    for (const actions of [
      before.legalActions,
      buildMatchPlayerOffer(before).legalActions,
    ]) {
      const run = actions.find(
        (action) => action.type === "play_event" && action.source === f.event,
      )!;
      expect(actionButtonLabel(run, cards, locale)).toMatch(
        /remote|données|fort|distant/i,
      );
    }
    const at = resolveExposureToAccess(startExposureRun(f));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(at, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.reason === "run_crew_ap_encounter" ||
            effect.reason === "run_crew_ambush_access",
        ),
      );
      expect(events).toHaveLength(2);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(text).toContain(title);
      expect(text).toContain(ap);
      expect(text).toContain(ambush);
      expect(text).toContain(amount);
      for (const event of events)
        for (const effect of event.publicPayload.resolvedEffects ?? [])
          if (effect.reason === "run_crew_ambush_access")
            expect(effect).not.toHaveProperty("targetCardDefinitionId");
    }
  },
);
