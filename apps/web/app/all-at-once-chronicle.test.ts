import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  activateAllAtOnce,
  addAllAtOnceGripCard,
  advanceAllAtOnceRun,
  allAtOnceFixture,
  jackOutAllAtOnceRun,
} from "../../../packages/engine/src/test-fixtures/all-at-once-fixture";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const cards = listPublicCardViews();

describe.each(["de", "en", "fr"] as const)(
  "Panorama 2.0 chronicle: %s",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title:
            locale === "de"
              ? (card.localizations?.de?.title ?? card.title)
              : card.title,
        },
      ]),
    );
    const context = { translate, cardPresentationsById: presentations };

    it.each(["runner", "corp"] as const)(
      "distinguishes pending bank payment from the paid run for %s",
      (side) => {
        const f = allAtOnceFixture();
        const bank = addAllAtOnceGripCard(f.state, 210, "bank");
        f.state = apply(
          f.state,
          "runner",
          (a) => a.type === "install_card" && a.source === bank,
        );
        addRezzedCorpRootForTest(f.state, 544, "r1", "run_tax");
        f.state.runner.credits = 0;
        let state = activateAllAtOnce(f.state);
        expect(state.run).toBeUndefined();
        expect(state.runner.credits).toBe(0);
        const values = {
          subject: translate(side === "runner" ? "actor.you" : "actor.runner"),
          source: presentations[701]!.title,
          server: locale === "fr" ? "QG" : "HQ",
        };
        const pending = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(pending, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        expect(formatChronicleEvent(pending, side, context).title).toBe(
          translate("details.overloadedRunPaymentPending", values),
        );
        state = apply(
          state,
          "runner",
          (a) => a.source === bank && a.costs.every((c) => !c.credits),
        );
        expect(state.runner.heap).toContain(bank);
        expect(state.runner.credits).toBe(2); // Swiss Bank Account's free trash payout.
        state = activateAllAtOnce(state);
        expect(state.runner.credits).toBe(1); // Newsgroup Taunting's run-start tax.
        const started = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(started, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        expect(formatChronicleEvent(started, side, context).title).toBe(
          translate("details.prepaidRunStarted", values) + " " +
            translate("event.runStartTax", {
              sources: presentations[544]!.title,
              payment: translate("event.breakerPaymentPoolOnly", { amount: 1 }),
            }),
        );
        expect(state.run?.accessCount).toBe(3);
      },
    );

    it.each(["runner", "corp"] as const)(
      "names overload, target, actual accesses and maintenance for %s",
      (side) => {
        const f = allAtOnceFixture();
        let state = advanceAllAtOnceRun(activateAllAtOnce(f.state));
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => e.stateVersionAfter > f.state.stateVersion,
        );
        const activation = events.find(
          (e) => e.type === "activated_card_ability",
        )!;
        expect(withChroniclePresentationForTest(activation, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const item = formatChronicleEvent(activation, side, context);
        const effects = withChroniclePresentationForTest(activation, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
        const text = JSON.stringify([item, ...effects]);
        expect(text).toContain(presentations[701]!.title);
        expect(text).toContain(locale === "fr" ? "QG" : "HQ");
        expect(item.title).toBe(
          translate("details.overloadedRunStarted", {
            subject: translate(
              side === "runner" ? "actor.you" : "actor.runner",
            ),
            source: presentations[701]!.title,
            server: locale === "fr" ? "QG" : "HQ",
          }),
        );
        expect(item.description).toContain(
          translate("details.storedAccessCount", { amount: 3 }),
        );
        expect(
          events.some(
            (e) =>
              e.publicPayload.effectiveAccessCount === 3 ||
              e.publicPayload.accessCount === 3,
          ),
        ).toBe(true);
        for (const id of [...state.corp.hq, ...state.corp.rd])
          expect(text).not.toContain(id);

        const repairFixture = allAtOnceFixture();
        const ice = addRezzedCorpIceForTest(
          repairFixture.state,
          465,
          "hq",
          "exit_window",
        );
        repairFixture.state.cardInstances[ice]!.rezzed = false;
        repairFixture.state.cardInstances[ice]!.faceup = false;
        state = jackOutAllAtOnceRun(activateAllAtOnce(repairFixture.state));
        state = apply(
          state,
          "runner",
          (a) => a.type === "repair_card" && a.source === repairFixture.source,
        );
        const repaired = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(repaired, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        expect(formatChronicleEvent(repaired, side, context).title).toBe(
          translate("event.cardMaintained", {
            subject: translate(
              side === "runner" ? "actor.you" : "actor.runner",
            ),
            card: presentations[701]!.title,
          }) + " " + translate("event.maintenancePaymentPool", { amount: 2 }),
        );
      },
    );
  },
);
