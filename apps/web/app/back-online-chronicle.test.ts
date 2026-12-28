import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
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
    const other = putCorpIceOnServer(f.state, "rd", 663);
    f.state.cardInstances[other]!.rezzed = true;
    f.state.cardInstances[other]!.faceup = true;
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
      choiceOptionPresentationLabel(choice, choice.options.find(option => option.id === "decline")!, locale),
    ).toBe(actionPresentationText(locale, "choiceDecline"));
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.wear[0]);
    expect(state.pendingChoice?.options.map(option => option.id).sort()).toEqual([ice, other, "decline"].sort());
    state = applyChoice(state, "runner", ice);
    expect(state.cardInstances[ice]!.counters?.strain).toBe(2);
    expect(state.cardInstances[other]!.counters?.strain ?? 0).toBe(0);
    expect(state.runner.heap).toContain(f.wear[0]);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runnerTurnFlags?.bonusRunPending).toBe(true);
    expect(state.runnerTurnFlags?.maintenanceBonusRunSource).toBe(694);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        normalMaintenanceWearSourceDefinitionId: 1257,
        normalMaintenanceWearTargetDefinitionId: 461,
        normalMaintenanceWearAccepted: true,
        normalMaintenanceRunSourceDefinitionId: 694,
      });
      expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const title = formatChronicleEvent(event, side, context).title;
      expect(title).toContain(
        translate("details.normalMaintenanceWearPaid", {
          source: "Third-Party Maintenance / Fremdwartung",
          target: "Hunter",
        }),
      );
      expect(title).toContain(
        translate("details.bonusRunOffered", {
          source: "Back Online / Wieder am Netz",
        }),
      );
    }
  },
);
