import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { normalMaintenanceRewardFixture } from "../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import {
  apply,
  applyChoice,
  putCorpIceOnServer,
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
  "presents the wear result and immediate bonus run in %s to both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const context = {
      translate,
      cardPresentationsById: {
        694: { title: "Back Online / Wieder am Netz" },
        1257: { title: "Third-Party Maintenance / Fremdwartung" },
        461: { title: "Hunter" },
      },
    };
    const f = normalMaintenanceRewardFixture(2, false, false, 1);
    const ice = putCorpIceOnServer(f.state, "hq", 461);
    f.state.cardInstances[ice]!.rezzed = true;
    f.state.cardInstances[ice]!.faceup = true;
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    const choice = getPlayerView(state, "runner").pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale)).toBe(
      actionPresentationText(locale, "choicePromptNormalMaintenanceIceWear"),
    );
    expect(
      choiceOptionPresentationLabel(choice, choice.options.at(-1)!, locale),
    ).toBe(actionPresentationText(locale, "choiceDecline"));
    state = applyChoice(state, "runner", ice);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      const title = formatChronicleEvent(event, side, context).title;
      expect(title).toContain(
        translate("details.normalMaintenanceWearPaid", {
          source: "Third-Party Maintenance / Fremdwartung",
          target: "Hunter",
        }),
      );
      expect(title).toContain(
        translate("details.normalMaintenanceRunOffered", {
          source: "Back Online / Wieder am Netz",
        }),
      );
    }
  },
);
