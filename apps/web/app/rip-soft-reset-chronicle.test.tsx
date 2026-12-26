import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  cloak,
  softReset,
  softResetFixture,
} from "../../../tests/cards/soft-reset/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows public source and replenished stock in %s without claiming untouched stocks",
  (locale, messages) => {
    const f = softResetFixture();
    const next = apply(f.state, "runner", (a) => a.source === f.resetSource);
    const stock = (id: string) => next.cardInstances[id]!.counters?.bit ?? 0;
    for (const id of [f.empty, f.partly, f.full, f.first]) expect(stock(id)).toBe(3);
    expect(stock(f.nonStealth!)).toBe(0);
    expect(stock(f.source)).toBe(0);
    expect(next.runner.credits).toBe(f.state.runner.credits - 2);
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const targetRef = (id: string) =>
        side === "runner" ? id : publicInstallationOf(next, id);
      const events = getPlayerView(next, side).publicEvents.slice(-1);
      const replenishments = events[0]?.publicPayload.resolvedEffects?.flatMap(e =>
        e.sourceDefinitionId === softReset && e.counterMutation?.counterType === "bit" &&
          e.counterMutation.scope.kind === "public_card"
          ? [{ target: e.counterMutation.scope.cardInstanceId, amount: e.counterMutation.amount }]
          : []) ?? [];
      expect(replenishments.sort((a, b) => a.target.localeCompare(b.target))).toEqual([
        { target: targetRef(f.empty), amount: 3 },
        { target: targetRef(f.partly), amount: 2 },
        { target: targetRef(f.first), amount: 3 },
      ].sort((a, b) => a.target.localeCompare(b.target)));
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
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
        const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(plain).toContain(cards[softReset]!.title);
        expect(plain).toContain(cards[cloak]!.title);
        expect(plain).not.toContain(cards[260]!.title);
        expect(plain).not.toContain(t("details.counterUnknown"));
      }
    }
  },
);
