import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  wastelandCorpFixture,
  wastelandId,
} from "../../../tests/cards/wasteland/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "automatisch verhindert",
    "Schutz für diesen Zug übrig: 1",
    "verbleibender Schaden: 0",
  ],
  [
    "en",
    en,
    "automatically prevented",
    "Protection left this turn: 1",
    "damage remaining: 0",
  ],
  [
    "fr",
    fr,
    "évités automatiquement",
    "Protection restante ce tour : 1",
    "dégâts restants : 0",
  ],
] as const)(
  "shows visible prevention, remaining protection and residual damage without revealing hidden Grip (%s)",
  (locale, messages, prevented, allowance, residual) => {
    const f = wastelandCorpFixture({ seed: `factual-wasteland-${locale}` });
    const hit = apply(
      f.corp,
      "corp",
      (a) =>
        a.type === "activated_card_ability" &&
        (a.source === f.solo || a.payload?.cardId === f.solo),
    );
    expect(hit.pendingChoice).toBeUndefined();
    expect(getPlayerView(f.ready, "runner").own.maxHandSize).toBe(5);
    expect(getPlayerView(f.installed, "runner").own.maxHandSize).toBe(4);
    expect(hit.runner.grip).toEqual(f.corp.runner.grip);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(hit, side);
      const receipt = view.publicEvents.at(-1)!;
      expect(receipt.publicPayload.damageAmount).toBe(0);
      const prevention = receipt.publicPayload.automaticDamagePrevention;
      expect(typeof prevention).toBe("string");
      const [source, type, preventedAmount, remaining, residualDamage] =
        String(prevention).split(":");
      expect({
        source: Number(source),
        type,
        preventedAmount: Number(preventedAmount),
        remaining: Number(remaining),
        residualDamage: Number(residualDamage),
      }).toEqual({
        source: wastelandId,
        type: "meat",
        preventedAmount: 1,
        remaining: 1,
        residualDamage: 0,
      });
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={[
              getPlayerView(f.installed, side).publicEvents.at(-1)!,
              receipt,
            ]}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(markup).toContain(cards[wastelandId]!.title);
      expect(markup).toContain(prevented);
      expect(markup).toContain(allowance);
      expect(markup).toContain(residual);
      expect(markup).toMatch(/\b5\s*→\s*4\b/u);
      for (const card of hit.runner.grip) {
        expect(markup).not.toContain(card);
        expect(JSON.stringify(receipt)).not.toContain(card);
      }
    }
  },
);
