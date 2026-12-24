import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  exposureRun,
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
    "AP-Begegnung",
    "Hinterhalt-Zugriff",
    "2 passende Cyberpunk-Ressourcen bringen 4",
  ],
  [
    "en",
    en,
    "AP encounter",
    "Ambush access",
    "Gained 4 from 2 eligible Cyberpunk resources",
  ],
  [
    "fr",
    fr,
    "Rencontre d’une glace AP",
    "Accès à une Embuscade",
    "2 ressources Cyberpunk admissibles rapportent 4",
  ],
] as const)(
  "renders both distinct payouts from both perspectives in %s",
  (locale, messages, ap, ambush, amount) => {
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
      expect(run.payload?.serverId).toBe(f.serverId);
      expect(actionButtonLabel(run, cards, locale)).toMatch(
        /remote|données|fort|distant/i,
      );
    }
    const started = startExposureRun(f);
    const at = resolveExposureToAccess(started);
    expect(at.run?.accessedCardId).toBe(f.root);
    expect(at.runner.credits).toBe(f.state.runner.credits + 8);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(at, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.reason === "run_crew_ap_encounter" ||
            effect.reason === "run_crew_ambush_access",
        ),
      );
      expect(events).toHaveLength(2);
      const payouts = events
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .filter(
          (effect) =>
            effect.reason === "run_crew_ap_encounter" ||
            effect.reason === "run_crew_ambush_access",
        );
      expect(payouts).toMatchObject([
        {
          reason: "run_crew_ap_encounter",
          side: "runner",
          sourceDefinitionId: exposureRun,
          amount: 4,
          crewResourceCount: 2,
        },
        {
          reason: "run_crew_ambush_access",
          side: "runner",
          sourceDefinitionId: exposureRun,
          amount: 4,
          crewResourceCount: 2,
        },
      ]);
      for (const [event, phase] of [
        [events[0]!, ap],
        [events[1]!, ambush],
      ] as const) {
        const markup = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(text).toContain(cards[exposureRun]!.title);
        expect(text).toContain(phase);
        expect(text).toContain(amount);
      }
      const accessPayout = payouts[1]!;
      expect(accessPayout).not.toHaveProperty("targetCardDefinitionId");
      expect(accessPayout).not.toHaveProperty("targetCardInstanceId");
    }
  },
);
