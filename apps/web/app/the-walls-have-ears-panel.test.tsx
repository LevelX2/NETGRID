import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  choose,
  fixture,
  look,
  offer,
  reachWindow,
  start,
} from "../../../tests/maintenance-window/the-walls-have-ears/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardSpec as walls } from "../../../packages/cards/src/specs/maintenance-window/mw_r38_the-walls-have-ears.card-spec";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de", "en", "fr"] as const)(
  "shows just the final access decision with the run action number in %s",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const before = fixture();
    const opened = reachWindow(start(before));
    const accepted = look(opened);
    const completed = choose(accepted, "done");
    const declined = apply(
      opened,
      offer(opened, "runner", (a) => a.type === "continue_run"),
    );
    const empty = fixture();
    for (const id of empty.corp.hq) {
      empty.corp.rd.push(id);
      empty.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    empty.corp.hq = [];
    const immediate = look(reachWindow(start(empty)));
    const expected = {
      de: [
        "HQ-Karten privat angesehen. Auf alle Zugriffe verzichtet.",
        "Reguläre Zugriffe gewählt.",
        "HQ war leer. Auf alle Zugriffe verzichtet.",
      ],
      en: [
        "cards in HQ. Gave up all accesses.",
        "Chose normal accesses.",
        "HQ was empty. Gave up all accesses.",
      ],
      fr: [
        "cartes de HQ consultées en privé.",
        "Accès normaux choisis.",
        "HQ était vide.",
      ],
    }[locale];
    for (const [state, result] of [
      [opened, null],
      [accepted, null],
      [completed, expected[0]],
      [declined, expected[1]],
      [immediate, expected[2]],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const context = getPlayerView(state, side).publicEvents;
        const events = context.filter(
          (event) => event.eventId > before.eventLog.at(-1)!.eventId,
        );
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={{ de, en, fr }[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                turnContextEvents={context}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html.match(/class="chronicleEntry /g) ?? []).toHaveLength(
            result ? 1 : 0,
          );
          if (!result) continue;
          expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
          expect(html).toContain('<span aria-hidden="true">2</span>');
          const text = markupText(html);
          expect(text).toContain(titles[698]!.title);
          expect(text).toContain(result.replace(/\.$/u, ""));
          const gain = walls.engine.abilities[0]!.effects.find(
            (effect) => effect.kind === "gain_credits",
          )!.amount;
          expect(html.split(`data-credit-amount="${gain}"`).length - 1).toBe(
            state === declined ? 0 : 1,
          );
        }
      }
    }
  },
);
