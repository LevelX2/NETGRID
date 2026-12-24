import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  access,
  apply,
  bank,
  freeTrash,
  offer,
  position,
  spend,
  BANK,
  REDRAW,
  SPEND,
} from "../../../../tests/chrysalid-matrix/rusty/fixture";
import { ChroniclePanel } from "./ChroniclePanel";
import { actionButtonLabel } from "../../app/action-board/action-label";
import en from "../../messages/en.json";
import de from "../../messages/de.json";
import fr from "../../messages/fr.json";

const messages = { en, de, fr };
const f = position({ seed: "chronicle" });
const banked = bank(f.state);
const started = spend(banked);
const accessed = access(started, f.first);
const trashed = apply(accessed, freeTrash(accessed)!);
const redraw = offer(
  f.state,
  "runner",
  (a) => a.payload?.runnerAbility === REDRAW,
);
const drawn = apply(f.state, redraw);
for (const locale of ["de", "en", "fr"] as const)
  for (const side of ["corp", "runner"] as const)
    it(`shows only actual public Rusty effects in ${locale} for ${side}`, () => {
      expect(getPlayerView(banked, "runner").own.maxHandSize).toBe(getPlayerView(f.state, "runner").own.maxHandSize - 2);
      expect(started.runner.clicks).toBe(f.state.runner.clicks);
      expect(trashed.corp.archives).toContain(f.first);
      expect(trashed.corp.rd).toContain(f.second);
      expect(trashed.runner.credits).toBe(accessed.runner.credits);
      expect(drawn.runner.grip).toHaveLength(2);
      const title = {
        en: "Rusty, Apprentice Vandal",
        de: "Rusty, angehender Vandale",
        fr: "Rusty, apprenti vandale",
      }[locale];
      const cards = {
        1065: { title, displayTitle: title },
        514: { title: "Scorched Earth", displayTitle: "Scorched Earth" },
      };
      const actual = (state: typeof f.state, stage: string) =>
        getPlayerView(state, side).publicEvents.find(
          (e) => e.publicPayload.storedAccessTrashStage === stage,
        )!;
      const events = [
        actual(banked, "banked"),
        actual(started, "run_started"),
        actual(trashed, "trashed"),
        actual(drawn, "redraw"),
      ];
      const html = events
        .map((event) =>
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages[locale]}>
              <ChroniclePanel
                side={side}
                events={[event]}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                cardLanguage={locale}
                displayMode="text-card"
                detailMode="full"
                onFocusCard={() => undefined}
              />
            </IntlProvider>,
          ),
        )
        .join("\n");
      expect(markupText(html)).toContain(title);
      expect(markupText(html)).toContain(
        {
          de: "Handkartenlimit dauerhaft von",
          en: "Permanently reduced hand size from",
          fr: "Taille maximale de la main réduite définitivement",
        }[locale],
      );
      expect(markupText(html)).toContain(
        {
          de: "Reservierte Aktion für einen Run",
          en: "Used the reserved action for a run",
          fr: "Action réservée utilisée pour un piratage",
        }[locale],
      );
      expect(markupText(html)).toContain(
        {
          de: "kostenlos getrasht",
          en: "at no cost",
          fr: "effacée gratuitement",
        }[locale],
      );
      expect(markupText(html)).toContain("Scorched Earth");
      expect(markupText(html)).toContain(
        {
          de: "sofort gezogen",
          en: "drawn immediately",
          fr: "immédiatement piochées",
        }[locale],
      );
      const labels = [
        offer(f.state, "runner", (a) => a.payload?.runnerAbility === BANK),
        offer(banked, "runner", (a) => a.payload?.runnerAbility === SPEND),
        redraw,
        freeTrash(accessed)!,
      ].map((a) => actionButtonLabel(a, cards, locale));
      expect(labels[0]).toContain(
        { de: "dauerhaft", en: "permanent", fr: "permanente" }[locale],
      );
      expect(labels[1]).toContain(
        {
          de: "Vorbereitete Aktion",
          en: "prepared run",
          fr: "action préparée",
        }[locale],
      );
      expect(labels[2]).toContain(
        { de: "zwei Karten", en: "draw two", fr: "deux cartes" }[locale],
      );
      expect(labels[3]).toContain(
        { de: "kostenlos", en: "for free", fr: "gratuitement" }[locale],
      );
      for (const id of drawn.runner.grip) {
        expect(JSON.stringify(events[3]?.publicPayload)).not.toContain(id);
        expect(html).not.toContain(id);
      }
    });
