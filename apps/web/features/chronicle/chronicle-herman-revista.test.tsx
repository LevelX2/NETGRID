import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { listPublicCardViews } from "@netgrid/cards/server";
import { presentation } from "../../test-utils/chronicle-run-start";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { scored } from "../../../../tests/maintenance-window/running-on-borrowed-time/fixture";
import { choose, main, movement, start } from "../../../../tests/maintenance-window/switchyard/fixture";
import { chronicleChoiceProgressProjection } from "./model/chronicle-choice-progress";
import { formatChronicleEvent } from "./chronicle";

const cards = listPublicCardViews();
const modes = ["simple", "medium", "full"] as const;
const locales = ["de", "en", "fr"] as const;

it.each(["before", "after", "no move", "pass", "mixed pass", "redirect", "zero", "one"] as const)(
  "binds Herman Revista to its own window (%s)", order => {
    const mixed = order === "mixed pass" || order === "redirect";
    const localIce = order === "zero" ? [] : order === "one" ? [491] : [491, 655];
    const moved = order === "after" || order === "before";
    const f = start(main({ localIce, herman: true, donors: moved || mixed ? [622] : [] }), state => {
      if (mixed) {
        addRezzedCorpIceForTest(state, 699, "r1", "atlas");
        addRezzedCorpRootForTest(state, 132, "r2", "siren");
      }
    });
    let state = order === "after" ? choose(f.state, movement(f.state).id) : f.state;
    const pass = order === "pass" || order === "mixed pass";
    const skip = pass || order === "redirect";
    const selecting = !skip && localIce.length >= 2;
    state = choose(state, pass ? "pass" : order === "redirect"
      ? state.pendingChoice!.options.find(o => o.id.startsWith("redirect_"))!.id
      : "herman_" + f.hermanId);
    if (selecting) {
      const ids = [...state.corp.servers.find(s => s.id === f.targetId)!.ice].reverse();
      state = choose(state, ...ids.map(id => "card_" + id));
    }
    if (order === "before") {
      state = choose(state, movement(state).id);
      state = choose(state, "pass");
    }
    const steps = state.eventLog.slice(f.initial.eventLog.length);
    const replay = replayEvents(f.initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    const spectator = steps.map(e => spectatorEvent(projectEngineEventToPublicEvent(e)));
    const expected = { runId: f.state.run!.runId, serverId: "r1", sourceDefinitionId: 118,
      sourceRootPosition: 1, iceCount: localIce.length + (order === "after" ? 1 : 0) };
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(state, side);
      const events = view.publicEvents.slice(-steps.length);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
      expect(events[0]!.publicPayload.runStartReorderWindow).toEqual({
        runId: expected.runId, serverId: "r1", decision: "offered",
        iceCount: localIce.length + (mixed ? 1 : 0),
        sources: [{ sourceDefinitionId: 118, sourceRootPosition: 1 }],
      });
      const decisions = events.filter(e => e.publicPayload.runStartReorder);
      expect(decisions.map(e => e.publicPayload.runStartReorder)).toEqual(skip ? [] : selecting
        ? [{ ...expected, stage: "selecting" }, { ...expected, stage: "confirmed" }]
        : [{ ...expected, stage: "insufficient" }]);
      for (const [i, e] of events.entries()) {
        const observer = spectator[i]!.publicPayload;
        expect(observer.runStartReorder).toEqual(e.publicPayload.runStartReorder);
        expect(observer.runStartReorderWindow).toEqual(e.publicPayload.runStartReorderWindow);
        for (const id of [f.hermanId!, ...f.localIceIds]) {
          expect(JSON.stringify(e)).not.toContain(id);
          expect(JSON.stringify(spectator[i])).not.toContain(id);
        }
      }
      for (const locale of locales) {
        const { render, show, translate, cardPresentationsById } = presentation(cards, locale, side);
        const source = cardPresentationsById[118]!.title;
        const destination = translate("server.remote") + " 1";
        const prompt = translate("details.groupedIceReorderOffered", { source, count: localIce.length + (mixed ? 1 : 0) });
        const subject = translate(side === "corp" ? "actor.you" : "actor.corp");
        const outcome = translate("details.groupedIceReorder" +
          (selecting ? "Confirmed" : pass ? "Declined" : "Insufficient"),
          { subject, source, count: expected.iceCount });
        const opening = translate("details.groupedIceReorderSelecting", { subject, source, count: expected.iceCount });
        for (const event of decisions) {
          const item = show(event);
          expect(item.title).toContain(source);
          expect(item.title.split(destination), item.title).toHaveLength(2);
          if (event === decisions.at(-1)) {
            expect(item.visibility).toBe("redacted");
            expect(item.cardDefinitionId).toBeUndefined();
          }
          if (locale === "de")
            expect(formatChronicleEvent(event, side, { cardPresentationsById }).title).toBe(item.title);
          const cue = deriveOpponentActionCues({
            viewerSide: side, playerView: view, events: [event], translate, includeOwnActions: true,
            contextByEventId: { [event.eventId]: { cardPresentationsById, translate } },
          })[0]!;
          expect(cue.title).toBe(item.title);
        }
        for (const mode of modes) {
          expect(render(events.slice(0, 1), mode)).toContain(prompt);
          if (selecting) {
            const inProgress = render(events.slice(0, events.indexOf(decisions[0]!) + 1), mode);
            expect(inProgress).toContain(opening);
            expect(inProgress).not.toContain(prompt);
            expect(inProgress).not.toMatch(/kann mit|can use|peut utiliser/u);
          }
          const complete = render(events, mode);
          expect(complete).not.toContain(prompt);
          expect(complete).not.toContain(opening);
          expect(complete).not.toMatch(/kann mit|can use|peut utiliser|Auswahl aufgelöst/u);
          if (order === "redirect") expect(complete).not.toContain(source);
          else {
            expect(complete.split(destination), complete).toHaveLength(2);
            expect(complete.split(outcome), complete).toHaveLength(2);
          }
          if (moved || order === "mixed pass") expect(complete).toContain(cardPresentationsById[652]!.title);
          if (order === "mixed pass") {
            expect(complete).toContain(cardPresentationsById[132]!.title);
            expect(complete).toContain(cardPresentationsById[699]!.title);
          }
          for (const id of [491, 655]) expect(complete).not.toContain(cardPresentationsById[id]!.title);
        }
      }
    }
  },
);

it.each([93, 703])("keeps the immediate encounter with %i after declining Switchyard and Herman Revista", ice => {
  const f = start(main({ localIce: [491], herman: true }), state => {
    addRezzedCorpIceForTest(state, ice, "r1", "public");
  });
  const result = choose(f.state, "pass");
  const steps = result.eventLog.slice(f.initial.eventLog.length);
  const replay = replayEvents(f.initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(result, side);
    const events = view.publicEvents.slice(-steps.length);
    const last = events.at(-1)!;
    expect(last.publicPayload.runStartReorderWindow?.decision).toBe("declined");
    expect(last.publicPayload.runStartIceMoveDecision).toBe("declined");
    for (const locale of locales) {
      const { show, render, translate, cardPresentationsById } = presentation(cards, locale, side);
      const source = cardPresentationsById[ice]!.title;
      const encounter = ice === 93
        ? translate("details.iceRollStrength", { source, roll: 5, amount: 5 })
        : translate("details.encounterStrengthOpened", { source, strength: 4, amount: 1 });
      const check = (text: string) => {
        expect(text.split(encounter), text).toHaveLength(2);
        for (const id of [118, 652]) {
          const title = cardPresentationsById[id]!.title;
          expect(text).toContain(title);
          expect(text.indexOf(title)).toBeLessThan(text.indexOf(encounter));
        }
        expect(text.split(translate("server.remote") + " 1"), text).toHaveLength(2);
        expect(text).not.toContain(cardPresentationsById[491]!.title);
      };
      check(show(last).title);
      const [cue] = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [last], translate, includeOwnActions: true,
        contextByEventId: { [last.eventId]: { cardPresentationsById, translate } },
      });
      check(cue!.title);
      expect(cue!.relatedCard).toBeUndefined();
      expect(cue!.relatedCardPositionBadge).toBeUndefined();
      expect(cue!.highlight).toMatchObject({ kind: "run", serverId: "r1" });
      for (const mode of modes) check(render(events, mode));
    }
  }
});

it.each([93, 703, 699])("keeps Herman Revista separate from the public ICE effect of %i", ice => {
  const f = start(main({ localIce: [491], herman: true, donors: [] }), state => {
    addRezzedCorpIceForTest(state, ice, "r1", "public");
  });
  const state = ice === 699
    ? choose(f.state, f.state.pendingChoice!.options.find(o => o.id.startsWith("ice_strength_"))!.id)
    : f.state;
  const selecting = choose(state, "herman_" + f.hermanId);
  const ordered = choose(selecting, ...selecting.pendingChoice!.options.map(o => o.id));
  const result = ice === 703 ? choose(ordered, "decline") : ordered;
  const steps = result.eventLog.slice(f.initial.eventLog.length);
  const replay = replayEvents(f.initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(result, side).publicEvents.slice(-steps.length);
    for (const locale of locales) {
      const { render, translate: t, cardPresentationsById: titles, show } = presentation(cards, locale, side);
      const source = titles[118]!.title;
      const defender = titles[ice]!.title;
      const item = show(events.find(e => e.publicPayload.runStartReorder?.stage === "confirmed")!);
      expect(item.publicTitleSource).toEqual({ cardDefinitionId: 118, title: source });
      expect(item.cardDefinitionId).toBeUndefined();
      expect(item.title).toContain(source);
      if (ice !== 699) expect(item.title).toContain(defender);
      for (const mode of modes) {
        const text = render(events, mode);
        expect(text.split(source), text).toHaveLength(2);
        expect(text.split(t("server.remote") + " 1"), text).toHaveLength(2);
        expect(text).toContain(defender);
        expect(text).not.toContain(titles[491]!.title);
        if (ice === 93) {
          expect(ordered.eventLog.at(-1)!.publicPayload.encounterStrengthRoll).toMatchObject({
            sourceDefinitionId: 93, roll: 5, outcome: { kind: "strength", amount: 5 },
          });
          expect(text).toContain(t("details.iceRollStrength", { source: defender, roll: 5, amount: 5 }));
        }
        if (ice === 703) {
          expect(text).not.toContain(t("details.encounterStrengthOpened", { source: defender, strength: 4, amount: 1 }));
          expect(text).toContain(t("details.encounterStrengthDeclined", { source: defender, strength: 4, amount: 1 }));
        }
      }
    }
  }
});

it.each([false, true])("shows the Herman Revista offer after a private window (moved %s)", moved => {
  const f = start(main({ herman: true, donors: [] }), state => {
    state.corp.credits = 1;
    addRezzedCorpIceForTest(state, 1028, "hq", "gargoyle");
    addRezzedCorpIceForTest(state, 449, "r1", "wall");
  });
  const offered = choose(f.state, moved
    ? f.state.pendingChoice!.options.find(o => o.id.startsWith("ice_self_move_"))!.id : "pass");
  const declined = choose(offered, "pass");
  const replay = replayEvents(f.initial, declined.eventLog.slice(f.initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(declined));
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(offered, side);
    const events = view.publicEvents.slice(-2);
    const offer = events.at(-1)!;
    expect(offer.publicPayload.redactedKind).toBe("choice");
    expect(offer.publicPayload.runStartReorderWindow?.decision).toBe("offered");
    expect(offer.publicPayload.runStartIceMovement).toBeUndefined();
    for (const locale of locales) {
      const { show, render, translate, cardPresentationsById } = presentation(cards, locale, side);
      const source = cardPresentationsById[118]!.title;
      const destination = translate("server.remote") + " 1";
      const count = moved ? 2 : 1;
      const prompt = translate("details.groupedIceReorderOffered", { source, count });
      const standalone = translate("details.iceReorderOffered", { source, count, destination });
      const gargoyle = cardPresentationsById[1028]!.title;
      const text = moved
        ? translate("details.runStartSelfIceMoved", { source: gargoyle }) + " " + standalone
        : standalone;
      expect(show(offer).title).toBe(text);
      const [cue] = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [offer], translate, includeOwnActions: true,
        contextByEventId: { [offer.eventId]: { cardPresentationsById, translate } },
      });
      expect(cue!.title).toBe(text);
      for (const mode of modes) {
        const open = render(events, mode);
        expect(open).toContain(prompt);
        expect(open.split(destination), open).toHaveLength(2);
        expect(open.split(gargoyle), open).toHaveLength(moved ? 2 : 1);
        expect(render([offer], mode)).toContain(standalone);
        const closed = render(getPlayerView(declined, side).publicEvents.slice(-3), mode);
        expect(closed).not.toContain(prompt);
        expect(closed.split(source), closed).toHaveLength(2);
        expect(closed.split(gargoyle), closed).toHaveLength(moved ? 2 : 1);
        expect(open).not.toContain(translate("card.unknown"));
        expect(closed).not.toContain(translate("card.unknown"));
        expect(closed).not.toContain(translate("event.choiceResolved", {
          subject: translate(side === "corp" ? "actor.you" : "actor.corp"),
        }));
      }
    }
  }
});

it.each([[93, "roll"], [703, "use"], [703, "decline"]] as const)(
  "reports the additional scored subroutine after Herman Revista and ICE %i (%s)", (ice, decision) => {
    const f = start(main({ localIce: [491], herman: true, donors: [] }), state => {
      const id = addRezzedCorpIceForTest(state, ice, "r1", "public");
      state.cardInstances[id]!.counters = { strain: 2 };
      scored(state);
    });
    const selecting = choose(f.state, "herman_" + f.hermanId);
    const ordered = choose(selecting, ...selecting.pendingChoice!.options.map(o => o.id));
    const result = decision === "roll" ? ordered : choose(ordered, decision);
    const steps = result.eventLog.slice(f.initial.eventLog.length);
    const replay = replayEvents(f.initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result));
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(result, side);
      const events = view.publicEvents.slice(-steps.length);
      const last = events.at(-1)!;
      expect(last.publicPayload.encounterAgendaSubroutineCount).toBe(1);
      for (const locale of locales) {
        const { render, show, translate, cardPresentationsById } = presentation(cards, locale, side);
        const source = cardPresentationsById[ice]!.title;
        const extra = translate("details.encounterAgendaSubroutines", {
          source: cardPresentationsById[702]!.title, target: source, amount: 1,
        });
        const consequence = decision === "roll"
          ? translate("details.iceRollStrength", { source, roll: 5, amount: 5 })
          : translate(decision === "use" ? "details.encounterStrengthAccepted" : "details.encounterStrengthDeclined",
              { source, strength: 4, amount: 1 });
        const check = (text: string) => {
          expect(text.split(extra), text).toHaveLength(2);
          expect(text).toContain(consequence);
          expect(text.indexOf(consequence)).toBeLessThan(text.indexOf(extra));
        };
        check(show(last).title);
        const [cue] = deriveOpponentActionCues({
          viewerSide: side, playerView: view, events: [last], translate, includeOwnActions: true,
          contextByEventId: { [last.eventId]: { cardPresentationsById, translate } },
        });
        check(cue!.title);
        for (const mode of modes) {
          const text = render(events, mode);
          check(text);
          expect(text).toContain(cardPresentationsById[118]!.title);
          expect(text).not.toContain(cardPresentationsById[491]!.title);
        }
      }
    }
  },
);

it("keeps the private permutations of Herman Revista indistinguishable and binds each step", () => {
  const f = start(main({ localIce: [491, 655], herman: true, donors: [] }));
  const pending = choose(f.state, "herman_" + f.hermanId);
  const variants = [f.localIceIds, [...f.localIceIds].reverse()].map(ids => {
    const result = choose(pending, ...ids.map(id => "card_" + id));
    const observer = spectatorEvent(projectEngineEventToPublicEvent(result.eventLog.at(-1)!));
    return {
      observer, corp: getPlayerView(result, "corp").publicEvents.slice(-3),
      runner: getPlayerView(result, "runner").publicEvents.slice(-3),
    };
  });
  expect(variants[0]).toEqual(variants[1]);
  const [offer, selecting, confirmed] = variants[0]!.runner;
  for (const [left, right] of [[offer!, selecting!], [selecting!, confirmed!]] as const) {
    const binding = right.publicPayload.runStartReorder!;
    for (const change of [{ runId: binding.runId + 1 }, { serverId: "rd" as const },
      { iceCount: 3 }, { sourceDefinitionId: 652 }, { sourceRootPosition: 0 }]) {
      const plan = chronicleChoiceProgressProjection([left, {
        ...right, publicPayload: { ...right.publicPayload, runStartReorder: { ...binding, ...change } },
      }]);
      expect(plan.supersededByEventId[left.eventId]).toBeUndefined();
      expect(plan.eventOverridesById[left.eventId]).toBeUndefined();
    }
  }
});
