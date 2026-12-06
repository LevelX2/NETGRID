import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CARD,
  CLIENTS,
  fixture,
  endTurn,
  install,
  run,
  resolveIncomeOrder,
} from "../../../tests/maintenance-window/lena-pays-on-time/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native installation, income ordering and actual payouts in %s from both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const mode of ["paid", "no_run", "copies", "ordered"] as const) {
      const f = fixture();
      let state = install(endTurn(f.state, "corp"), f.sources[0]!);
      const installed = state;
      if (mode === "ordered" || mode === "copies")
        state = install(state, f.sources[1]!);
      if (mode === "ordered")
        state = install(
          state,
          state.runner.grip.find(
            (id) => state.cardInstances[id]!.definitionId === CLIENTS,
          )!,
        );
      if (mode !== "no_run") state = run(state, "aborted");
      state = endTurn(endTurn(state, "runner"), "corp");
      const ordering = state;
      if (mode === "copies") expect(state.pendingChoice).toBeUndefined();
      state = resolveIncomeOrder(state);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const effects = formatChronicleEffectItems(
          event,
          side,
          presentations,
          translate,
          { turnSide: "runner", omitTurnActorPrefix: true },
        ).filter((item) => item.cardDefinitionId === CARD);
        expect(effects).toHaveLength(
          mode === "paid" ? 1 : mode === "ordered" || mode === "copies" ? 2 : 0,
        );
        for (const effect of effects) {
          expect(effect.title).toContain(presentations[CARD]!.title);
          expect(effect.title).toMatch(/1.*(Credit|credit|crédit)/);
        }
        const installEvent = getPlayerView(installed, side).publicEvents.at(
          -1,
        )!;
        const installation = formatChronicleEvent(installEvent, side, {
          cardPresentationsById: presentations,
          translate,
          turnSide: "runner",
          omitTurnActorPrefix: true,
        });
        expect(installation.title).toContain(presentations[CARD]!.title);
        const events = getPlayerView(state, side).publicEvents;
        const opened =
          mode === "ordered"
            ? formatChronicleEffectItems(
                getPlayerView(ordering, side).publicEvents.at(-1)!,
                side,
                presentations,
                translate,
                {
                  turnSide: "corp",
                  omitTurnActorPrefix: true,
                },
              ).find((item) => item.id.endsWith(":turn-start-order"))
            : undefined;
        if (opened) {
          expect(opened.title).toContain(presentations[CARD]!.title);
          expect(opened.title).toMatch(/wählt|chooses|choisit/);
        }
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        expect(text).toContain(installation.title);
        for (const effect of effects) expect(text).toContain(effect.title);
        if (opened) expect(text).not.toContain(opened.title);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
    }
  },
);
