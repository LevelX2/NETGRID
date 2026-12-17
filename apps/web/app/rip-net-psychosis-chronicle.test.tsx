import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  finishQuotaTurn,
  netPsychosis,
  netPsychosisFixture,
  playNetPsychosis,
} from "../../../tests/cards/net-psychosis/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { RunnerRunQuotaBadge } from "../features/game-board/RunnerRunQuotaBadge";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Netzpsychose: 0 Runs bei 2 Markern",
    "trasht",
    "Übrige Marker: 1",
    "1 unverhinderbaren Fleischschaden",
    "Kein Schaden",
    "Letzter Zug: 2 Runs",
  ],
  [
    "en",
    en,
    "Net-Psychosis: 0 runs for 2 counters",
    "spends an action to trash",
    "Counters remaining: 1",
    "1 unpreventable meat damage",
    "No damage",
    "Last turn: 2 runs",
  ],
  [
    "fr",
    fr,
    "Psychose réseau : 0 piratages pour 2 marqueurs",
    "dépense une action pour effacer",
    "Marqueurs restants : 1",
    "1 dégât physique imparable",
    "Aucun dégât",
    "Au tour précédent : 2 piratages",
  ],
] as const)(
  "renders real program payment and both end-turn results in %s",
  (locale, messages, badge, removed, remaining, damage, safe, granted) => {
    const f = netPsychosisFixture();
    const afterCorp = f.sources.reduce(playNetPsychosis, f.state);
    const runner = finishQuotaTurn(afterCorp, "corp");
    const choice = (a: ReturnType<typeof getLegalActions>[number]) =>
      a.payload?.runnerAbility === "remove_runner_run_quota" &&
      a.source === f.targets[0];
    const picked = apply(runner, "runner", choice);
    const hurt = finishQuotaTurn(picked, "runner");
    const sufficient = structuredClone(picked);
    sufficient.runnerTurnFlags!.runAttemptsThisTurn = 1;
    const spared = finishQuotaTurn(sufficient, "runner");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const runnerView = getPlayerView(runner, "runner");
    const numbered = buildMatchPlayerOffer(runnerView);
    for (const actions of [
      runnerView.legalActions,
      numbered.legalActions,
    ] as const) {
      const label = localizedActionButtonLabel(
        actions.find((o) => o.payload?.runnerRunQuotaProgramPosition === 1)!,
        locale,
        cards,
      );
      expect(label).toContain(`${cards[259]!.title} #1`);
    }
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(runner, side);
      const html = (children: ReactNode) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            {children}
          </IntlProvider>,
        ).replaceAll("&amp;", "&");
      expect(
        html(
          <RunnerRunQuotaBadge
            status={
              side === "runner"
                ? view.own.runnerRunQuota
                : view.opponent.runnerRunQuota
            }
          />,
        ),
      ).toContain(badge);
      for (const [result, end] of [
        [hurt, damage],
        [spared, safe],
      ] as const) {
        const chronicle = html(
          <ChroniclePanel
            events={getPlayerView(result, side).publicEvents.filter(
              (e) => typeof e.publicPayload.runnerRunQuotaStage === "string",
            )}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(chronicle).toContain(cards[netPsychosis]!.title);
        expect(chronicle).toContain(granted);
        expect(chronicle).toContain(removed);
        expect(chronicle).toContain(cards[259]!.title);
        expect(chronicle).toContain(remaining);
        expect(chronicle).toContain(end);
        expect(chronicle).not.toContain(f.state.runner.grip[0]);
      }
    }
  },
);
