import { describe, expect, it } from "vitest";
import { createTranslator } from "use-intl/core";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { apply, setCardCounterForTest, toRunnerTurn, v196CardReleaseGame } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { chronicleItemBelongsToSystemSetup, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const locales = ["de", "en", "fr"] as const;
const viewers = ["corp", "runner", "observer"] as const;
const counters = [
  ["trace_tag_counter", "data_raven"],
  ["link_reduction_counter", "doppelganger"],
] as const;
function translator(locale: keyof typeof messages): ChronicleTranslate {
  return createTranslator({
    locale, messages: messages[locale], namespace: "Chronicle",
    onError: error => { throw error; },
  }) as unknown as ChronicleTranslate;
}
function event(actionType: string, payload: Record<string, unknown> = {}): PublicGameEvent {
  return {
    eventId: 1, type: actionType, stateVersionBefore: 1, stateVersionAfter: 2,
    visibilityClass: "public", publicPayload: { actionType, actor: "runner", ...payload },
  };
}

describe("shared primary chronicle entry facts", () => {
  it.each(locales)("preserves counter kind, quantity and explicit payment in %s", locale => {
    const t = translator(locale);
    for (const [counterType, canonical] of counters) {
      for (const actionType of ["gain_credit", "trigger_ability"]) {
        for (const paid of [undefined, 0, 3]) {
          const receipt = event(actionType, {
            abilityId: "remove_runner_trace_counter", counterType,
            removedCounterAmount: 1, remainingCounters: 2,
            counterRemoveCreditCost: 9, // An offer is not an actual payment receipt.
            ...(paid === undefined ? {} : { amounts: { paidCredits: paid } }),
          });
          for (const viewer of viewers) {
            const item = formatChronicleEvent(receipt, viewer, { translate: t });
            const counter = t(`details.counter_${canonical}`, { amount: 1 });
            expect(item).toMatchObject({ category: "card", importance: "important", visibility: "public" });
            expect(item.title).toBe(t("details.traceCounterRemoved", {
              subject: t(viewer === "runner" ? "actor.you" : "actor.runner"),
              amount: 1, counter, remaining: 2,
            }));
            expect(item.title).toContain(counter);
            if (paid === undefined) expect(item.description).toBeUndefined();
            else expect(item.description).toBe(t("effect.creditsPaidChip", { amount: paid }));
            expect(item.title).not.toContain(t("event.creditsGained", {
              subject: t(viewer === "runner" ? "actor.you" : "actor.runner"), amount: 1,
            }));
          }
        }
      }
    }
  });

  it.each(locales)("keeps terminal importance and setup membership in %s", locale => {
    const t = translator(locale);
    for (const viewer of viewers) {
      const expired = formatChronicleEvent(event("time_expired", {
        actor: "corp", loserSide: "corp", winnerSide: "runner",
      }), viewer, { translate: t });
      expect(expired).toMatchObject({ category: "danger", importance: "critical", visibility: "public" });
      expect(expired.chips).toContain(t("event.playerClockChip"));
      expect(chronicleItemBelongsToSystemSetup(expired)).toBe(false);
      const stolen = formatChronicleEvent(event("steal_agenda", {
        title: "Public Agenda", agendaPoints: 2,
      }), viewer, { translate: t });
      expect(stolen).toMatchObject({ category: "agenda", importance: "critical", visibility: "public" });
      expect(stolen.title).toContain("Public Agenda");
      expect(stolen.title).toContain(t("details.agendaPoints", { amount: 2 }));
      const created = formatChronicleEvent(event("game_created", { actor: undefined }), viewer, { translate: t });
      expect(created).toMatchObject({ category: "system", visibility: "system", groupLabel: t("group.system") });
      expect(chronicleItemBelongsToSystemSetup(created)).toBe(true);
      const turn = formatChronicleEvent(event("end_turn", { nextTurnSide: "corp" }), viewer, { translate: t });
      expect(chronicleItemBelongsToSystemSetup(turn)).toBe(false);
    }
  });

  it.each([["trace_tag_counter", "data_raven", 1], ["doppelganger", "doppelganger", 4]] as const)(
    "carries native %s removal through views, transport and replay", (counterType, canonical, price) => {
    const initial = toRunnerTurn(v196CardReleaseGame(`chronicle-entry-${counterType}`));
    initial.runner.credits = 10;
    setCardCounterForTest(initial, initial.runner.identity, counterType, 2);
    const state = apply(initial, "runner", action =>
      action.type === "trigger_ability" &&
      action.payload?.runnerAbility === "remove_runner_trace_counter" &&
      action.payload?.counterType === counterType,
    );
    const payload = state.eventLog.at(-1)!.publicPayload;
    const paid = initial.runner.credits - state.runner.credits;
    expect(paid).toBe(price);
    expect(payload).toMatchObject({
      abilityId: "remove_runner_trace_counter", counterType,
      removedCounterAmount: 1, remainingCounters: 1, amounts: { paidCredits: paid },
    });
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    for (const viewer of viewers) {
      const read = (actual: typeof state) => viewer === "observer"
        ? spectatorEvent(projectEngineEventToPublicEvent(actual.eventLog.at(-1)!))
        : getPlayerView(actual, viewer).publicEvents.at(-1)!;
      const live = JSON.parse(JSON.stringify(read(state))) as PublicGameEvent;
      expect(read(replay.state)).toEqual(live);
      for (const locale of locales) {
        const t = translator(locale);
        const context = { translate: t };
        const item = formatChronicleEvent(live, viewer, context);
        expect(formatChronicleEvent(read(replay.state), viewer, context)).toEqual(item);
        expect(item.title).toContain(t(`details.counter_${canonical}`, { amount: 1 }));
        expect(item.description).toBe(t("effect.creditsPaidChip", { amount: paid }));
      }
    }
  });
});
