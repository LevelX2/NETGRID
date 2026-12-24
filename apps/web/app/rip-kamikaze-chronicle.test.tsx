import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { kamikazeEncounter } from "../../../tests/cards/kamikaze/fixture";
import { markupText } from "../test-utils/markup";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Gesamtbruch", "Tarncredits", "Programm trashen"],
  ["en", en, "full break", "Stealth credits", "Trash this program"],
  ["fr", fr, "rupture complète", "Crédits furtifs", "Effacer ce programme"],
] as const)(
  "shows the binding, self-trash and total and per-source drain in %s",
  (locale, messages, total, loss, button) => {
    const f = kamikazeEncounter();
    let state = f.encounter;
    for (let i = 0; i < 2; i++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    const a = getPlayerView(state, "runner").legalActions.find(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    )!;
    expect(actionButtonLabel(a, undefined, locale)).toContain(button);
    expect(actionButtonLabel(a, undefined, locale)).toContain("(2)");
    expect(
      a.costs.some((cost) => cost.trashInstalledCardId === f.breaker),
    ).toBe(true);
    expect(a.subroutineIndexes).toEqual([0, 1]);
    const before = f.stealthSources.map((id) =>
      cardCounterAmount(state, id, "bit"),
    );
    expect(before).toEqual([2, 4]);
    state = apply(state, "runner", (option) => option.actionId === a.actionId);
    expect(state.runner.heap).toContain(f.breaker);
    expect(state.runner.rig.programs).toContain(f.secondBreaker);
    expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(
      f.stealthSources.map((id) => cardCounterAmount(state, id, "bit")),
    ).toEqual([0, 0]);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents.slice(-1)}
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
      const visible = markupText(html).replace(/\s+/gu, " ");
      const fill = (
        template: string,
        values: Record<string, string | number>,
      ) =>
        template
          .replace(/\{(\w+)\}/gu, (_, key: string) => String(values[key]))
          .replace(/\s+/gu, " ");
      expect(visible).toContain(
        fill(messages.Chronicle.details.runnerBreakerStealthDrain, {
          source: cards[1187]!.title,
          target: cards[655]!.title,
          amount: 6,
        }),
      );
      for (const [target, amount] of [
        [223, 2],
        [247, 4],
      ] as const) {
        expect(visible).toContain(
          fill(
            messages.Chronicle.details.stealthSourceCreditLoss.split(
              "{amount}",
            )[0]! + "{amount} ",
            {
              source: cards[1187]!.title,
              target: cards[target]!.title,
              amount,
              remaining: 0,
            },
          ),
        );
      }
      for (const text of [
        total,
        loss,
        "Kamikaze",
        ...[655, 223, 247].map((id) => cards[id]!.title),
      ])
        expect(visible).toContain(text);
    }
  },
);
