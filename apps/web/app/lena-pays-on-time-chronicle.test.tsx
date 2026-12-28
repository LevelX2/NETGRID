import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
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
      const beforeIncome = state;
      const lenaSources = f.sources.slice(
        0,
        mode === "copies" || mode === "ordered" ? 2 : 1,
      );
      const expectedLenaIncome = mode === "no_run" ? 0 : lenaSources.length;
      expect(
        lenaSources.map(
          (id) => beforeIncome.cardInstances[id]!.counters?.bit ?? 0,
        ),
      ).toEqual(lenaSources.map(() => (mode === "no_run" ? 0 : 1)));
      state = endTurn(endTurn(state, "runner"), "corp");
      const ordering = state;
      if (mode === "copies") expect(state.pendingChoice).toBeUndefined();
      state = resolveIncomeOrder(state);
      expect(state.runner.credits - beforeIncome.runner.credits).toBe(
        expectedLenaIncome + (mode === "ordered" ? 1 : 0),
      );
      expect(
        lenaSources.map((id) => state.cardInstances[id]!.counters?.bit ?? 0),
      ).toEqual(lenaSources.map(() => 0));
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, { turnSide: "runner", omitTurnActorPrefix: true }).filter((item) => item.cardDefinitionId === CARD);
        expect(effects).toHaveLength(expectedLenaIncome);
        const payouts =
          event.publicPayload.resolvedEffects?.filter(
            (e) =>
              e.sourceDefinitionId === CARD && e.kind === "take_hosted_credits",
          ) ?? [];
        expect(
          payouts.map((e) => ({
            side: e.side,
            amount: e.amount,
            remaining: e.remainingCounters,
          })),
        ).toEqual(
          Array.from({ length: expectedLenaIncome }, () => ({
            side: "runner",
            amount: 1,
            remaining: 0,
          })),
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
            ? withChroniclePresentationForTest(getPlayerView(ordering, side).publicEvents.at(-1)!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, {
                  turnSide: "corp",
                  omitTurnActorPrefix: true,
                }).find((item) => item.id.endsWith(":turn-start-order"))
            : undefined;
        if (mode === "ordered") {
          expect(opened).toBeDefined();
          expect(
            getPlayerView(ordering, side).publicEvents.at(-1)?.publicPayload
              .turnStartOrderOpened?.side,
          ).toBe("runner");
        }
        if (opened) {
          expect(opened.title).toContain(presentations[CARD]!.title);
          expect(opened.turnStartSide).toBe("runner");
          expect(opened.title).toContain({
            de: "Nächsten Effekt bei Zugbeginn wählen",
            en: "Choose the next effect at the start of the turn",
            fr: "Choisir le prochain effet au début du tour",
          }[locale]);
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
        const text = accessibleCreditText(html);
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
