import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  fixture,
  run,
  chooseCards,
  finishRun,
  apply,
  offer,
} from "../../../tests/maintenance-window/back-exit/fixture";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders Back Exit selection, return and decline in %s without revealing hidden targets",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const maintenanceFixture = fixture();
    let maintained = finishRun(
      chooseCards(run(maintenanceFixture), [maintenanceFixture.target]),
    );
    while (maintained.runner.clicks > 0)
      maintained = apply(
        maintained,
        offer(maintained, "runner", (a) => a.type === "gain_credit"),
      );
    maintained = apply(
      maintained,
      offer(maintained, "runner", (a) => a.type === "end_turn"),
    );
    maintained = apply(
      maintained,
      offer(maintained, "corp", (a) => a.type === "mandatory_draw"),
    );
    maintained = apply(
      maintained,
      offer(
        maintained,
        "corp",
        (a) =>
          a.type === "repair_card" &&
          a.source === maintenanceFixture.sources[0],
      ),
    );
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(maintained, side).publicEvents.at(-1)!;
      const title = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: titles,
      }).title;
      expect(title).toContain(titles[700]!.title);
      expect(title).not.toMatch(
        /Aktion ausgeführt|Action executed|Action effectuée/,
      );
      const html = renderToStaticMarkup(
        createElement(IntlProvider, {
          locale,
          messages: messages[locale],
          timeZone: "UTC",
          onError: (e) => {
            throw e;
          },
          children: createElement(ChroniclePanel, {
            events: [event],
            side,
            cardDetailsById: {},
            cardPresentationsById: titles,
            displayMode: "text-card",
            detailMode: "simple",
            cardLanguage: "en",
            onFocusCard: () => {},
          }),
        }),
      );
      expect(html).toContain(titles[700]!.title);
    }
    for (const known of [false, true]) {
      const f = fixture(known ? 674 : 599, known),
        opened = run(f);
      const choice = getPlayerView(opened, "corp").pendingChoice!;
      expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
      expect(opened.run?.successful).toBe(true);
      expect(opened.run?.breach).toBeUndefined();
      expect(choicePromptPresentationLabel(choice, locale)).toContain("1");
      expect(choicePromptPresentationLabel(choice, locale)).not.toBe(
        choice.prompt,
      );
      expect(
        choiceOptionPresentationLabel(
          choice,
          choice.options.find((o) => o.value === f.target)!,
          locale,
          titles,
        ),
      ).toContain(titles[known ? 674 : 599]!.title);
      expect(
        choicePromptPresentationLabel(
          {
            ...choice,
            choiceId: 1,
            options: choice.options.map((o, i) => ({ ...o, id: i + 1 })),
          },
          locale,
        ),
      ).toBe(choicePromptPresentationLabel(choice, locale));
      for (const use of [false, true]) {
        const completed = chooseCards(opened, use ? [f.target] : []);
        expect(completed.corp.credits).toBe(
          opened.corp.credits - (use ? 1 : 0),
        );
        expect(completed.corp.hq.includes(f.target)).toBe(use);
        expect(
          completed.corp.servers
            .find((s) => s.id === f.serverId)
            ?.root.includes(f.target),
        ).toBe(!use);
        expect(
          Boolean(completed.cardInstances[f.sources[0]!]!.maintenance),
        ).toBe(use);
        expect(completed.run?.successful).toBe(true);
        expect(completed.run?.breach).toBeDefined();
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(completed, side).publicEvents.slice(
            getPlayerView(f.state, side).publicEvents.length,
          );
          const current = events.at(-1)!;
          expect(withChroniclePresentationForTest(current, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          if (!known)
            expect(
              current.publicPayload.corpRootToHqTargetDefinitionId,
            ).toBeUndefined();
          else if (use)
            expect(current.publicPayload.corpRootToHqTargetDefinitionId).toBe(
              674,
            );
          const title = formatChronicleEvent(current, side, {
            translate,
            cardPresentationsById: titles,
          }).title;
          expect(title).toContain(titles[700]!.title);
          expect(title).toContain(locale === "fr" ? "QG" : "HQ");
          if (use) {
            expect(title).toContain(
              known ? titles[674]!.title : translate("card.unknown"),
            );
            expect(title).toContain("1");
          }
          const html = renderToStaticMarkup(
            createElement(IntlProvider, {
              locale,
              messages: messages[locale],
              timeZone: "UTC",
              onError: (e) => {
                throw e;
              },
              children: createElement(ChroniclePanel, {
                events,
                side,
                cardDetailsById: {},
                cardPresentationsById: titles,
                displayMode: "text-card",
                detailMode: "simple",
                cardLanguage: "en",
                onFocusCard: () => {},
              }),
            }),
          );
          expect(html).toContain(titles[700]!.title);
          expect(html).not.toContain(f.target);
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          if (!known) {
            expect(html).not.toContain(titles[599]!.title);
            expect(JSON.stringify(events)).not.toContain(f.target);
          }
        }
      }
    }
  },
);
