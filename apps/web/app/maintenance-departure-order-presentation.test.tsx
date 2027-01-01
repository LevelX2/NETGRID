import { expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, Side } from "@netgrid/shared";
import { maintenanceDepartureFixture } from "../../../packages/engine/src/test-fixtures/maintenance-departure-order";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import { presentation } from "../test-utils/chronicle-run-start";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";

const cards = listPublicCardViews();
const locales = ["de", "en", "fr"] as const;
const sides = ["corp", "runner"] as const;
const modes = ["simple", "medium", "full"] as const;
const sequences = [
  [true],
  [false],
  [true, true],
  [true, false],
  [false, true],
  [false, false],
] as const;
const departureReason = "another_runner_resource_left_play";
function eventsAfter(after: GameState, before: GameState, side: Side) {
  return getPlayerView(after, side).publicEvents.filter(
    (e) => e.stateVersionAfter > before.stateVersion,
  );
}
function count(text: string, part: string) {
  return text.split(part).length - 1;
}

it.each(locales)(
  "normal maintenance resolves Kelp on the first actual wear departure, before the next option (%s)",
  (locale) => {
    const titles = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const wearTitle = titles[1257]!.title,
      kelpTitle = titles[1055]!.title;
    for (const accept of sequences) {
      const f = maintenanceDepartureFixture(
        accept.length,
        accept[0],
        accept[1] ?? false,
      );
      const {
        initial,
        kelp,
        ice,
        unrezzed: hidden,
        wear,
        repaired: repair,
      } = f;
      const hiddenDef = initial.cardInstances[hidden]!.definitionId;
      const targetIds = [ice];
      const targetDefinitions = targetIds.map(
        (id) => initial.cardInstances[id]!.definitionId,
      );
      expect(
        new Set([f.firstSource, ...(f.secondSource ? [f.secondSource] : [])]),
      ).toEqual(new Set(wear));
      expect(repair.runner.credits).toBe(initial.runner.credits - 2);
      expect(repair.runner.clicks).toBe(initial.runner.clicks - 1);
      let state = repair;
      const steps: {
        before: GameState;
        after: GameState;
        accepted: boolean;
        definition?: number;
        kelpDeparture: boolean;
      }[] = [];
      let departed = false;
      for (const [index, accepted] of accept.entries()) {
        const before = state;
        const source = index === 0 ? f.firstSource : f.secondSource!;
        expect(before.pendingChoice?.sourceCardInstanceId).toBe(source);
        expect(
          before.pendingChoice?.options.map((o) => o.value).sort(),
        ).toEqual([...targetIds, "decline"].sort());
        const runner = getPlayerView(before, "runner");
        const corp = getPlayerView(before, "corp");
        expect(corp.pendingChoice).toBeUndefined();
        expect(buildMatchPlayerOffer(corp).pendingChoice).toBeUndefined();
        for (const view of [runner, buildMatchPlayerOffer(runner)]) {
          const choice = view.pendingChoice!;
          expect(choice.presentationKey).toBe("normal_maintenance_ice_wear");
          expect(choicePromptPresentationLabel(choice, locale)).toBe(
            actionPresentationText(
              locale,
              "choicePromptNormalMaintenanceIceWear",
            ),
          );
          const labels = choice.options.map((o) =>
            choiceOptionPresentationLabel(choice, o, locale, titles, view),
          );
          expect(labels).toContain(
            actionPresentationText(locale, "choiceDecline"),
          );
          for (const id of targetDefinitions)
            expect(labels).toContain(
              actionPresentationText(locale, "choiceNormalMaintenanceIceWear", {
                card: titles[id]!.title,
              }),
            );
          expect(labels.join(" ")).not.toContain(titles[hiddenDef]!.title);
        }
        const selected = targetIds[index % targetIds.length]!;
        state = index === 0 ? f.afterFirst : f.final;
        const kelpDeparture = accepted && !departed;
        if (accepted) departed = true;
        expect(state.runner.heap.includes(source)).toBe(accepted);
        expect(state.runner.heap.filter((id) => id === kelp)).toHaveLength(
          departed ? 1 : 0,
        );
        expect(state.runner.rig.resources.includes(kelp)).toBe(!departed);
        expect(state.pendingRunnerDepartureReactions).toBeUndefined();
        expect(state.runner.credits).toBe(before.runner.credits);
        expect(state.runner.clicks).toBe(before.runner.clicks);
        expect(state.runner.grip).toEqual(initial.runner.grip);
        expect(state.randomDrawRecords).toEqual(initial.randomDrawRecords);
        expect(state.cardInstances[selected]!.counters?.strain ?? 0).toBe(
          (before.cardInstances[selected]!.counters?.strain ?? 0) +
            (accepted ? 2 : 0),
        );
        if (index + 1 < accept.length)
          expect(state.pendingChoice?.sourceCardInstanceId).toBe(
            f.secondSource,
          );
        else expect(state.pendingChoice).toBeUndefined();
        steps.push({
          before,
          after: state,
          accepted,
          ...(accepted && {
            definition: initial.cardInstances[selected]!.definitionId,
          }),
          kelpDeparture,
        });
      }
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
      for (const side of sides) {
        const ui = presentation(cards, locale, side);
        const repairEvents = eventsAfter(repair, initial, side);
        expect(repairEvents).toHaveLength(1);
        expect(
          repairEvents[0]!.publicPayload.normalMaintenancePayment,
        ).toMatchObject({ poolCredits: 2, sources: [] });
        const paid = ui.translate("event.maintenancePaymentPool", {
          amount: 2,
        });
        expect(ui.show(repairEvents[0]!).title).toContain(paid);
        const kelpLine = ui.translate(
          "details.runnerDepartureTrashedHardware",
          { source: wearTitle, target: kelpTitle },
        );
        const stepEvents = steps.map((s) => {
          const events = eventsAfter(s.after, s.before, side);
          expect(events).toHaveLength(1);
          const event = events[0]!,
            p = event.publicPayload;
          expect(p).toMatchObject({
            normalMaintenanceWearSourceDefinitionId: 1257,
            normalMaintenanceWearAccepted: s.accepted,
          });
          if (s.accepted)
            expect(p.normalMaintenanceWearTargetDefinitionId).toBe(
              s.definition,
            );
          else
            expect(p.normalMaintenanceWearTargetDefinitionId).toBeUndefined();
          const wearMutations = (p.counterMutations ?? []).filter(
            (m) => m.counterType === "strain",
          );
          expect(wearMutations).toHaveLength(s.accepted ? 1 : 0);
          if (s.accepted)
            expect(wearMutations[0]).toMatchObject({
              operation: "add",
              amount: 2,
              scope: {
                kind: "installed_corp_card",
                serverId: "hq",
                area: "ice",
              },
            });
          const effects = p.resolvedEffects ?? [];
          const departure = effects.filter(
            (e) =>
              e.kind === "trash_card" &&
              e.reason === departureReason &&
              e.cardDefinitionId === 1055,
          );
          expect(departure).toHaveLength(s.kelpDeparture ? 1 : 0);
          if (s.kelpDeparture)
            expect(departure[0]).toMatchObject({
              sourceDefinitionId: 1257,
              cardDefinitionId: 1055,
              visibility: "public",
            });
          expect(p.normalMaintenancePayment).toBeUndefined();
          expect(p.creditChanges ?? []).toEqual([]);
          expect(effects.filter((e) => e.kind === "damage")).toEqual([]);
          const expectedWear = s.accepted
            ? ui.translate("details.normalMaintenanceWearPaid", {
                source: wearTitle,
                target: titles[s.definition!]!.title,
              })
            : ui.translate("details.normalMaintenanceWearDeclined", {
                source: wearTitle,
              });
          const title = ui.show(event).title;
          expect(title).toContain(expectedWear);
          expect(count(title, kelpLine)).toBe(s.kelpDeparture ? 1 : 0);
          expect(title).not.toContain(paid);
          expect(JSON.stringify(event)).not.toContain(JSON.stringify(hidden));
          expect(publicChronicleCardDefinitionIds(event)).not.toContain(
            hiddenDef,
          );
          for (const mode of modes) {
            const text = ui.render(events, mode);
            expect(text).toContain(expectedWear);
            expect(count(text, kelpLine)).toBe(s.kelpDeparture ? 1 : 0);
            expect(text).not.toContain(paid);
            expect(text).not.toContain(titles[hiddenDef]!.title);
            expect(ui.renderMarkup(events, mode)).not.toContain(hidden);
          }
          return { event, expectedWear };
        });
        const all = eventsAfter(state, initial, side),
          replayed = eventsAfter(replay.state, initial, side);
        expect(replayed).toEqual(all);
        for (const mode of modes) {
          const text = ui.render(all, mode);
          expect(count(text, paid)).toBe(1);
          expect(count(text, kelpLine)).toBe(departed ? 1 : 0);
          const expected = stepEvents.map((s) => s.expectedWear);
          for (const line of new Set(expected))
            expect(count(text, line)).toBe(
              expected.filter((x) => x === line).length,
            );
          expect(ui.render(replayed, mode)).toEqual(text);
        }
      }
    }
  },
);
