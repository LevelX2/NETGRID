import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { prepareBootCampWreck } from "../../../../packages/engine/src/test-fixtures/boot-camp-priority-wreck-fixture";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  MECHANIC_SMOKE_GAMES,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const definitionId = 317;

function priorityWreckEvents(paid: number, corpCredits: number) {
  let state = toRunnerTurn(
    MECHANIC_SMOKE_GAMES.runAccess("priority-wreck-chronicle"),
  );
  state.runner.credits = 13;
  state.corp.credits = corpCredits;
  const cardId = moveRunnerCardToGrip(state, definitionId);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "play_event" && action.payload?.cardId === cardId,
  );
  const startId = state.eventLog.at(-1)!.eventId;
  const runnerBefore = state.runner.credits;
  const corpBefore = state.corp.credits;
  const runServer = state.run?.attackedServerId;
  state = applyChoice(state, "runner", `pay_${paid}`);
  const resultId = state.eventLog.at(-1)!.eventId;
  const { publicEvents } = getPlayerView(state, "corp");
  const start = publicEvents.find((event) => event.eventId === startId)!;
  const result = publicEvents.find((event) => event.eventId === resultId)!;
  result.publicPayload.aiReasonCode = "plan_first.engine_window";
  return { start, result, runnerPaid: runnerBefore - state.runner.credits, corpLost: corpBefore - state.corp.credits, runServer, finished: state.run === undefined };
}

function translator(locale: keyof typeof messages) {
  return createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
}

describe("Priority Wreck chronicle", () => {
  it.each([
    ["de", "9 Credits gezahlt. Die Korp verlor 9 Credits."],
    ["en", "paid 9 credits. The Corp lost 9 credits."],
    ["fr", "paiement de 9 crédits. La Corpo a perdu 9 crédits."],
  ] as const)(
    "shows the run start once and the public outcome in %s",
    (locale, amounts) => {
      const { start, result, runnerPaid, corpLost, runServer, finished } = priorityWreckEvents(9, 9);
      expect(runServer).toBe("hq");
      expect(runnerPaid).toBe(9);
      expect(corpLost).toBe(9);
      expect(finished).toBe(true);
      expect(result.publicPayload).toMatchObject({ runnerPaidAmount: 9, corpLostCredits: 9 });
      const translate = translator(locale);
      expect(start.publicPayload.resolvedEffects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: "start_run" }),
        ]),
      );
      expect(withChroniclePresentationForTest(start, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const startItem = formatChronicleEvent(start, "corp", { translate });
      expect(startItem.title).toContain("Priority Wreck");
      expect(startItem.title).toContain(locale === "fr" ? "QG" : "HQ");
      const runEffect = start.publicPayload.resolvedEffects!.find(e => e.kind === "start_run")!;
      expect(runEffect.serverId).toBe("hq");
      for (const effects of [withChroniclePresentationForTest(start, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate), withChroniclePresentationForTest(start, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, undefined)])
        expect(effects.some(item => item.id === `${start.eventId}:effect:${runEffect.effectId}`)).toBe(false);

      expect(withChroniclePresentationForTest(result, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const resultItem = formatChronicleEvent(result, "corp", {
        translate,
        runServerLabel: "HQ",
      });
      expect(resultItem).toMatchObject({
        category: "run",
        visibility: "public",
        cardDefinitionId: definitionId,
        cardTitle: "Priority Wreck",
        groupLabel: startItem.groupLabel,
      });
      expect(resultItem.title).toContain("Priority Wreck");
      expect(resultItem.title).toContain(amounts);
      const duplicateCreditOutcomeIds = new Set((result.publicPayload.resolvedEffects ?? []).filter(e => e.kind === "lose_credits" && e.side === "corp" && e.sourceDefinitionId === definitionId).map(e => `${result.eventId}:effect:${e.effectId}`));
      expect(withChroniclePresentationForTest(result, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate).some(item => duplicateCreditOutcomeIds.has(item.id))).toBe(false);
    },
  );

  it.each([
    [2, 1, "2 Credits gezahlt. Die Korp verlor 1 Credit."],
    [0, 9, "0 Credits gezahlt. Die Korp verlor 0 Credits."],
  ] as const)(
    "reports the independent outcome for payment %i and %i corp credits",
    (paid, corpCredits, amounts) => {
      const { result } = priorityWreckEvents(paid, corpCredits);
      const item = formatChronicleEvent(result, "corp", {
        translate: translator("de"),
      });
      expect(item.title).toBe(
        `Der Runner-Bot: Zugriff durch Priority Wreck ersetzt und ${amounts}`,
      );
    },
  );
});

it.each(["de", "en", "fr"] as const)(
  "shows actual Corp run-credit return independently from the Priority Wreck loss (%s)",
  (locale) => {
    const { initial, grant, choice } = prepareBootCampWreck();
    const translate = translator(locale);
    for (const [paid, lost, returned] of [
      [1, 1, 2],
      [3, 3, 2],
      [4, 4, 1],
      [5, 5, 0],
      [6, 5, 0],
      [0, 0, 2],
    ] as const) {
      const ended = applyChoice(choice, "runner", `pay_${paid}`);
      const replay = replayEvents(initial, ended.eventLog.slice(initial.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(ended));
      for (const side of ["runner", "corp"] as const) {
        const grantEvent = getPlayerView(grant, side).publicEvents.at(-1)!;
        const result = getPlayerView(ended, side).publicEvents.at(-1)!;
        const grantItem = formatChronicleEvent(grantEvent, side, { translate });
        const item = formatChronicleEvent(result, side, { translate, runServerLabel: "HQ" });
        expect(grantEvent.publicPayload).toMatchObject({
          actor: "corp",
          sourceDefinitionId: 116,
          amounts: { temporaryRunCredits: 2, temporaryRunCreditsRemaining: 2 },
        });
        expect(grantItem.title).toContain(
          {
            de: "Die Korp erhält 2 Credits nur für diesen Run.",
            en: "The Corp gains 2 credits for this run only.",
            fr: "La Corpo gagne 2 crédits pour ce piratage uniquement.",
          }[locale],
        );
        expect(result.publicPayload).toMatchObject({
          runnerPaidAmount: paid,
          corpLostCredits: lost,
          corpTemporaryRunCreditsReturned: returned,
        });
        expect(item.title).toContain("Priority Wreck");
        expect(item.title).toContain(
          {
            de: lost === 1 ? "Die Korp verlor 1 Credit." : `Die Korp verlor ${lost} Credits.`,
            en: lost === 1 ? "The Corp lost 1 credit." : `The Corp lost ${lost} credits.`,
            fr:
              lost === 1 ? "La Corpo a perdu 1 crédit." : `La Corpo a perdu ${lost} crédits.`,
          }[locale],
        );
        const expected = {
          de: [
            "Die Korp gibt keine temporären Run-Credits zurück.",
            "Die Korp gibt 1 temporären Run-Credit zurück.",
            "Die Korp gibt 2 temporäre Run-Credits zurück.",
          ],
          en: [
            "The Corp returns no temporary run credits.",
            "The Corp returns 1 temporary run credit.",
            "The Corp returns 2 temporary run credits.",
          ],
          fr: [
            "La Corpo ne rend aucun crédit de piratage temporaire.",
            "La Corpo rend 1 crédit de piratage temporaire.",
            "La Corpo rend 2 crédits de piratage temporaires.",
          ],
        }[locale][returned]!;
        expect(item.title).toContain(expected);
        expect(item.title.split(expected)).toHaveLength(2);
        expect(
          formatChronicleEvent(getPlayerView(replay.state, side).publicEvents.at(-1)!, side, {
            translate,
            runServerLabel: "HQ",
          }),
        ).toEqual(item);
      }
    }
  },
);
