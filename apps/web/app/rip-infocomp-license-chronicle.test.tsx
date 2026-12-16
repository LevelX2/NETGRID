import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  accessInfocompAgenda,
  infocompFixture,
  infocompRetarget,
} from "../../../tests/cards/infocomp-license/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import type { GameState } from "@netgrid/shared";

it.each([
  [
    "de",
    de,
    "Infocomp-Lizenz",
    "Forschung",
    "Graue Operation",
    "Schwarze Operation",
    "als Agendatyp gewählt",
    "+1 Agendapunkt",
  ],
  [
    "en",
    en,
    "Infocomp License",
    "Research",
    "Gray Ops",
    "Black Ops",
    "as the agenda type",
    "+1 agenda point",
  ],
  [
    "fr",
    fr,
    "Infocomp License",
    "Recherche",
    "Opérations grises",
    "Opérations noires",
    "type de projet choisi",
    "+1 point de projet",
  ],
] as const)(
  "shows the numbered installation choice, real switch, and the one awarded point in %s",
  (locale, messages, title, research, gray, black, selected, bonus) => {
    const f = infocompFixture("infocomp-chronicle", "gray_ops");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const k = getPlayerView(f.ready, "runner");
    for (const offer of [
      k.legalActions,
      buildMatchPlayerOffer(k).legalActions,
    ]) {
      for (const [subtype, label] of [
        ["research", research],
        ["gray_ops", gray],
        ["black_ops", black],
      ] as const) {
        const a = offer.find(
          (a) =>
            a.type === "install_card" &&
            a.source === f.source &&
            a.payload?.selectedSubtype === subtype,
        )!;
        expect(actionButtonLabel(a, catalog, locale)).toContain(label);
        expect(a.costs).toEqual([{ clicks: 1, credits: 5 }]);
      }
    }
    const a = infocompRetarget(f.state, f.source, "research")!;
    expect(actionButtonLabel(a, catalog, locale)).toContain(research);
    expect(a.costs).toEqual([{ clicks: 2, credits: 5 }]);
    const switched = apply(f.state, "runner", (b) => b.actionId === a.actionId);
    const good = apply(
      accessInfocompAgenda(switched, f.target),
      "runner",
      (b) => b.type === "steal_agenda",
    );
    const bad = apply(
      accessInfocompAgenda(f.state, f.target),
      "runner",
      (b) => b.type === "steal_agenda",
    );
    for (const side of ["runner", "corp"] as const) {
      const text = (s: GameState) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-10)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={catalog}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
      for (const word of [title, gray, selected])
        expect(text(f.state)).toContain(word);
      for (const word of [title, research, selected])
        expect(text(switched)).toContain(word);
      for (const word of [title, research, bonus])
        expect(text(good)).toContain(word);
      expect(text(bad)).not.toContain(bonus);
    }
  },
);
