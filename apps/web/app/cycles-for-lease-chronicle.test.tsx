import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CARD,
  fixture,
  runnerTurn,
  endRunnerTurn,
  run,
  choose,
} from "../../../tests/maintenance-window/cycles-for-lease/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders actual withdrawals and no phantom payout in %s, from both sides",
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
    for (const mode of [
      "paid",
      "blocked",
      "hidden",
      "ordered",
      "copies",
    ] as const) {
      const f = fixture(
        mode === "ordered"
          ? [CARD, 637]
          : mode === "copies"
            ? [CARD, CARD, CARD]
            : [CARD],
        mode !== "hidden",
      );
      let state = runnerTurn(f.state);
      if (mode === "blocked") state = run(state, f.servers[0]!);
      state = endRunnerTurn(state);
      const ordering = state;
      if (mode === "ordered") state = choose(state, "source_" + f.sources[0]);
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, { turnSide: "corp", omitTurnActorPrefix: true }).filter((item) => item.cardDefinitionId === CARD);
        expect(effects).toHaveLength(
          mode === "paid" || mode === "ordered" ? 1 : mode === "copies" ? 3 : 0,
        );
        // The payout comes from the specific card's hosted credits.
        const withdrawals = (event.publicPayload.resolvedEffects ?? []).filter(
          (entry) =>
            entry.kind === "take_hosted_credits" &&
            entry.sourceDefinitionId === CARD,
        );
        expect(withdrawals).toHaveLength(effects.length);
        const refs = f.sources.slice(0, effects.length).map((id) => {
          expect(state.corp.servers.flatMap((server) => server.root)).toContain(
            id,
          );
          return side === "corp" ? id : publicInstallationOf(state, id);
        });
        expect(new Set(refs).size).toBe(effects.length);
        expect(
          withdrawals.map((entry) => entry.sourceCardInstanceId).sort(),
        ).toEqual(refs.sort());
        for (const entry of withdrawals) expect(entry.amount).toBe(2);
        for (const effect of effects) {
          expect(effect.title).toContain(presentations[CARD]!.title);
          expect(effect.title).toMatch(/2.*(Credits|credits|crédits)/);
        }
        const events =
          mode === "ordered"
            ? [...getPlayerView(ordering, side).publicEvents.slice(-1), event]
            : [event];
        const opened =
          mode === "ordered"
            ? withChroniclePresentationForTest(events[0]!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate).find((item) => item.id.endsWith(":turn-start-order"))
            : undefined;
        if (mode === "ordered") expect(opened).toBeDefined();
        if (opened) {
          expect(opened.title).toContain(presentations[CARD]!.title);
          expect(opened.turnStartSide).toBe("corp");
          expect(opened.title).toContain({
            de: "Nächsten Effekt bei Zugbeginn wählen",
            en: "Choose the next effect at the start of the turn",
            fr: "Choisir le prochain effet au début du tour",
          }[locale]);
          for (const server of f.servers)
            expect(opened.title).toContain(server.slice(1));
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
        for (const effect of effects) expect(text).toContain(effect.title);
        if (opened) expect(text).not.toContain(opened.title);
        if (mode === "hidden" || mode === "blocked")
          expect(text).not.toContain(presentations[CARD]!.title);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
    }
  },
);
