import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { choiceOptionPresentationForEngineKey } from "@netgrid/shared";
import { normalMaintenanceRewardFixture } from "../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "presents native maintenance, both copy decisions and effects in %s to both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const context = { translate, cardPresentationsById: titles };
    const f = normalMaintenanceRewardFixture();
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    const choice = getPlayerView(state, "runner").pendingChoice!;
    for (const shown of [
      choice,
      {
        ...choice,
        choiceId: 1,
        options: choice.options.map((o, index) => ({
          ...o,
          id: index + 1,
          presentation: choiceOptionPresentationForEngineKey(o.id)!,
        })),
      },
    ]) {
      expect(choicePromptPresentationLabel(shown, locale)).toBe(
        actionPresentationText(locale, "choicePromptNormalMaintenanceDraw", {
          amount: 2,
        }),
      );
      expect(
        choiceOptionPresentationLabel(shown, shown.options[0]!, locale),
      ).toBe(
        actionPresentationText(locale, "choiceNormalMaintenanceDraw", {
          amount: 2,
        }),
      );
      expect(
        choiceOptionPresentationLabel(shown, shown.options[1]!, locale),
      ).toBe(actionPresentationText(locale, "choiceNormalMaintenanceDecline"));
    }
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      expect(formatChronicleEvent(event, side, context).title).toBe(
        translate("details.normalMaintenanceDraw_opened", {
          source: titles[694]!.title,
          target: titles[689]!.title,
          amount: 2,
        }),
      );
    }
    state = applyChoice(state, "runner", "draw");
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      const title = formatChronicleEvent(event, side, context).title;
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      expect(title).toContain(
        translate("details.normalMaintenanceDraw_completed", {
          source: titles[694]!.title,
          target: titles[689]!.title,
          amount: 2,
        }),
      );
      expect(title).toContain(
        translate("details.normalMaintenanceDraw_opened", {
          source: titles[694]!.title,
          target: titles[689]!.title,
          amount: 2,
        }),
      );
    }
    state = applyChoice(state, "runner", "decline");
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      expect(formatChronicleEvent(event, side, context).title).toBe(
        translate("details.normalMaintenanceDraw_declined", {
          source: titles[694]!.title,
          target: titles[689]!.title,
          amount: 0,
        }),
      );
    }

    for (const disposition of ["trash", "top"] as const) {
      const taxed = normalMaintenanceRewardFixture(1, false, true);
      const city = putCorpRootInRemote(taxed.state, 525);
      taxed.state.corp.credits = 20;
      taxed.state.cardInstances[city]!.faceup = disposition === "trash";
      taxed.state.cardInstances[city]!.rezzed = disposition === "trash";
      let interrupted = apply(
        taxed.state,
        "runner",
        (a) => a.type === "repair_card" && a.source === taxed.targets[0],
      );
      interrupted = applyChoice(interrupted, "runner", "draw");
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(interrupted, side).publicEvents.at(-1)!;
        expect(formatChronicleEvent(event, side, context).title).toBe(
          translate("details.normalMaintenanceDraw_pending", {
            source: titles[694]!.title,
            target: titles[689]!.title,
            amount: disposition === "trash" ? 1 : 0,
          }),
        );
      }
      if (disposition === "top") {
        interrupted = applyChoice(interrupted, "corp", `rez_${city}`);
        for (const side of ["runner", "corp"] as const) {
          const event = getPlayerView(interrupted, side).publicEvents.at(-1)!;
          const title = formatChronicleEvent(event, side, context).title;
          expect(title).toContain(titles[525]!.title);
          expect(title).toContain(
            translate("details.rezPaid", {
              amount: event.publicPayload.rezCostPaid as number,
            }),
          );
        }
      }
      for (let tax = 0; tax < 3; tax++) {
        interrupted = applyChoice(
          interrupted,
          "runner",
          tax === 1 ? "take_tag" : "pay_credit",
        );
        for (const side of ["runner", "corp"] as const) {
          const event = getPlayerView(interrupted, side).publicEvents.at(-1)!;
          const title = formatChronicleEvent(event, side, context).title;
          const childEvent = {
            ...event,
            publicPayload: Object.fromEntries(
              Object.entries(event.publicPayload).filter(
                ([key]) => !key.startsWith("normalMaintenance"),
              ),
            ),
          };
          expect(title).toContain(
            formatChronicleEvent(childEvent, side, context).title,
          );
          expect(title).toContain(
            translate("details.normalMaintenanceDraw_pending", {
              source: titles[694]!.title,
              target: titles[689]!.title,
              amount: Math.min(tax + 2, 3),
            }),
          );
          if (tax === 2)
            expect(title).toContain(
              translate("details.drawReplacementChoiceOpened", {
                source: titles[369]!.title,
              }),
            );
        }
      }
      interrupted = applyChoice(
        interrupted,
        "runner",
        interrupted.pendingChoice!.options.find((o) =>
          o.id.startsWith(`${disposition}_`),
        )!.id,
      );
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(interrupted, side).publicEvents.at(-1)!;
        const title = formatChronicleEvent(event, side, context).title;
        expect(title).toContain(
          translate(
            disposition === "trash"
              ? "details.drawReplacementTrashed"
              : "details.drawReplacementReturned",
            { source: titles[369]!.title },
          ),
        );
        expect(title).toContain(
          translate("details.normalMaintenanceDraw_completed", {
            source: titles[694]!.title,
            target: titles[689]!.title,
            amount: 3,
          }),
        );
      }
    }
  },
);
