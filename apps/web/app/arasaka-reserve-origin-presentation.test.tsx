import { expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, Side } from "@netgrid/shared";
import {
  arasakaReserveFixture,
  arasakaHeapFixture,
  arasakaInstall,
} from "../../../packages/engine/src/test-fixtures/arasaka-reserve-origin";
import {
  agendaPoints,
  apply,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import { presentation } from "../test-utils/chronicle-run-start";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";

const cards = listPublicCardViews(),
  locales = ["de", "en", "fr"] as const;
const sides = ["corp", "runner"] as const,
  modes = ["simple", "medium", "full"] as const;
const creditUnit = { de: "Credits", en: "credits", fr: "crédits" };
function eventsAfter(after: GameState, before: GameState, side: Side) {
  return getPlayerView(after, side).publicEvents.filter(
    (e) => e.stateVersionAfter > before.stateVersion,
  );
}
function replay(initial: GameState, final: GameState) {
  const r = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(final));
  expect(r.state.randomDrawRecords).toEqual(final.randomDrawRecords);
  for (const side of sides)
    expect(eventsAfter(r.state, initial, side)).toEqual(
      eventsAfter(final, initial, side),
    );
  return r.state;
}

it.each(locales)(
  "Arasaka actual reserve, hand and Sev Heap source bindings, private offers and paid result (%s)",
  (locale) => {
    const titles = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const ar = arasakaReserveFixture(true),
      poor = arasakaReserveFixture(false),
      ordinary = arasakaReserveFixture(false, 351);
    const heap = arasakaHeapFixture(true),
      poorHeap = arasakaHeapFixture(false);
    const direct = apply(ar.scored, "runner", arasakaInstall(ar.target));
    const targetOf = (a: {
      targetRequirements: { id: string; zoneScope?: string[] }[];
    }) => a.targetRequirements.find((x) => x.id === "hardwareCard");
    for (const [fixture, before, zone] of [
      [ar, ar.scored, "runner.grip"],
      [heap, heap.before, "runner.heap"],
    ] as const) {
      const native = getPlayerView(before, "runner");
      expect(
        getPlayerView(before, "corp").legalActions.some(
          (a) => a.source === fixture.target,
        ),
      ).toBe(false);
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const offer = view.legalActions.find(
          (a) => a.type === "install_card" && a.source === fixture.target,
        )!;
        expect(offer).toBeDefined();
        expect(targetOf(offer)?.zoneScope).toEqual([zone]);
        expect(offer.payload?.cardId).toBe(fixture.target);
        expect(offer.payload?.installAgendaPointCost).toBe(1);
        expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
          11,
        );
        expect(offer.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0)).toBe(
          1,
        );
        if (zone === "runner.heap")
          expect(offer.payload?.runnerHeapTopPlayGrantSourceId).toBe(heap.sev);
        expect(boardCardActionLabel(view, offer, titles, locale)).toBe(
          boardCardActionLabel(
            native,
            native.legalActions.find(arasakaInstall(fixture.target))!,
            titles,
            locale,
          ),
        );
      }
    }
    for (const [f, before] of [
      [poor, poor.scored],
      [poorHeap, poorHeap.before],
    ] as const) {
      for (const view of [
        getPlayerView(before, "runner"),
        buildMatchPlayerOffer(getPlayerView(before, "runner")),
      ])
        expect(
          view.legalActions.some(
            (a) => a.type === "install_card" && a.source === f.target,
          ),
        ).toBe(false);
    }
    for (const [f, definition, credits, points] of [
      [ar, 331, 9, 1],
      [poor, 331, undefined, 1],
      [ordinary, 351, 2, 0],
    ] as const) {
      expect(f.choice.cardInstances[f.target]!.zone).toMatchObject({
        side: "special",
        zone: "set_aside",
      });
      const native = getPlayerView(f.choice, "runner"),
        corp = getPlayerView(f.choice, "corp");
      expect(corp.pendingChoice).toBeUndefined();
      expect(buildMatchPlayerOffer(corp).pendingChoice).toBeUndefined();
      expect(JSON.stringify(corp)).not.toContain('"runnerInstallAction"');
      for (const id of f.choice.runner.grip)
        expect(JSON.stringify(corp)).not.toContain(JSON.stringify(id));
      const nativeChoice = native.pendingChoice!;
      const labels = nativeChoice.options.map((o) =>
        choiceOptionPresentationLabel(nativeChoice, o, locale, titles, native),
      );
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toBe(
          actionPresentationText(locale, "choicePromptReserveTrade"),
        );
        expect(
          choice.options.map((o) =>
            choiceOptionPresentationLabel(choice, o, locale, titles, view),
          ),
        ).toEqual(labels);
        expect(
          choice.options.map((o) => o.metadata?.optionKind).sort(),
        ).toEqual(credits === undefined ? ["sell"] : ["install", "sell"]);
        expect(labels).toContain(
          actionPresentationText(locale, "choiceSellReserveTrade", {
            card: titles[definition]!.title,
            credits: 4,
          }),
        );
        const option = choice.options.find((o) => !!o.runnerInstallAction);
        if (credits === undefined) {
          expect(option).toBeUndefined();
          continue;
        }
        expect(option).toBeDefined();
        const action = option!.runnerInstallAction!;
        expect(action.source).toBe(f.target);
        expect(action.payload?.cardId).toBe(f.target);
        expect(action.payload?.programReserveSourceId).toBe(f.source);
        expect(option!.card?.definitionId).toBe(definition);
        expect(action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
          credits,
        );
        expect(action.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0)).toBe(
          0,
        );
        expect(action.payload?.installAgendaPointCost ?? 0).toBe(points);
        const label = choiceOptionPresentationLabel(
          choice,
          option!,
          locale,
          titles,
          view,
        );
        expect(label).toContain(titles[definition]!.title);
        expect(label).toContain(`${credits} ${creditUnit[locale]}`);
        if (points) {
          expect(targetOf(action)?.zoneScope).toEqual(["special.set_aside"]);
          // Display-only prior-metadata clone, never submitted to the Engine. The
          // zone correction does not change the localized price wording (U60 separate).
          const prior = structuredClone(option!);
          targetOf(prior.runnerInstallAction!)!.zoneScope = ["runner.grip"];
          expect(
            choiceOptionPresentationLabel(choice, prior, locale, titles, view),
          ).toBe(label);
        } else expect(action.targetRequirements).toEqual([]);
      }
      expect(f.sold.runner.credits).toBe(f.choice.runner.credits + 4);
      expect(f.sold.runner.clicks).toBe(f.choice.runner.clicks);
      expect(agendaPoints(f.sold, "runner")).toBe(
        agendaPoints(f.choice, "runner"),
      );
      expect(f.sold.specialZones?.removedFromGame).toContain(f.target);
      const soldReplay = replay(f.initial, f.sold);
      for (const side of sides) {
        const ui = presentation(cards, locale, side),
          events = eventsAfter(f.sold, f.choice, side);
        expect(events).toHaveLength(1);
        expect(events[0]!.publicPayload.programReserveChanges).toMatchObject([
          {
            status: "sold",
            sourceDefinitionId: 1238,
            targetDefinitionId: definition,
            credits: 4,
          },
        ]);
        const sale = ui.translate("details.programReserve_sold", {
          source: titles[1238]!.title,
          target: titles[definition]!.title,
          credits: 4,
        });
        expect(ui.show(events[0]!).title).toContain(sale);
        for (const mode of modes) {
          expect(ui.render(events, mode)).toContain(sale);
          expect(
            ui.render(eventsAfter(soldReplay, f.choice, side), mode),
          ).toEqual(ui.render(events, mode));
        }
      }
    }
    const installs = [
      {
        initial: ar.initial,
        before: ar.scored,
        done: direct,
        target: ar.target,
        definition: 331,
        credits: 11,
        clicks: 1,
        points: 1,
        route: "grip",
      },
      {
        initial: ar.initial,
        before: ar.choice,
        done: ar.installed!,
        target: ar.target,
        definition: 331,
        credits: 9,
        clicks: 0,
        points: 1,
        route: "reserve",
      },
      {
        initial: heap.initial,
        before: heap.before,
        done: heap.installed!,
        target: heap.target,
        definition: 331,
        credits: 11,
        clicks: 1,
        points: 1,
        route: "heap",
      },
      {
        initial: ordinary.initial,
        before: ordinary.choice,
        done: ordinary.installed!,
        target: ordinary.target,
        definition: 351,
        credits: 2,
        clicks: 0,
        points: 0,
        route: "reserve",
      },
    ] as const;
    for (const i of installs) {
      expect(i.done).toBeDefined();
      expect(i.done.runner.rig.hardware).toContain(i.target);
      expect(i.done.runner.credits).toBe(i.before.runner.credits - i.credits);
      expect(i.done.runner.clicks).toBe(i.before.runner.clicks - i.clicks);
      expect(agendaPoints(i.done, "runner")).toBe(
        agendaPoints(i.before, "runner") - i.points,
      );
      if (i.definition === 331)
        expect(i.done.cardInstances[i.target]!.counters?.bit).toBe(3);
      const r = replay(i.initial, i.done);
      for (const side of sides) {
        const ui = presentation(cards, locale, side),
          events = eventsAfter(i.done, i.before, side);
        expect(events).toHaveLength(1);
        const event = events[0]!,
          p = event.publicPayload;
        expect(p.installCostPaid).toBe(i.credits);
        expect(p.agendaPointCostPaid ?? 0).toBe(i.points);
        expect(p.creditChanges).toEqual([
          {
            side: "runner",
            before: i.before.runner.credits,
            after: i.done.runner.credits,
          },
        ]);
        if (i.route === "reserve")
          expect(p.programReserveChanges).toMatchObject([
            {
              status: "installed",
              sourceDefinitionId: 1238,
              targetDefinitionId: i.definition,
              credits: i.credits,
            },
          ]);
        if (i.route === "heap")
          expect(p.runnerHeapTopPlayGrantDefinitionId).toBe(1300);
        if (i.definition === 331)
          expect(
            p.resolvedEffects?.some(
              (e) =>
                e.kind === "add_hosted_credits" &&
                e.sourceDefinitionId === 331 &&
                e.amount === 3,
            ),
          ).toBe(true);
        expect(publicChronicleCardDefinitionIds(event)).toContain(i.definition);
        const directItem = ui.show(event);
        const directText = [directItem.title, directItem.description].join(" ");
        expect(directText).toContain(titles[i.definition]!.title);
        if (i.route === "reserve")
          expect(directText).toContain(titles[1238]!.title);
        if (i.route === "heap")
          expect(directText).toContain(
            ui
              .translate("details.heapTopCardPlayed", {
                source: titles[1300]!.title,
              })
              .replace(/\.$/u, ""),
          );
        for (const mode of modes) {
          const text = ui.render(events, mode);
          expect(text).toContain(titles[i.definition]!.title);
          expect(text).toContain(`${i.credits} ${creditUnit[locale]}`);
          if (i.route === "reserve")
            expect(text).toContain(titles[1238]!.title);
          if (i.route === "heap")
            expect(text).toContain(
              ui
                .translate("details.heapTopCardPlayed", {
                  source: titles[1300]!.title,
                })
                .replace(/\.$/u, ""),
            );
          for (const id of i.before.runner.grip.filter(
            (id) => id !== i.target,
          )) {
            expect(JSON.stringify(event)).not.toContain(JSON.stringify(id));
            expect(ui.renderMarkup(events, mode)).not.toContain(id);
          }
          expect(ui.render(eventsAfter(r, i.before, side), mode)).toEqual(text);
        }
      }
    }
  },
);
