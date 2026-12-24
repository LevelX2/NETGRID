import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  debitFixture,
  falsifiedDebit,
} from "../../../tests/cards/falsified-debit/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "verloren"],
  ["en", en, "Lost"],
  ["fr", fr, "perd"],
] as const)(
  "shows only the Runner debit and its rezzed source to both sides in %s",
  (locale, messages, loss) => {
    const f = debitFixture({ tags: 0, counters: 2, rezzed: true });
    f.state.corp.clicks = 0;
    const s = apply(f.state, "corp", (a) => a.type === "end_turn");
    expect(s.runner.credits).toBe(f.state.runner.credits - 2);
    expect(s.corp.credits).toBe(f.state.corp.credits);
    expect(s.cardInstances[f.debit]?.advancementCounters).toBe(2);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(s, side).publicEvents.at(-1)!;
      const debitEffects = event.publicPayload.resolvedEffects?.filter(effect => effect.kind === "lose_credits" && effect.sourceDefinitionId === falsifiedDebit) ?? [];
      expect(debitEffects.map(effect => ({ side: effect.side, amount: effect.amount }))).toEqual([{ side: "runner", amount: 2 }]);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={[event]}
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
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(plain).toContain(cards[falsifiedDebit]!.title);
      expect(plain).toContain(loss);
      expect(plain).toMatch(/\b2\b/u);
    }
  },
);
