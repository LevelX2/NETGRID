import type { PublicGameEvent, Side } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { chronicleEventDetail } from "./model/event-detail";
import { chronicleFaceupCorpHqDiscards } from "./model/faceup-corp-hq-discards";

const messages = { de, en, fr };
const catalog = {
  101: { title: "Measurement source" },
  102: { title: "Discount source" },
  103: { title: "Measured ice" },
};

function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

// Synthetic composition fixture (not a native replay).
function event(payload: PublicGameEvent["publicPayload"]): PublicGameEvent {
  return {
    eventId: 1,
    type: "jack_out",
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      actor: "runner",
      actionType: "jack_out",
      serverId: "hq",
      jackOutBeforeAccess: true,
      ...payload,
    },
  };
}

function context(locale: keyof typeof messages) {
  return {
    cardPresentationsById: catalog,
    translate: createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate,
  };
}

const additions: PublicGameEvent["publicPayload"] = {
  iceMeasurementChanges: [
    {
      status: "run_ended",
      sourceCardInstanceId: "measurement-source",
      sourceDefinitionId: 101,
      targetDefinitionId: 103,
      serverId: "hq",
      iceIndex: 0,
      amount: -2,
    },
  ],
  nextApproachRezDiscountChanges: [
    {
      status: "run_ended",
      sourceDefinitionId: 102,
      targetDefinitionId: 103,
      serverId: "hq",
      iceIndex: 0,
      amount: 3,
    },
  ],
};

describe.each(Object.keys(messages) as (keyof typeof messages)[])(
  "chronicle detail composition in %s",
  (locale) => {
    it.each<Side>(["corp", "runner"])(
      "keeps the run outcome, measurement and discount in public order for %s",
      (side) => {
        const presentation = context(locale);
        const base = formatChronicleEvent(event({}), side, presentation);
        const combined = freeze(event(structuredClone(additions)));
        const item = formatChronicleEvent(combined, side, presentation);

        expect(item.title).toContain(base.title.replace(/\.$/u, ""));
        expect(item.title.indexOf("Measurement source")).toBeGreaterThan(
          item.title.indexOf(base.title.replace(/\.$/u, "")),
        );
        expect(item.title.indexOf("Discount source")).toBeGreaterThan(
          item.title.indexOf("Measurement source"),
        );
        expect(item.title.match(/Measurement source/g)).toHaveLength(1);
        expect(item.title.match(/Discount source/g)).toHaveLength(1);
        expect(item).toMatchObject({ category: "run", visibility: "public" });
        expect(item.groupLabel).toBe(base.groupLabel);
        // Recursive freeze detects attempted input mutation without comparing incidental fields.
      },
    );

    it("renders an addition when no specialized base description applies", () => {
      const presentation = context(locale);
      const input = freeze({
        ...event(structuredClone(additions)),
        type: "trigger_ability",
        publicPayload: {
          actionType: "trigger_ability",
          ...structuredClone(additions),
        },
      });
      const faceupHqDiscards = chronicleFaceupCorpHqDiscards(
        input.publicPayload,
        presentation,
      );
      const detail = chronicleEventDetail(
        input,
        "runner",
        presentation,
        "Runner",
        "HQ",
        faceupHqDiscards,
      );
      const title = detail?.title;
      if (title === undefined) throw Error("Missing composed title");
      expect(title).toContain("Measurement source");
      expect(title).not.toContain("undefined");
      expect(title.indexOf("Discount source")).toBeGreaterThan(
        title.indexOf("Measurement source"),
      );
      expect(title).toContain("Discount source");
    });

    it("keeps a completed maintenance outcome as the complete base", () => {
      const presentation = context(locale);
      const input = freeze(
        event({
          maintenanceCompletionChanges: [
            { status: "draw_declined", sourceDefinitionId: 101 },
          ],
        }),
      );
      const faceupHqDiscards = chronicleFaceupCorpHqDiscards(
        input.publicPayload,
        presentation,
      );
      const detail = chronicleEventDetail(
        input,
        "corp",
        presentation,
        "Corp",
        "HQ",
        faceupHqDiscards,
      );
      expect(detail?.title).toContain(
        presentation.translate("details.completion_draw_declined", {
          source: "Measurement source",
          target: presentation.translate("card.unknown"),
        }),
      );
      expect(detail).toMatchObject({ category: "card", visibility: "public" });
    });

    it("rejects an unbound addition instead of hiding it behind a valid base", () => {
      const input = freeze(
        event({
          nextApproachRezDiscountChanges: [
            {
              status: "consumed",
              sourceDefinitionId: 102,
              targetDefinitionId: 103,
              serverId: "hq",
              iceIndex: 0,
              amount: 3,
            },
          ],
        }),
      );
      expect(() =>
        formatChronicleEvent(input, "runner", context(locale)),
      ).toThrow("next_approach_rez_chronicle_applied_missing");
    });
  },
);
