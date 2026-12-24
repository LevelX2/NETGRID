import { accessibleCreditText } from "../../test-utils/markup";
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
      const [target, other] = f.installed.map((c) => c.instanceId);
      before.cardInstances[target!]!.counters = { rip: 1 };
      before.cardInstances[other!]!.counters = { rip: 1 };
      const offers = getLegalActions(before, "runner").filter(
        (a) => a.source === f.source && a.type === "play_event",
      );
      const runnerView = getPlayerView(before, "runner");
      const targetLabels = offers.map(
        (a) => actionTargetDetail(runnerView, a, presentations, locale, "")!,
      );
      expect(targetLabels).toHaveLength(2);
      expect(new Set(targetLabels).size).toBe(2);
      expect(offers.map((a) => a.payload?.targetCardId).sort()).toEqual(
        [target, other].sort(),
      );
      expect(
        offers.every(
          (a) => a.payload?.targetCardId === a.payload?.secondTargetCardId,
        ),
      ).toBe(true);
      for (const l of targetLabels) {
        expect(l).toContain(program);
        expect(l).not.toContain("→");
      }
      const choice = offers.find((a) => a.payload?.targetCardId === target)!;
      const after = apply(
        before,
        "runner",
        (a) => a.actionId === choice.actionId,
      );
      expect(after.runner.rig.programs).toContain(target);
      expect(after.runner.rig.programs).toContain(other);
      expect(after.cardInstances[target!]!.counters?.rip ?? 0).toBe(0);
      expect(after.cardInstances[other!]!.counters?.rip).toBe(1);
      expect(after.runner.grip).toContain(f.second);
      expect(after.runner.credits).toBe(0);
      expect(after.runner.tags - before.runner.tags).toBe(avoidance ? 0 : 1);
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
        const visible = accessibleCreditText(html);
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
