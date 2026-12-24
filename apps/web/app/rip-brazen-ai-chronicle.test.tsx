import { accessibleCreditText } from "../test-utils/markup";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { brazen, brazenAccess } from "../../../tests/cards/brazen-ai/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "nicht stehlen", "5 Credits"],
  ["en", en, "Do not steal", "5 credits"],
  ["fr", fr, "Ne pas voler", "5 crédits"],
] as const)(
  "matches amount and both access resolutions and that R&D publicly shows Brazen AI, in %s",
  (locale, messages, button, payout) => {
    const f = brazenAccess({ rd: true });
    const a = getLegalActions(f.access, "runner").find(
      (x) => x.type === "decline_trash",
    )!;
    const b = getLegalActions(f.access, "runner").find(
      (x) => x.type === "steal_agenda",
    )!;
    expect(localizedActionButtonLabel(a, locale)).toContain(button);
    expect(localizedActionButtonLabel(a, locale)).toContain(payout);
    const decline = apply(f.access, "runner", (x) => x.actionId === a.actionId);
    const steal = apply(f.access, "runner", (x) => x.actionId === b.actionId);
    expect(decline.runner.credits - f.access.runner.credits).toBe(5);
    expect(steal.runner.credits - f.access.runner.credits).toBe(0);
    expect(decline.corp.rd).toContain(f.id);
    expect(decline.runner.scoreArea).not.toContain(f.id);
    expect(steal.runner.scoreArea).toContain(f.id);
    expect(steal.corp.rd).not.toContain(f.id);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const markup = (s: typeof f.access) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
      expect(
        getPlayerView(f.access, side).publicEvents.at(-1)?.publicPayload
          .publicRevealDefinitionId,
      ).toBe(brazen);
      const accessText = accessibleCreditText(markup(f.access));
      const declineText = accessibleCreditText(markup(decline));
      const stealText = accessibleCreditText(markup(steal));
      expect(accessText).toContain(cards[brazen]!.title);
      expect(declineText).toContain(cards[brazen]!.title);
      expect(declineText.toLowerCase()).toContain(payout.toLowerCase());
      expect(stealText).toContain(cards[brazen]!.title);
      expect(stealText.toLowerCase()).not.toContain(payout.toLowerCase());
    }
  },
);
