import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  chooseBoxProgram,
  mysteryBoxPosition,
  preventBoxTrash,
} from "../../../packages/engine/src/test-fixtures/mystery-box";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders Box prevention, actual installation and source outcomes in %s from both views",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const mode of [
      "joan",
      "return",
      "umbrella",
      "pass",
      "memory",
      "none",
      "backup",
    ] as const) {
      const f = mysteryBoxPosition(
        mode === "return" || mode === "pass"
          ? "joan"
          : mode === "memory"
            ? "umbrella"
            : mode,
        mode === "memory" ? 2 : 12,
      );
      let state = chooseBoxProgram(f.state, f.target);
      const snapshots = [state];
      if (mode === "pass") {
        for (
          let step = 0;
          step < 5 &&
          state.pendingChoice?.source.startsWith("v120.event_modification");
          step++
        ) {
          state = applyChoice(state, "runner", "pass");
          snapshots.push(state);
        }
      } else if (mode !== "none") {
        state = preventBoxTrash(
          state,
          f.guard!,
          f.box,
          mode === "return" ? 1 : 0,
        );
        snapshots.push(state);
        if (mode === "memory") {
          expect(state.pendingChoice?.source).toContain("hidden_search");
          const sacrifice = state.pendingChoice!.options.find(
            (o) => o.value === f.filler,
          )!;
          state = applyChoice(state, "runner", sacrifice.id);
          snapshots.push(state);
        }
      }
      for (const observed of snapshots)
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(observed, side).publicEvents.slice(
            f.start,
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
          const text = accessibleCreditMarkup(html)
            .replace(/<[^>]*>/g, "")
            .replaceAll("&#x27;", "'")
            .replaceAll("&amp;", "&");
          expect(text).toContain(presentations[255]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          expect(html).not.toContain("pendingRevealedStackProgramInstall");
          expect(text).not.toContain(f.target);
          const final = observed === state;
          if (final) {
            expect(text).not.toMatch(
              /wählt der Runner ein Programm|Runner chooses a program|Runner choisit un programme|Selbsttrash|self-trash|auto-effacement/,
            );
            expect(html.match(/class="chronicleEntry /g)).toHaveLength(3);
            expect(text).toContain(presentations[223]!.title);
            if (mode === "backup")
              expect(text).toContain(presentations[343]!.title);
            if (mode !== "none" && mode !== "pass" && mode !== "backup") {
              expect(text).toContain(
                presentations[
                  mode === "umbrella" || mode === "memory" ? 398 : 250
                ]!.title,
              );
              expect(text).toMatch(
                /bleibt installiert|remains installed|reste installé/,
              );
            }
            if (mode === "return")
              expect(text).toMatch(
                /Hand zurück|returned to the grip|renvoyé dans la main/,
              );
          }
        }
    }
  },
);
