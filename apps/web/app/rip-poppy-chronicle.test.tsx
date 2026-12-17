import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  poppyFixture,
  poppyId,
  reachCurrentHqAccess,
} from "../../../tests/cards/poppy/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessDecisionDisplayLabel } from "../features/actions/access-reveal-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Kostenlos trashen, danach 2 Credits erhalten",
    "tatsächlich getrashte Karte",
  ],
  ["en", en, "Trash for free, then gain 2 credits", "for trashing"],
  [
    "fr",
    fr,
    "Effacer gratuitement, puis gagner 2 crédits",
    "carte réellement effacée",
  ],
] as const)(
  "shows the earned reward only after confirmed trash, from both sides (%s)",
  (locale, messages, button, reward) => {
    const f = poppyFixture({ seed: `poppy-web-${locale}` });
    const s = reachCurrentHqAccess(
      apply(
        f.state,
        "runner",
        (a) => a.type === "play_event" && a.source === f.source,
      ),
    );
    const r = getPlayerView(s, "runner");
    const trash = r.legalActions.find((a) => a.type === "trash_accessed_card")!;
    expect(accessDecisionDisplayLabel(trash, "HQ", { locale })).toBe(button);
    const paid = apply(s, "runner", (a) => a.actionId === trash.actionId);
    const skipped = apply(s, "runner", (a) => a.type === "decline_trash");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      function render(after: typeof paid) {
        const events = getPlayerView(after, side).publicEvents.slice(-1);
        return renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
      }
      const actual = render(paid);
      expect(actual).toContain(cards[poppyId]!.title);
      expect(actual).toContain(reward);
      expect(actual).toContain("2");
      expect(render(skipped)).not.toContain(reward);
    }
  },
);
