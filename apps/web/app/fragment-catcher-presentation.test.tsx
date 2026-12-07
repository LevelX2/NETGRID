import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  boardCardActionLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  fixture,
  runDamage,
  corpDamage,
  apply,
  choose,
  offer,
  prevent,
  packet,
} from "../../../tests/maintenance-window/fragment-catcher/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders real prevention, decline, overload and maintenance in %s for both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const mode of ["run", "corp"] as const) {
      const f = fixture();
      const source = f.installed[733]![0]!;
      const opened = mode === "run" ? runDamage(f) : corpDamage(f);
      for (const view of [
        getPlayerView(opened, "runner"),
        buildMatchPlayerOffer(getPlayerView(opened, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
          /missing|undefined/,
        );
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, cards, view),
        );
        expect(new Set(labels).size).toBe(3);
        for (const label of labels.slice(1)) {
          expect(label).toContain(cards[733]!.title);
          expect(label).toMatch(/Überlast|Overload|Surcharge/);
          expect(label).not.toMatch(/0 Credit|0 credit|0 crédit/);
        }
      }
      const used = prevent(opened, source, 0, 2);
      const partial = prevent(opened, source, 0, 1);
      const declined = choose(opened, "pass");
      const repairFixture = fixture();
      const overloaded = prevent(
        packet(repairFixture.state, "net", 1).state,
        repairFixture.installed[733]![0]!,
        0,
        1,
      );
      const repairAction = offer(
        overloaded,
        "runner",
        (a) => a.type === "repair_card",
      );
      expect(
        boardCardActionLabel(
          getPlayerView(overloaded, "runner"),
          repairAction,
          cards,
          locale,
        ),
      ).toMatch(/Wartung|Maintenance|maintenance/);
      const repaired = apply(overloaded, repairAction);
      for (const [kind, state] of [
        ["opened", opened],
        ["used", used],
        ["partial", partial],
        ["declined", declined],
        ["repaired", repaired],
      ] as const) {
        for (const side of ["runner", "corp"] as const) {
          const view = getPlayerView(state, side);
          const event = view.publicEvents.at(-1)!;
          const item = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: cards,
          });
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain(cards[733]!.title);
          expect(item.title).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|eine Entscheidung beantwortet|missing|undefined/,
          );
          if (kind === "used" || kind === "partial") {
            expect(event.publicPayload).toMatchObject({
              enteredMaintenance: true,
              paidCredits: 0,
              preventedAmount: kind === "used" ? 2 : 1,
              damageType: mode === "run" ? "net" : "meat",
            });
            expect(html).toMatch(/überlast|overloaded|surcharge/);
            expect(html).toContain("Runner");
          }
          for (const id of [
            ...state.corp.hq,
            ...state.corp.rd,
            ...state.runner.grip,
          ])
            expect(JSON.stringify(event)).not.toContain('"' + id + '"');
        }
      }
      expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
    }
  },
);
