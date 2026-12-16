import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  ninjaId,
  registrationFixture,
} from "../../../../tests/cards/electronic-registration/fixture";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { actionTargetDetail } from "../../app/action-board/targets";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders same-program reinstall, menu positions and actual tag result in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
      onError: (e) => {
        throw e;
      },
    });
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = presentations[1201]!.title;
    const program = presentations[ninjaId]!.title;
    for (const avoidance of [false, true]) {
      const f = registrationFixture({
        avoidance,
        hardware: true,
        programs: [ninjaId, ninjaId],
        seed: `registration-web-${locale}-${avoidance}`,
      });
      const before = f.before;
      before.runner.credits = 0;
      const offers = getLegalActions(before, "runner").filter(
        (a) => a.source === f.source && a.type === "play_event",
      );
      const runnerView = getPlayerView(before, "runner");
      const targetLabels = offers.map(
        (a) => actionTargetDetail(runnerView, a, presentations, locale, "")!,
      );
      expect(targetLabels).toHaveLength(2);
      expect(new Set(targetLabels).size).toBe(2);
      for (const l of targetLabels) {
        expect(l).toMatch(/· [0-9]+$/);
        expect(l).toContain(program);
        expect(l).not.toContain("→");
      }
      const after = apply(
        before,
        "runner",
        (a) => a.actionId === offers[0]!.actionId,
      );
      const digest = hashState(after);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(after, side).publicEvents.slice(-1);
        expect(events[0]!.publicPayload).toMatchObject({
          programSwapSameProgram: true,
          programSwapInstallCredits: 0,
          tagsAdded: avoidance ? 0 : 1,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={events}
              side={side}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const visible = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        expect(visible).toContain(
          t("programReinstallCompleted", { source, program, cost: 0 }),
        );
        expect(visible).toContain(
          t(
            avoidance
              ? "programReinstallTagPrevented"
              : "programReinstallTagApplied",
            { tags: 1 },
          ),
        );
        expect(html).not.toContain(f.second);
        expect(html).not.toContain("UNKNOWN_FUNCTION");
      }
      expect(hashState(after)).toBe(digest);
    }
  },
);
