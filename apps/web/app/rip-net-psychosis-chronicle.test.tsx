import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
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
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "renders real program payment and both end-turn results in %s",
  (locale, messages) => {
    const f = netPsychosisFixture();
    const afterCorp = f.sources.reduce(playNetPsychosis, f.state);
    const runner = finishQuotaTurn(afterCorp, "corp");
    const choice = (a: ReturnType<typeof getLegalActions>[number]) =>
      a.payload?.runnerAbility === "remove_runner_run_quota" &&
      a.source === f.targets[0];
    expect(runner.runnerRunQuota?.markers).toBe(2);
    const picked = apply(runner, "runner", choice);
    expect(picked.runner.clicks).toBe(runner.runner.clicks - 1);
    expect(picked.runner.heap).toContain(f.targets[0]);
    expect(picked.runner.rig.programs).not.toContain(f.targets[0]);
    expect(picked.runner.rig.programs).toContain(f.targets[1]);
    expect(picked.runnerRunQuota?.markers).toBe(1);
    const hurt = apply(picked, "runner", (a) => a.type === "end_turn");
    expect(hurt.runner.grip).toHaveLength(picked.runner.grip.length - 1);
    const sufficient = structuredClone(picked);
    // Synthetic variant of the end-turn fixture: one prior run attempt is forced.
    sufficient.runnerTurnFlags!.runAttemptsThisTurn = 1;
    const spared = apply(sufficient, "runner", (a) => a.type === "end_turn");
    expect(spared.runner.grip).toHaveLength(sufficient.runner.grip.length);
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const quotaText = createTranslator({
      locale,
      messages,
      namespace: "Board.resources",
    });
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
      const labels = f.targets.map((id) => {
        const option = actions.find(
          (o) =>
            o.payload?.runnerAbility === "remove_runner_run_quota" &&
            o.source === id,
        )!;
        const label = localizedActionButtonLabel(option, locale, cards);
        expect(label).toContain(cards[259]!.title);
        return label;
      });
      expect(new Set(labels).size).toBe(labels.length);
    }
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(runner, side);
      const html = (children: ReactNode) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            {children}
          </IntlProvider>,
        );
      const status =
        side === "runner"
          ? view.own.runnerRunQuota
          : view.opponent.runnerRunQuota;
      expect(status).toMatchObject({ runsThisTurn: 0, markers: 2 });
      const badgeHtml = html(<RunnerRunQuotaBadge status={status} />);
      expect(markupAttributes(badgeHtml, "span", "aria-label")).toContain(
        quotaText("runnerRunQuota", { runs: 0, markers: 2 }),
      );
      for (const [result, stage] of [
        [hurt, "damage"],
        [spared, "met"],
      ] as const) {
        const events = getPlayerView(result, side).publicEvents.filter(
          (e) => typeof e.publicPayload.runnerRunQuotaStage === "string",
        );
        const removed = events.find(
          (e) => e.publicPayload.runnerRunQuotaStage === "removed",
        )?.publicPayload;
        const ended = events.find(
          (e) => e.publicPayload.runnerRunQuotaStage === stage,
        )?.publicPayload;
        expect(removed).toMatchObject({
          runnerRunQuotaSourceDefinitionId: netPsychosis,
          runnerRunQuotaProgramDefinitionId: 259,
          runnerRunQuotaMarkers: 1,
        });
        expect(ended).toMatchObject({
          runnerRunQuotaSourceDefinitionId: netPsychosis,
          runnerRunQuotaMarkers: 1,
          runnerRunQuotaRuns: stage === "damage" ? 0 : 1,
          runnerRunQuotaDamage: stage === "damage" ? 1 : 0,
        });
        const chronicleMarkup = html(
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />,
        );
        const chronicle = accessibleCreditText(chronicleMarkup);
        const source = cards[netPsychosis]!.title;
        expect(chronicle).toContain(
          t("runnerRunQuotaGranted", { source, markers: 2, runs: 2 }).replace(
            /\.$/u,
            "",
          ),
        );
        expect(chronicle).toContain(
          t("runnerRunQuotaRemoved", {
            source,
            target: cards[259]!.title,
            markers: 1,
          }).replace(/\.$/u, ""),
        );
        expect(chronicle).toContain(
          (stage === "damage"
            ? t("runnerRunQuotaDamage", {
                source,
                runs: 0,
                markers: 1,
                damage: 1,
              })
            : t("runnerRunQuotaMet", { source, runs: 1, markers: 1 })
          ).replace(/\.$/u, ""),
        );
        expect(chronicleMarkup).not.toContain(f.state.runner.grip[0]);
      }
    }
  },
);
