import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { listPublicCardViews } from "@netgrid/cards/server";
import { presentation } from "../../test-utils/chronicle-run-start";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { toRunnerTurnFromCorpMain } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, choose, main, offer } from "../../../../tests/maintenance-window/switchyard/fixture";

const cards = listPublicCardViews();

for (const kind of ["Atlas", "Siren"] as const) {
  for (const decision of ["apply", "pass"] as const) {
    it.each(["strength", "pass ICE", "augmentation"] as const)(
      kind + " " + decision + " keeps its source on immediate encounter (%s)", effect => {
        const initial = toRunnerTurnFromCorpMain(main({ donors: [] }).state);
        const atlas = kind === "Atlas";
        const sourceId = atlas ? 699 : 132;
        const ice = effect === "augmentation" ? 703 : 93;
        if (effect === "strength") initial.seed = "fort-entry";
        if (atlas) addRezzedCorpIceForTest(initial, sourceId, "r1", "overload");
        else addRezzedCorpRootForTest(initial, sourceId, "r1", "redirect");
        const origin = atlas ? "r1" : "hq";
        const destination = decision === "pass" ? origin : "r1";
        addRezzedCorpIceForTest(initial, ice, destination, "outer");
        const started = apply(initial, offer(initial, "runner",
          a => a.type === "start_run" && a.payload?.serverId === origin));
        const answer = decision === "pass" ? "pass" : started.pendingChoice!.options.find(o =>
          o.id.startsWith(atlas ? "ice_strength_" : "redirect_"))!.id;
        const entered = choose(started, answer);
        const result = ice === 703 ? choose(entered, "decline") : entered;
        const steps = result.eventLog.slice(initial.eventLog.length);
        const replay = replayEvents(initial, steps);
        expect(replay.ok).toBe(true);
        expect(replay.actualFinalStateHash).toBe(hashState(result));
        const spectator = spectatorEvent(projectEngineEventToPublicEvent(steps[1]!));
        for (const side of ["corp", "runner"] as const) {
          const view = getPlayerView(result, side);
          const events = view.publicEvents.slice(-steps.length);
          expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
          const event = events[1]!;
          const p = event.publicPayload;
          if (decision === "apply") {
            for (const payload of [p, spectator.publicPayload]) {
              expect(atlas ? payload.runStartStrength?.sourceDefinitionId : payload.runStartRedirectSourceDefinitionId)
                .toBe(sourceId);
              if (!atlas) expect(payload.paidCredits).toBe(1);
            }
          }
          for (const locale of ["de", "en", "fr"] as const) {
            const { show, render, translate, cardPresentationsById } = presentation(cards, locale, side);
            const title = cardPresentationsById[sourceId]!.title;
            const source = cardPresentationsById[ice]!.title;
            const encounter = effect === "strength"
              ? translate("details.iceRollStrength", { source, roll: 5, amount: 5 })
              : effect === "pass ICE"
                ? translate("details.iceRollPassed", { source, roll: 6 })
                : translate("details.encounterStrengthOpened", { source, strength: 4, amount: 1 });
            const check = (text: string) => {
              expect(text.split(title), text).toHaveLength(2);
              expect(text.split(encounter), text).toHaveLength(2);
              expect(text.indexOf(title)).toBeLessThan(text.indexOf(encounter));
              if (decision === "pass") expect(text).toMatch(/verzichtet|abgelehnt|declined|refusée/u);
              else if (atlas) expect(text).toContain("+3");
              else expect(text).toMatch(/1\s+(?:Credit|credit|crédit)/u);
            };
            const item = show(event);
            check(item.title);
            expect(item.cardDefinitionId).toBe(sourceId);
            const [cue] = deriveOpponentActionCues({
              viewerSide: side, playerView: view, events: [event], translate, includeOwnActions: true,
              contextByEventId: { [event.eventId]: { cardPresentationsById, translate } },
            });
            expect(cue).toMatchObject({ title: item.title, cardDefinitionId: sourceId, cardTitle: title });
            expect(cue!.relatedCard).toBeUndefined();
            expect(cue!.relatedCardPositionBadge).toBeUndefined();
            expect(cue!.highlight).toMatchObject({ kind: "run", serverId: destination });
            for (const mode of ["simple", "medium", "full"] as const) {
              expect(render(events.slice(0, 1), mode)).toContain(title);
              const text = render(events.slice(0, 2), mode);
              check(text);
              expect(text.split(translate("server.remote") + " 1"), text).toHaveLength(destination === "r1" ? 2 : 1);
              if (ice === 703) {
                const resolved = render(events, mode);
                expect(resolved).not.toContain(encounter);
                expect(resolved).toContain(translate("details.encounterStrengthDeclined", { source, strength: 4, amount: 1 }));
                expect(resolved.split(title), resolved).toHaveLength(2);
              }
            }
          }
        }
      },
    );
  }
}
