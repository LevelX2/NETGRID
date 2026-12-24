import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  actionButtonLabel,
  boardCardActionLabel,
  contextualCardActionLabel,
} from "./action-board-ui";
import {
  BACKSTOP,
  main,
  ice,
  moveCorpCardToHq,
  install,
  rez,
  visible,
} from "../../../tests/maintenance-window/backstop/fixture";
import {
  fixture,
  operation,
  choose,
} from "../../../tests/maintenance-window/replacement-by-parts-list/fixture";
import { apply } from "../../../tests/maintenance-window/backstop/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const cards = Object.fromEntries(
  listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
);

it.each(["de", "en", "fr"] as const)(
  "presents native and numbered installation/rez and real public results in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      Object.values(cards).map((c) => [
        c.cardDefinitionId,
        {
          title: c.title,
          ...(c.localizations ? { localizations: c.localizations } : {}),
        },
      ]),
    );
    const s = main("backstop-presentation");
    const target = ice(s, 491, "hq", "inner");
    const outer = ice(s, 491, "hq", "outer");
    const foreign = ice(s, 491, "rd", "foreign-inner");
    const source = moveCorpCardToHq(s, BACKSTOP);
    const installed = install(s, source);
    const rezzed = rez(installed, source);
    expect(installed.corp.servers.find((server) => server.id === "hq")!.root).toContain(source);
    expect(installed.corp.servers.find((server) => server.id === "hq")!.ice).toEqual([target, outer]);
    expect(rezzed.cardInstances[source]!.rezzed).toBe(true);
    expect(rezzed.corp.credits).toBe(installed.corp.credits - 2);
    for (const [state, type] of [
      [s, "install_card"],
      [installed, "rez_card"],
    ] as const) {
      const native = getPlayerView(state, "corp");
      const labels: string[][] = [];
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const action = view.legalActions.find(
          (a) =>
            a.type === type &&
            a.source === source &&
            (type === "rez_card" || a.payload?.serverId === "hq"),
        )!;
        expect(action).toBeDefined();
        const names = [
          actionButtonLabel(action, presentations, locale),
          contextualCardActionLabel(action, presentations, locale),
          boardCardActionLabel(view, action, presentations, locale),
        ];
        for (const label of names) {
          expect(label.length).toBeGreaterThan(0);
          expect(label).not.toMatch(
            /Gegenlager|Backstop|undefined|action[A-Z]/,
          );
        }
        labels.push(names);
      }
      expect(labels[0]).toEqual(labels[1]);
    }
    for (const side of ["corp", "runner"] as const) {
      expect(visible(installed, target, side).strength).toBe(2);
      expect(visible(rezzed, target, side).strength).toBe(4);
      expect(visible(rezzed, outer, side).strength).toBe(2);
      expect(visible(rezzed, foreign, side).strength).toBe(2);
      for (const [state, type, named] of [
        [installed, "install_card", false],
        [rezzed, "rez_card", true],
      ] as const) {
        const event = getPlayerView(state, side)
          .publicEvents.slice()
          .reverse()
          .find((e) => e.type === type)!;
        expect(event).toBeDefined();
        if (!named)
          expect(event.publicPayload.cardDefinitionId).toBeUndefined();
        for (const cardLanguage of ["de", "en"] as const)
          for (const detailMode of ["simple", "full"] as const) {
            const text = markupText(renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={[event]}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={presentations}
                  displayMode="placeholder"
                  cardLanguage={cardLanguage}
                  detailMode={detailMode}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            ));
            if (!named) expect(text).toContain(locale === "fr" ? "QG" : "HQ");
            if (named)
              expect(text).toContain(
                cardLanguage === "de" ? "Gegenlager" : "Backstop",
              );
            else expect(text).not.toMatch(/Gegenlager|Backstop/);
            expect(text).not.toMatch(
              /undefined|Aktion ausgeführt|Action executed|Action exécutée/,
            );
          }
      }
    }

    // Native exchange trashes the active source; the normal result owner names
    // both removed and installed upgrades and the current board loses the bonus.
    const f = fixture(BACKSTOP, [624]);
    const receiver = ice(f.state, 491, f.server, "exchange-receiver");
    expect(visible(f.state, receiver).strength).toBe(4);
    const unaffectedReceiver = ice(f.state, 491, f.server, "exchange-outer");
    const replaced = choose(
      apply(f.state, operation(f.state, f.source, f.predecessor)),
      f.targets[0],
    );
    for (const side of ["corp", "runner"] as const) {
      expect(visible(replaced, receiver, side).strength).toBe(2);
      expect(visible(replaced, unaffectedReceiver, side).strength).toBe(2);
      expect(replaced.corp.archives).toContain(f.predecessor);
      expect(replaced.corp.servers.find((server) => server.id === f.server)!.root).toContain(f.targets[0]);
      const events = getPlayerView(replaced, side).publicEvents.slice(
        f.state.eventLog.length,
      );
      const text = markupText(renderToStaticMarkup(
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
            displayMode="placeholder"
            cardLanguage="en"
            detailMode="full"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      ));
      expect(text).toContain("Backstop");
      expect(text).not.toMatch(
        /undefined|Aktion ausgeführt|Action executed|Action exécutée/,
      );
    }
  },
);
