import { describe, expect, it } from "vitest";
import { createTranslator } from "use-intl/core";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { addCorpCardToHqForTest, addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { deriveOpponentActionCues } from "./action-cues";
import { expectDirectDecision } from "../test-utils/chronicle-direct";
import type { PublicGameEvent } from "@netgrid/shared";
import { apply, setCardCounterForTest, toRunnerTurn, v196CardReleaseGame, v171CardReleaseGame, moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { chronicleItemBelongsToSystemSetup, formatChronicleEffectItems, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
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
      const expiry = event("time_expired", {
        actor: "corp", loserSide: "corp", winnerSide: "runner",
      });
      const expired = formatChronicleEvent(expiry, viewer, { translate: t });
      if (locale === "de") expectDirectDecision(expiry, viewer, {});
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
      expectDirectDecision(live, viewer, {});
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
  it("uses the same primary entry for a native concealed Corp installation", () => {
    const initial = apply(v196CardReleaseGame("chronicle-primary-entry-install"), "corp", a => a.type === "mandatory_draw");
    const id = addCorpCardToHqForTest(initial, 588, "primary-entry-agenda");
    const state = apply(initial, "corp", a =>
      a.type === "install_card" && a.payload?.cardId === id && a.payload?.serverId === "new_remote",
    );
    expect(state.cardInstances[id]?.faceup).toBe(false);
    expect(state.cardInstances[id]?.rezzed).toBe(false);
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    const cards = { 588: { title: "Simple Agenda", type: "agenda" as const } };
    const privateContext = { cardTitle: "Simple Agenda", cardText: "Private agenda rules", cardDetailLines: ["Private agenda details"] };
    for (const viewer of viewers) {
      const read = (actual: typeof state) => viewer === "observer"
        ? spectatorEvent(projectEngineEventToPublicEvent(actual.eventLog.at(-1)!))
        : getPlayerView(actual, viewer).publicEvents.at(-1)!;
      const live = JSON.parse(JSON.stringify(read(state))) as PublicGameEvent;
      expect(read(replay.state)).toEqual(live);
      expectDirectDecision(live, viewer, cards, privateContext);
      for (const locale of locales) {
        const t = translator(locale);
        const item = formatChronicleEvent(live, viewer, { ...privateContext, cardPresentationsById: cards, translate: t });
        // This native public receipt is concealed in all three views; the
        // owner's private board is not authority for the public Chronicle.
        expect(live.publicPayload.cardDefinitionId).toBeUndefined();
        expect(item.visibility).toBe("redacted");
        expect(item.category).toBe("hidden");
        expect(item.cardDefinitionId).toBeUndefined();
        expect(JSON.stringify(item)).not.toContain("Simple Agenda");
        expect(JSON.stringify(item)).not.toContain("Private agenda");
        expect(item.title).toContain(t("server.remote") + " 1");
      }
    }
  });
  it.each([
    { definition: 330, sourceTitle: "Weather-to-Finance Pipe", loss: 4, tags: 0, gain: 0, playCost: 0 },
    { definition: 296, sourceTitle: "Edited Shipping Manifests", loss: 1, tags: 1, gain: 10, playCost: 1 },
  ])("preserves the actual successful run credit loss and skipped access at the common entry ($sourceTitle)", ({ definition, sourceTitle, loss, tags, gain, playCost }) => {
    const initial = toRunnerTurn(v171CardReleaseGame("chronicle-primary-entry-run-replacement"));
    initial.corp.credits = 10;
    initial.runner.credits = 10;
    const source = moveRunnerCardToGrip(initial, definition);
    // A concealed ICE which the Corp does not rez makes the original
    // opening and eventual replacement distinct native events.
    const ice = addRezzedCorpIceForTest(initial, 589, "hq", "unrezzed-weather-ice");
    Object.assign(initial.cardInstances[ice]!, { rezzed: false, faceup: false });
    let state = apply(initial, "runner", a => a.type === "play_event" && a.payload?.cardId === source);
    // Only native voluntary passes/continuations of the one opened run.
    for (let i = 0; state.run && i < 8; i++) {
      const side = state.activeSide;
      const next = getLegalActions(state, side).find(a => a.type === "continue_run" || (side === "corp" && a.type === "decline_rez"));
      if (!next) throw Error("missing native run continuation");
      state = apply(state, side, a => a.actionId === next.actionId);
    }
    expect(state.run).toBeUndefined();
    expect(initial.corp.credits - state.corp.credits).toBe(loss);
    expect(state.runner.tags - initial.runner.tags).toBe(tags);
    expect(state.runner.credits - initial.runner.credits).toBe(gain - playCost);
    const native = state.eventLog.slice(initial.eventLog.length).find(e =>
      e.publicPayload.accessReplacement === "corp_lose_credits" &&
      e.publicPayload.runSuccessful === true && e.publicPayload.accessSkipped === true,
    );
    expect(native?.publicPayload).toMatchObject({ sourceDefinitionId: definition, serverId: "hq", creditLoss: loss, tagsAdded: tags, gainedCredits: gain, runSuccessful: true, accessSkipped: true });
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    const cards = { [definition]: { title: sourceTitle, type: "event" as const } };
    for (const viewer of viewers) {
      const read = (actual: typeof state) => viewer === "observer"
        ? spectatorEvent(projectEngineEventToPublicEvent(actual.eventLog.find(e => e.eventId === native!.eventId)!))
        : getPlayerView(actual, viewer).publicEvents.find(e => e.eventId === native!.eventId)!;
      const live = JSON.parse(JSON.stringify(read(state))) as PublicGameEvent;
      expect(read(replay.state)).toEqual(live);
      expectDirectDecision(live, viewer, cards);
      for (const locale of locales) {
        const t = translator(locale);
        const item = formatChronicleEvent(live, viewer, { cardPresentationsById: cards, translate: t });
        expect(item).toMatchObject({ category: "economy", importance: "important", visibility: "public", cardDefinitionId: definition });
        expect(item.title).toContain(t("details.weatherPipe", { subject: t(viewer === "runner" ? "actor.you" : "actor.runner"), source: sourceTitle, server: t("server.hq"), amount: loss }));
        const effects = formatChronicleEffectItems(live, viewer, cards, t, { eventItemSuppressed: false });
        const primaryFacts = [item.title, ...effects.map(e => e.title)].join(" ");
        if (tags) expect(primaryFacts).toContain(t("effect.tagGainTitleRunner", { subject: t(viewer === "runner" ? "actor.you" : "actor.runner"), amount: tags }));
        if (gain) expect(primaryFacts).toContain(t("effect.creditsGained", { subject: t(viewer === "runner" ? "actor.you" : "actor.runner"), source: sourceTitle, amount: gain }));

        // Synthetic corruptions of this native receipt: labels are not fort
        // identities, and present counts cannot be silently discarded.
        const badFort = structuredClone(live);
        Object.assign(badFort.publicPayload, { serverId: "bogus" });
        const labelOnly = structuredClone(live);
        delete labelOnly.publicPayload.serverId;
        labelOnly.publicPayload.serverLabel = "HQ";
        if (labelOnly.publicPayload.targets) delete labelOnly.publicPayload.targets.serverId;
        const invalidAmounts = (["gainedCredits", "corpDrawnCount"] as const).flatMap(field =>
          [-1, 0.5, "1"].map(value => {
            const damaged = structuredClone(live);
            Object.assign(damaged.publicPayload, { [field]: value });
            return damaged;
          }));
        for (const damaged of [badFort, labelOnly, ...invalidAmounts]) {
          const bad = formatChronicleEvent(damaged, viewer, { cardTitle: "Unrelated private card", cardPresentationsById: cards, translate: t });
          expect(bad).toMatchObject({ category: "system", visibility: "redacted", diagnostic: "access-replacement-invalid" });
          expect(bad.cardDefinitionId).toBeUndefined();
          expect(JSON.stringify(bad)).not.toContain("Unrelated private card");
          if (viewer !== "observer") expect(deriveOpponentActionCues({
            viewerSide: viewer, playerView: getPlayerView(state, viewer), events: [damaged],
            translate: t, contextByEventId: { [damaged.eventId]: { cardPresentationsById: cards } },
          })).toEqual([]);
        }
        // Controlled absent/zero transport fields remain permitted: absence
        // can also occur before the actual tag interruption has completed.
        for (const value of [undefined, 0]) {
          const permitted = structuredClone(live);
          delete permitted.publicPayload.gainedCredits;
          delete permitted.publicPayload.corpDrawnCount;
          if (value !== undefined) Object.assign(permitted.publicPayload, { gainedCredits: value, corpDrawnCount: value });
          expect(formatChronicleEvent(permitted, viewer, { cardPresentationsById: cards, translate: t }).diagnostic).toBeUndefined();
        }
        // A missing binding must not default to HQ, zero or unrelated card.
        for (const field of definition === 330 ? ["sourceDefinitionId", "serverId", "creditLoss"] as const : []) {
          const damaged = structuredClone(live);
          delete damaged.publicPayload[field];
          if (field === "serverId") {
            delete damaged.publicPayload.serverLabel;
            if (damaged.publicPayload.targets) {
              delete damaged.publicPayload.targets.serverId;
              delete damaged.publicPayload.targets.serverLabel;
            }
          }
          if (field === "creditLoss" && damaged.publicPayload.amounts)
            delete damaged.publicPayload.amounts.creditLoss;
          if (field === "sourceDefinitionId") delete damaged.publicPayload.sourceTitle;
          const bad = formatChronicleEvent(damaged, viewer, { cardTitle: "Unrelated private card", cardPresentationsById: cards, translate: t });
          expect(bad, field).toMatchObject({ category: "system", visibility: "redacted", diagnostic: "access-replacement-invalid" });
          expect(bad.title).toContain(t("panel.sequenceInvalid", { eventId: live.eventId }));
          expect(bad.cardDefinitionId).toBeUndefined();
          expect(JSON.stringify(bad)).not.toContain("Unrelated private card");
          if (viewer !== "observer") expect(deriveOpponentActionCues({
            viewerSide: viewer, playerView: getPlayerView(state, viewer), events: [damaged],
            translate: t, contextByEventId: { [damaged.eventId]: { cardPresentationsById: cards } },
          })).toEqual([]);
        }
      }
    }
  });

});
