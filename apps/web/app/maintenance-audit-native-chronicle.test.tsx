import { accessibleCreditText } from "../test-utils/markup";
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
    const f = mule([266, 224]),
      accepted = chooseMule(f.state, "use"),
      declined = chooseMule(f.state, "decline");
    const trashWindow = applyMule(
      accepted,
      muleOffer(accepted, "runner", "continue_run"),
    );
    const target = trashWindow.runner.rig.programs.find(id => trashWindow.cardInstances[id]!.definitionId === 266)!;
    const other = trashWindow.runner.rig.programs.find(id => id !== target)!;
    const targetOption = trashWindow.pendingChoice!.options.find(option => option.value === target)!;
    const trashed = chooseMule(trashWindow, targetOption.id);
    expect(accepted.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(1);
    expect(declined.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
    expect(trashed.runner.heap).toContain(target);
    expect(trashed.runner.rig.programs).toContain(other);
    const p = phantom(461, true),
      trace = beginRun(p);
    const cancelled = chooseTrace(
      trace,
      trace.pendingChoice!.options.find((o) => o.value === p.transmitter)!.id,
    );
    const panorama = allAtOnceFixture(),
      running = activateAllAtOnce(panorama.state, "rd");
    expect(running.run?.attackedServerId).toBe("rd");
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
          if (sample.state === trashed) {
            expect(event.publicPayload).toMatchObject({ sourceDefinitionId: 691, trashedCardDefinitionId: 266, trashedCount: 1 });
          }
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
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const body = accessibleCreditText(html).replace(/\s+/gu, " ");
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
