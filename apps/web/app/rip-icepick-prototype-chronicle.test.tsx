import { spacedMarkupText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  icepick,
  icepickEncounter,
  icepickInstallFixture,
} from "../../../tests/cards/icepick-prototype/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows the install credit and real return-to-hand consequence in %s",
  (locale, messages) => {
    const { encounter, breaker } = icepickEncounter();
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const action = buildMatchPlayerOffer(
      getPlayerView(encounter, "runner"),
    ).legalActions.find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === breaker &&
        a.payload?.subroutineIndex === 1,
    )!;
    expect(action.payload?.breakerReturnsToGripOnBreak).toBe(true);
    expect(action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(1);
    const label = localizedActionButtonLabel(action, locale, cards);
    expect(label).toMatch(/return|zurück|reprendre/i);
    const broken = apply(
      encounter,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === breaker &&
        a.payload?.subroutineIndex === 1,
    );
    expect(broken.runner.credits).toBe(encounter.runner.credits - 1);
    expect(broken.run?.brokenSubroutineIndexes).toContain(1);
    expect(broken.runner.grip).toContain(breaker);
    expect(broken.runner.rig.programs).not.toContain(breaker);
    expect(broken.runner.heap).not.toContain(breaker);
    const {
      state: beforeInstall,
      source,
      next: installed,
    } = icepickInstallFixture();
    expect(installed.runner.credits).toBe(beforeInstall.runner.credits + 1);
    expect(installed.runner.rig.programs).toContain(source);
    expect(installed.runner.grip).not.toContain(source);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(broken, side).publicEvents.slice(-1);
      expect(events[0]?.publicPayload).toMatchObject({
        breakerReturnedToGrip: true,
        breakerDefinitionId: icepick,
      });
      expect(
        getPlayerView(installed, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          sourceDefinitionId: icepick,
          kind: "gain_credits",
          side: "runner",
          amount: 1,
        }),
      );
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
        const plain = spacedMarkupText(html);
        expect(plain).toContain(
          t("details.breakerReturnedToGrip", { source: cards[icepick]!.title }),
        );
        expect(plain).not.toContain(
          t("details.sourceTrashed", { source: cards[icepick]!.title }),
        );
      }
    }
  },
);
