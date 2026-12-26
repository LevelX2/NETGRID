import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import type { PublicCreditGainWindow, PublicGameEvent } from "@netgrid/shared";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { formatChronicleEvent } from "./event";
import type { ChronicleTranslate } from "./types";

const catalogs = { de, en, fr };
const cards = {
  1233: { title: "Anika Pell" },
  690: { title: "Security Pays" },
  541: { title: "Investment Firm" },
};

describe.each(["de", "en", "fr"] as const)(
  "separate gain sources (%s, controlled receipts)",
  (locale) => {
    const messages = catalogs[locale];
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const { server, card } = messages.Chronicle;
    for (const viewer of ["corp", "runner"] as const) {
      it(
        "rejects a missing title for a disclosed source or target for " +
          viewer,
        () => {
          const opened = {
            choiceId: "gain",
            requestedCredits: 2,
            sourceDefinitionId: 690,
            serverId: "hq" as const,
          };
          const event: PublicGameEvent = {
            type: "play_operation",
            eventId: 4,
            stateVersionBefore: 2,
            stateVersionAfter: 3,
            publicPayload: { actor: "corp", creditGainReplacement: { opened } },
          };
          const withoutSource = { 541: cards[541] };
          expect(() =>
            formatChronicleEvent(event, viewer, {
              translate,
              cardPresentationsById: withoutSource,
            }),
          ).toThrow("chronicle_credit_gain_source_unbound");
          const resolved = {
            ...opened,
            poolCredits: 1,
            redirectedCredits: 1,
            interceptedCredits: 0,
            hostedCredits: 2,
            targetDefinitionId: 541,
            targetCardInstanceId: "installed-position-v2:1",
          };
          const result: PublicGameEvent = {
            ...event,
            type: "resolve_choice",
            publicPayload: {
              actor: "corp",
              creditGainReplacement: { resolved },
            },
          };
          expect(() =>
            formatChronicleEvent(result, viewer, {
              translate,
              cardPresentationsById: withoutSource,
            }),
          ).toThrow("chronicle_credit_gain_source_unbound");
          expect(() =>
            formatChronicleEvent(result, viewer, {
              translate,
              cardPresentationsById: { 690: cards[690] },
            }),
          ).toThrow("chronicle_credit_gain_target_unbound");
        },
      );
      it.each([
        [false, 1233],
        [true, 690],
        [true, 1233],
      ] as const)(
        "keeps the first payout separate for " +
          viewer +
          " when its source is public: %s",
        (known, eventCard) => {
          const first: PublicCreditGainWindow = {
            choiceId: "first",
            requestedCredits: 2,
            ...(known ? { sourceDefinitionId: 690, serverLabel: "R&D" } : {}),
          };
          const event: PublicGameEvent = {
            eventId: 11,
            stateVersionBefore: 9,
            stateVersionAfter: 10,
            type: "resolve_choice",
            publicPayload: {
              actor: "corp",
              cardDefinitionId: eventCard,
              creditGainReplacement: {
                resolved: {
                  ...first,
                  poolCredits: 1,
                  redirectedCredits: 1,
                  hostedCredits: 2,
                  interceptedCredits: 0,
                  targetDefinitionId: 541,
                  targetCardInstanceId: "installed-position-v2:1",
                },
                opened: {
                  choiceId: "second",
                  requestedCredits: 3,
                  sourceDefinitionId: 1233,
                  serverLabel: "HQ",
                },
              },
            },
          };
          const item = formatChronicleEvent(event, viewer, {
            translate,
            cardPresentationsById: cards,
            cardText: "Printed rules",
            cardDetailLines: ["Printed details"],
          });
          expect(item.cardText).toBe(
            eventCard === 690 ? "Printed rules" : undefined,
          );
          expect(item.cardDetailLines).toEqual(
            eventCard === 690 ? ["Printed details"] : [],
          );
          expect(item.title).toContain("Investment Firm");
          expect(item.title.split("Anika Pell")).toHaveLength(2);
          expect(item.title.split(server.hq)).toHaveLength(2);
          expect(item.title.indexOf("Investment Firm")).toBeLessThan(
            item.title.indexOf("Anika Pell"),
          );
          expect(item.title).not.toContain(card.unknown);
          expect(item.cardDefinitionId).toBe(known ? 690 : undefined);
          if (known) {
            expect(item.title).toContain("Security Pays · " + server.rd);
            expect(item.cardTitle).toBe("Security Pays");
          } else {
            expect(item.title).not.toContain("Security Pays");
            expect(item.cardTitle).toBeUndefined();
          }
        },
      );
      it(
        "identifies the Corp even for a gain initiated by the Runner for " +
          viewer,
        () => {
          const item = formatChronicleEvent(
            {
              type: "continue_run",
              eventId: 4,
              stateVersionBefore: 2,
              stateVersionAfter: 3,
              publicPayload: {
                actor: "runner",
                creditGainReplacement: {
                  opened: { choiceId: "gain", requestedCredits: 2 },
                },
              },
            },
            viewer,
            {
              translate,
              cardPresentationsById: cards,
              turnSide: "runner",
              omitTurnActorPrefix: true,
            },
          );
          expect(item.title).toContain(messages.Chronicle.side.corp);
          expect(item.title).not.toContain(card.unknown);
        },
      );
    }
  },
);
