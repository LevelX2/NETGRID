import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  stillWorthSomethingFixture,
  sellHardware,
} from "../../../packages/engine/src/test-fixtures/still-worth-something";
import {
  applyChoice,
  putCorpRootInRemote,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "shows source, cost target and actual gain/draw in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const mode of ["normal", "empty", "pay_credit", "take_tag"] as const) {
      const f = stillWorthSomethingFixture();
      if (mode === "empty") {
        for (const id of [...f.state.runner.stack]) {
          removeEverywhere(f.state, id);
          f.state.runner.heap.push(id);
          f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
        }
      }
      if (mode === "pay_credit" || mode === "take_tag") {
        const city = putCorpRootInRemote(f.state, 525);
        f.state.cardInstances[city]!.rezzed = f.state.cardInstances[
          city
        ]!.faceup = true;
      }
      const start = f.state.eventLog.length,
        top = f.state.runner.stack[0];
      const opened = sellHardware(f.state, f.source, f.target);
      const completed =
        mode === "pay_credit" || mode === "take_tag"
          ? applyChoice(opened, "runner", mode)
          : opened;
      expect(opened.runner.credits).toBe(f.state.runner.credits + 4);
      expect(completed.runner.credits).toBe(
        f.state.runner.credits + 4 - (mode === "pay_credit" ? 1 : 0),
      );
      expect(completed.runner.tags).toBe(
        f.state.runner.tags + (mode === "take_tag" ? 1 : 0),
      );
      expect(completed.runner.clicks).toBe(f.state.runner.clicks - 1);
      expect(completed.runner.heap).toEqual(
        expect.arrayContaining([f.source, f.target]),
      );
      expect(completed.runner.stack.length).toBe(
        f.state.runner.stack.length - (top ? 1 : 0),
      );
      if (top) expect(completed.runner.grip).toContain(top);
      for (const snapshot of new Set([opened, completed]))
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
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
          expect(text).toContain(presentations[1224]!.title);
          expect(text).toContain(
            presentations[f.state.cardInstances[f.target]!.definitionId]!.title,
          );
          expect(text).toMatch(/4.*(Credit|credit|crédit)/);
          expect(text).toMatch(/(getrasht|trash|effac)/i);
          if (mode === "empty")
            expect(text).not.toMatch(/1 (Karte gezogen|card|carte piochée)/);
          else expect(text).toMatch(/1 (Karte gezogen|card|carte piochée)/);
          if (snapshot === completed && completed !== opened) {
            expect(text).toContain(presentations[525]!.title);
            expect(text).toMatch(
              mode === "pay_credit"
                ? /1.*(Credit|credit|crédit)/
                : /1.*(Tag|tag|marquage)/,
            );
          }
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          if (top) {
            expect(html).not.toContain(top);
            expect(JSON.stringify(events)).not.toContain(top);
          }
        }
    }
  },
);
