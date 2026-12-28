import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  untilItSmokesFixture,
  playUntilItSmokes,
  resolveSmokeExposure,
  advanceSmokeRunToAccess,
} from "../../../packages/engine/src/test-fixtures/until-it-smokes-fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const cards = listPublicCardViews();

describe.each(["de", "en", "fr"] as const)(
  "Until It Smokes native chronicle in %s",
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

    it.each([true, false])(
      "shows the choice and actual overload/access result (%s) in both views",
      (use) => {
        const f = untilItSmokesFixture();
        const started = playUntilItSmokes(f.state);
        const resolved = resolveSmokeExposure(started, use);
        expect(Boolean(resolved.cardInstances[f.lamps[0]!]!.maintenance)).toBe(
          use,
        );
        expect(resolved.runner.credits).toBe(
          started.runner.credits - (use ? 1 : 0),
        );
        const state = advanceSmokeRunToAccess(resolved);
        expect(state.run?.successful).toBe(true);
        expect(state.run?.accessCount).toBe(use ? 3 : 1);
        expect(
          state.run?.breach?.queue.filter((row) => row.zone === "hq"),
        ).toHaveLength(use ? 3 : 1);
        for (const side of ["runner", "corp"] as const) {
          const events = getPlayerView(state, side).publicEvents.filter(
            (e) => e.eventId > f.state.eventLog.at(-1)!.eventId,
          );
          const played = events.find((e) => e.type === "play_event")!;
          const chosen = events.find(
            (e) => typeof e.publicPayload.runStartExposePaid === "boolean",
          )!;
          const access = events.find(
            (e) =>
              typeof e.publicPayload.conditionalAccessBonusApplied ===
              "boolean",
          )!;
          for (const event of [played, chosen, access])
            expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          const playedItem = formatChronicleEvent(played, side, context);
          expect(playedItem.title).toContain(presentations[692]!.title);
          expect(playedItem.title).toContain(
            translate("details.runStartExposeOffered", {
              source: presentations[679]!.title,
              server: locale === "fr" ? "QG" : "HQ",
              count: 1,
              amount: 1,
            }),
          );
          const choiceItem = formatChronicleEvent(chosen, side, context);
          expect(choiceItem.title).toContain(presentations[679]!.title);
          if (use) {
            expect(choiceItem.title).toContain(
              translate("details.runStartExposePaid", {
                source: presentations[679]!.title,
                amount: 1,
              }),
            );
            expect(choiceItem.title).toContain(presentations[465]!.title);
          } else {
            expect(choiceItem.title).toContain(
              translate("details.runStartExposeDeclined", {
                subject: translate(
                  side === "runner" ? "actor.you" : "actor.runner",
                ),
                source: presentations[679]!.title,
                server: locale === "fr" ? "QG" : "HQ",
              }),
            );
          }
          expect(access.publicPayload).toMatchObject({
            sourceDefinitionId: 692,
            conditionalAccessBonusApplied: use,
            additionalAccessCount: use ? 2 : 0,
          });
          const accessItem = formatChronicleEvent(access, side, context);
          expect(accessItem.title).toContain(
            translate(
              use
                ? "details.conditionalAccessAdded"
                : "details.conditionalAccessNotAdded",
              {
                subject: translate(
                  side === "runner" ? "actor.you" : "actor.runner",
                ),
                source: presentations[692]!.title,
                server: locale === "fr" ? "QG" : "HQ",
                amount: use ? 2 : 0,
              },
            ),
          );
          const publicText = JSON.stringify([
            playedItem,
            choiceItem,
            accessItem,
          ]);
          for (const id of [...state.corp.hq, ...state.corp.rd])
            expect(publicText).not.toContain(id);
        }
      },
    );
  },
);
