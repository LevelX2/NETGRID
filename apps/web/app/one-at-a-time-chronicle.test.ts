import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { afterEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { buildMatchPlayerOffer } from "../../../packages/engine/src/game/player-offer";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  runnerPosition,
  run,
  chooseCards,
} from "../../../tests/maintenance-window/one-at-a-time/fixture";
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
afterEach(() => vi.restoreAllMocks());

it.each(["de", "en", "fr"] as const)(
  "shows native/numbered choices and real chronicle outcomes with parameter variants in %s",
  (locale) => {
    const original = registry.cardImplementationForDefinitionId;
    let maximum = 1;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1234 || !impl
          ? impl
          : {
              ...impl,
              successfulRunFollowups: impl.successfulRunFollowups!.map((f) =>
                f.kind === "corp_stored_access_limit" ? { ...f, maximum } : f,
              ),
            };
      },
    );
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
    for (maximum of [1, 2, 4])
      for (const server of ["hq", "rd"] as const) {
        const f = runnerPosition(server);
        const opened = run(f, "prep");
        const native = getPlayerView(opened, "corp");
        const offered = buildMatchPlayerOffer(native);
        const choice = native.pendingChoice!,
          numbered = offered.pendingChoice!;
        const prompt = choicePromptPresentationLabel(choice, locale);
        expect(prompt).toContain(String(maximum));
        expect(prompt).not.toBe(choice.prompt);
        expect(choicePromptPresentationLabel(numbered, locale)).toBe(prompt);
        for (let i = 0; i < choice.options.length; i++) {
          const label = choiceOptionPresentationLabel(
            choice,
            choice.options[i]!,
            locale,
            titles,
          );
          expect(
            choiceOptionPresentationLabel(
              numbered,
              numbered.options[i]!,
              locale,
              titles,
            ),
          ).toBe(label);
          expect(label).not.toContain(titles[1234]!.title);
          if (i === 0) expect(label).toContain(String(maximum));
        }
        expect(JSON.stringify(offered)).not.toContain(
          "corpStoredAccessLimitQuoteJson",
        );
        for (const use of [false, true]) {
          const completed = chooseCards(opened, [use ? "use" : "decline"]);
          for (const side of ["corp", "runner"] as const) {
            const opening = getPlayerView(opened, side).publicEvents.at(-1)!;
            const events = getPlayerView(completed, side).publicEvents.slice(
              getPlayerView(f.state, side).publicEvents.length,
            );
            const result = events.at(-1)!;
            for (const e of [opening, result]) {
              expect(shouldSuppressChronicleEventItem(e)).toBe(false);
              const title = formatChronicleEvent(e, side, {
                translate,
                cardPresentationsById: titles,
              }).title;
              expect(title).toContain(titles[1234]!.title);
              expect(title).toContain(String(maximum));
              expect(title).toContain(
                server === "hq" ? "HQ" : translate("server.rd"),
              );
              expect(title).not.toMatch(
                /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
              );
            }
            expect(result.publicPayload).toMatchObject({
              storedAccessLimitUsed: use,
              storedAccessLimitMaximum: maximum,
              storedAccessLimitServerId: server,
            });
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
            expect(html).toContain(titles[1234]!.title);
            expect(html).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
            );
            expect(html).not.toContain(f.sources[0]!);
            // No identities of the remaining hidden stack are included in events or quotes.
            for (const id of completed.corp.rd.slice(1))
              expect(JSON.stringify(events)).not.toContain('"' + id + '"');
          }
        }
      }
  },
);
