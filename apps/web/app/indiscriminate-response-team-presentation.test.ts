import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import type { PlayerView, PublicGameEvent } from "@netgrid/shared";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { choicePromptPresentationLabel } from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const source = "Indiscriminate Response Team";
const cards = { 23: { title: source, type: "asset" } };
// Synthetic, side-safe choice and receipts; no live play or hidden identities.
const choice: NonNullable<PlayerView["pendingChoice"]> = {
  choiceId: "classic_indiscriminate_response_team_73",
  source: "classic.indiscriminate_response_team:irt:1:73",
  sourceCardInstanceId: "irt",
  sourceCardDefinitionId: 23,
  side: "corp",
  prompt: "Untranslated engine prompt",
  presentationKey: "shuffle_grip",
  kind: "select_option",
  options: [
    { id: "decline", label: "Nicht nutzen", value: "decline" },
    {
      id: "shuffle_grip",
      label: "Runner-Hand mischen und nachziehen lassen",
      value: "shuffle_grip",
    },
  ],
  minSelections: 1,
  maxSelections: 1,
  stateVersion: 73,
  visibility: "hidden_info_barrier",
};

function outcome(payload: PublicGameEvent["publicPayload"]): PublicGameEvent {
  return {
    eventId: 75,
    type: "resolve_choice",
    stateVersionBefore: 73,
    stateVersionAfter: 74,
    publicPayload: {
      actor: "corp",
      actionType: "resolve_choice",
      choiceKind: "select_option",
      choiceVisibility: "hidden_info_barrier",
      hiddenZoneBarrier: true,
      redactedKind: "hidden_zone",
      sourceDefinitionId: 23,
      classicIndiscriminateResponseTeam: true,
      ...payload,
    },
  };
}

describe.each([
  [
    "de",
    "Rücksichtsloses Einsatzteam: Runner-Hand in den Stack mischen und neu ziehen lassen?",
  ],
  ["en", `${source}: Shuffle the Runner's grip into the stack and redraw?`],
  ["fr", `${testCardTitle(23, "fr")} : Mélanger la main du Runner dans la pile et repiocher ?`],
] as const)(
  "Indiscriminate Response Team presentation in %s",
  (locale, prompt) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const context = { translate, cardPresentationsById: cards };

    it("names the source of the optional grip shuffle", () => {
      expect(choicePromptPresentationLabel(choice, locale, cards)).toBe(prompt);
    });

    it("diagnoses a missing source instead of parsing the raw prompt or source", () => {
      const choiceWithoutSource = { ...choice };
      delete choiceWithoutSource.sourceCardDefinitionId;
      expect(
        choicePromptPresentationLabel(
          choiceWithoutSource,
          locale,
          cards,
        ),
      ).toBe("[missing choice source: shuffle_grip]");
    });

    it.each([
      [4, 4],
      [4, 2],
      [0, 0],
    ])(
      "retains the resolved effect with %s shuffled and %s drawn cards",
      (count, drawn) => {
        const event = outcome({
          runnerGripShuffledIntoStackCount: count,
          runnerCardsDrawnAfterGripShuffle: drawn,
        });
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        for (const side of ["corp", "runner"] as const) {
          const before = structuredClone(event);
          const item = formatChronicleEvent(event, side, context);
          expect(item.title).toContain(source);
          expect(item.title).toContain(translate("details.gripShuffled", {
            subject: translate(side === "corp" ? "actor.you" : "actor.corp"),
            source,
            count,
            drawn,
          }));
          expect(item).toMatchObject({
            visibility: "public",
            category: "card",
            cardDefinitionId: 23,
            cardTitle: source,
          });
          expect(item.title).not.toMatch(/unbekannt|unknown|inconnu/);
          expect(event).toEqual(before);
        }
      },
    );

    it("keeps an explicit decline visible without claiming a shuffle", () => {
      const event = outcome({ interventionDecision: "decline" });
      expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const item = formatChronicleEvent(event, "corp", context);
      expect(item.title).toBe(
        translate("details.gripShuffleDeclined", {
          subject: translate("actor.you"),
          source,
        }),
      );
      expect(item.visibility).toBe("public");
    });

    it("reports missing result quantities instead of inventing an outcome", () => {
      const event = outcome({ interventionDecision: "apply" });
      expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const item = formatChronicleEvent(event, "corp", context);
      expect(item.title).toBe(
        translate("details.gripShuffleResultMissing", {
          subject: translate("actor.you"),
          source,
        }),
      );
    });
  },
);
