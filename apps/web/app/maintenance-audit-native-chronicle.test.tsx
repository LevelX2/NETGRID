import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture as mule,
  choose as chooseMule,
  apply as applyMule,
  offer as muleOffer,
} from "../../../tests/maintenance-window/mule/fixture";
import {
  fixture as phantom,
  beginRun,
  select as chooseTrace,
} from "../../../tests/maintenance-window/reactive-trace/fixture";
import {
  activateAllAtOnce,
  allAtOnceFixture,
} from "../../../packages/engine/src/test-fixtures/all-at-once-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders actual native source outcomes in %s, in both modes and both views",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = mule(),
      accepted = chooseMule(f.state, "use"),
      declined = chooseMule(f.state, "decline");
    const trashWindow = applyMule(
      accepted,
      muleOffer(accepted, "runner", "continue_run"),
    );
    const trashed = chooseMule(
      trashWindow,
      trashWindow.pendingChoice!.options[0]!.id,
    );
    const p = phantom(461, true),
      trace = beginRun(p);
    const cancelled = chooseTrace(
      trace,
      trace.pendingChoice!.options.find((o) => o.value === p.transmitter)!.id,
    );
    const panorama = allAtOnceFixture(),
      running = activateAllAtOnce(panorama.state, "rd");
    const cases: Array<{
      state: GameState;
      source: number;
      target?: number;
      result: RegExp;
    }> = [
      { state: f.state, source: 691, result: /wählt|chooses|choisit/i },
      { state: accepted, source: 691, result: /Verschleiß|wear|tension/i },
      { state: declined, source: 691, result: /verzicht|declin|renonc/i },
      {
        state: trashed,
        source: 691,
        target: 266,
        result: /trash|trasht|effac|détruit|destruction|corbeille/i,
      },
      {
        state: cancelled,
        source: 644,
        target: 461,
        result:
          locale === "de"
            ? /Aufspürversuch.*erfolglos/i
            : /unsuccessful|sans succès/i,
      },
      { state: running, source: 701, result: /Überlast|overload|surcharg/i },
    ];
    for (const sample of cases)
      for (const side of ["runner", "corp"] as const)
        for (const detailMode of ["simple", "full"] as const) {
          const view = getPlayerView(sample.state, side),
            event = view.publicEvents.at(-1)!;
          const html = accessibleCreditMarkup(
            renderToStaticMarkup(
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
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            ),
          );
          const body = html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
          expect(body).toContain(cards[sample.source]!.title);
          expect(body).toMatch(sample.result);
          if (sample.target)
            expect(body).toContain(cards[sample.target]!.title);
          expect(body).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|undefined|missing/i,
          );
          const privateIds =
            side === "runner"
              ? [...sample.state.corp.hq, ...sample.state.corp.rd]
              : sample.state.runner.grip;
          for (const id of privateIds)
            expect(html).not.toContain('"' + id + '"');
        }
  },
);
