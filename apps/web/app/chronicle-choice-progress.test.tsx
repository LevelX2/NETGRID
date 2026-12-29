import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  ChroniclePanel,
  chronicleContextByEventId,
} from "../features/chronicle/ChroniclePanel";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  chronicleRunGroupFromEvent,
  chronicleRunGroupLabel,
} from "../features/chronicle/model/grouping";
import * as yard from "../../../tests/maintenance-window/assembly-yard-seven/fixture";
import * as blueprint from "../../../tests/maintenance-window/made-to-measure-blueprint/fixture";
import * as sheet from "../../../tests/maintenance-window/sheet-pile/fixture";
import * as exit from "../../../tests/maintenance-window/back-exit/fixture";
import * as atlas from "../../../tests/maintenance-window/atlas/fixture";
import * as switchyard from "../../../tests/maintenance-window/switchyard/fixture";
import * as coupling from "../../../tests/maintenance-window/cross-coupling/fixture";
import * as moduleSwap from "../../../tests/maintenance-window/module-swap/fixture";
import { encounter } from "../../../tests/maintenance-window/modal-ice/fixture";
import * as hourglass from "../../../tests/maintenance-window/hourglass/fixture";
import * as breakdown from "../../../tests/maintenance-window/for-the-next-breakdown/fixture";
import { normalMaintenanceRewardFixture } from "../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
  ONR_V1_1_2K_CORP_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

// No current card grants the generic maintenance draw. Exercise that projection
// independently of the real, once-per-turn run offered after all choices close.
function withMaintenanceDraw(repair: () => GameState) {
  const lookup = registry.cardImplementationForDefinitionId;
  const spy = vi
    .spyOn(registry, "cardImplementationForDefinitionId")
    .mockImplementation((id) => {
      const rule = lookup(id);
      if (id !== 694 || !rule) return rule;
      return {
        ...rule,
        normalMaintenanceReward: {
          availability: "runner_installed",
          trigger: "first_own_normal_maintenance_completed",
          optional: true,
          effect: { kind: "draw_cards", amount: 2 },
          visibility: "public",
        },
      };
    });
  try {
    const state = repair();
    expect(state.pendingChoice?.presentationKey).toBe(
      "normal_maintenance_draw",
    );
    expect(state.runnerTurnFlags?.bonusRunPending).not.toBe(true);
    return state;
  } finally {
    spy.mockRestore();
  }
}

type Scenario = {
  name: string;
  create(): { state: GameState; eventCount: number };
  entries: number;
  removedPrompt?: string;
  settledReceipt?: string;
  parentAction?: string;
  hiddenDefinitions?: number[];
};
const scenarios: Scenario[] = [
  ...[1, 2].map(
    (count): Scenario => ({
      name: `Assembly Yard Seven, ${count} upgrades`,
      create() {
        const f = yard.fixture();
        let state = yard.apply(f.state, yard.activation(f.state, f.source));
        state = yard.chooseInstall(state, f.targets[0]);
        state = yard.chooseInstall(
          state,
          count === 2 ? f.targets[1] : undefined,
        );
        return { state, eventCount: 3 };
      },
      entries: 1,
      hiddenDefinitions: [672, 624],
    }),
  ),
  ...["draw", "install"].map(
    (mode): Scenario => ({
      name: `Made-to-Measure Blueprint, ${mode}`,
      create() {
        const f = blueprint.fixture([671]);
        const option =
          mode === "draw"
            ? f.state.pendingChoice!.options[0]!
            : f.state.pendingChoice!.options.find(
                (o) => o.metadata?.targetServerId === "new_remote",
              )!;
        return {
          state: applyChoices(f.state, "corp", [option.id]),
          eventCount: 2,
        };
      },
      entries: 2,
      removedPrompt: "scoreBuildStatus",
      parentAction: "score_agenda",
      hiddenDefinitions: [671],
    }),
  ),
  ...["use", "decline"].map(
    (option): Scenario => ({
      name: `Sheet Pile, ${option}`,
      create() {
        return {
          state: sheet.choose(sheet.fixture().state, option),
          eventCount: 2,
        };
      },
      entries: 2,
      removedPrompt: "encounterAugmentationOpened",
      parentAction: "rez_ice",
    }),
  ),
  ...[true, false].map(
    (returned): Scenario => ({
      name: `Back Exit, ${returned ? "return" : "decline"}`,
      create() {
        const f = exit.fixture();
        return {
          state: exit.chooseCards(exit.run(f), returned ? [f.target] : []),
          eventCount: 2,
        };
      },
      entries: 2,
      removedPrompt: "corpRootToHqOpenedDefinitionId",
      parentAction: "start_run",
      hiddenDefinitions: [599],
    }),
  ),
  ...[true, false].map(
    (used): Scenario => ({
      name: `Atlas, ${used ? "overload" : "decline"}`,
      create() {
        const f = atlas.start(atlas.main({ hidden: true }));
        return {
          state: used ? atlas.overload(f.state) : atlas.choose(f.state, "pass"),
          eventCount: 2,
        };
      },
      entries: 2,
      removedPrompt: "runStartStrengthDecision",
      parentAction: "start_run",
    }),
  ),
  ...[true, false].map(
    (used): Scenario => ({
      name: `Switchyard, ${used ? "move" : "decline"}`,
      create() {
        const f = switchyard.start(switchyard.main({ copies: 1 }));
        return {
          state: switchyard.choose(
            f.state,
            used ? switchyard.movement(f.state).id : "pass",
          ),
          eventCount: 2,
        };
      },
      entries: 2,
      removedPrompt: "runStartIceMoveDecision",
      parentAction: "start_run",
    }),
  ),
  ...[true, false].map(
    (used): Scenario => ({
      name: `Cross Coupling, ${used ? "swap" : "decline"}`,
      create() {
        const f = coupling.start(coupling.main());
        return {
          state: coupling.choose(
            f.state,
            used ? coupling.swap(f.state).id : "pass",
          ),
          eventCount: 2,
        };
      },
      entries: 2,
      removedPrompt: "runStartIceSwapDecision",
      parentAction: "start_run",
    }),
  ),
  {
    name: "generic maintenance draw, independent draw and decline before the bonus run",
    create() {
      const f = normalMaintenanceRewardFixture();
      let state = withMaintenanceDraw(() =>
        apply(
          f.state,
          "runner",
          (action) =>
            action.type === "repair_card" && action.source === f.targets[0],
        ),
      );
      const firstSource = state.pendingChoice!.sourceCardInstanceId;
      state = applyChoice(state, "runner", "draw");
      expect(state.pendingChoice!.sourceCardInstanceId).not.toBe(firstSource);
      state = applyChoice(state, "runner", "decline");
      expect(state.runnerTurnFlags?.maintenanceBonusRunSource).toBe(694);
      return { state, eventCount: 3 };
    },
    entries: 3,
    removedPrompt: "normalMaintenanceDrawOpenedSourceDefinitionId",
    settledReceipt: "completionDraw:maintenance:opened",
    parentAction: "repair_card",
  },
  {
    name: "generic maintenance draw, paid maintenance and empty payment-source trash",
    create() {
      const f = breakdown.fixture(1, false, true);
      f.state.runner.credits = 1;
      // Controlled finite balance left over from an earlier maintenance.
      f.state.cardInstances[f.sources[0]!]!.counters!.bit = 1;
      const paid = withMaintenanceDraw(() =>
        breakdown.apply(f.state, breakdown.repair(f.state, f.target, [1])),
      );
      expect(paid.runner.heap).toContain(f.sources[0]);
      return { state: applyChoice(paid, "runner", "draw"), eventCount: 2 };
    },
    entries: 2,
    removedPrompt: "normalMaintenanceDrawOpenedSourceDefinitionId",
    settledReceipt: "completionDraw:maintenance:opened",
    parentAction: "repair_card",
  },
  ...[true, false].map(
    (used): Scenario => ({
      name: `Arc Lamp, ${used ? "expose" : "decline"}`,
      create() {
        let state = toRunnerTurn(
          createGameAfterSetup({
            seed: "chronicle-arc-lamp",
            runnerDeck: {
              ...breakdown.runnerDeck,
              cards: [...breakdown.runnerDeck.cards, { id: 679, quantity: 1 }],
            },
            corpDeck: ONR_V1_1_2K_CORP_DECK,
          }),
        );
        state.runner.credits = 20;
        const source = moveRunnerCardCopyToGrip(state, 679);
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "install_card" && action.source === source,
        );
        putCorpIceOnServer(state, "hq", 465);
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "start_run" && action.payload?.serverId === "hq",
        );
        return {
          state: applyChoices(
            state,
            "runner",
            used ? [state.pendingChoice!.options[0]!.id] : [],
          ),
          eventCount: 2,
        };
      },
      // The completed exposure also reports the separate overload payment.
      entries: used ? 3 : 2,
      removedPrompt: "runStartExposeChoice",
      parentAction: "start_run",
    }),
  ),
  {
    name: "Calibration Station, rez payment and selected subtype",
    create() {
      const f = yard.fixture([672]);
      let state = apply(
        f.state,
        "corp",
        (action) =>
          action.type === "install_card" &&
          action.source === f.targets[0] &&
          action.payload?.serverId === "hq",
      );
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "rez_card" && action.source === f.targets[0],
      );
      return {
        state: applyChoice(state, "corp", state.pendingChoice!.options[0]!.id),
        eventCount: 2,
      };
    },
    entries: 1,
  },
  {
    name: "Module Swap, installation after memory replacement",
    create() {
      const f = moduleSwap.fixture(226, 35);
      for (let i = 0; i < 2; i++)
        f.state = moduleSwap.install(
          f.state,
          moduleSwap.moveRunnerCardCopyToGrip(f.state, 226),
        );
      const extra = moduleSwap.moveRunnerCardCopyToGrip(f.state, 266);
      f.state = moduleSwap.install(f.state, extra);
      const pending = moduleSwap.swap(
        f.state,
        f.event,
        f.returned,
        f.target,
        (action) => action.payload?.runnerProgramTrashBeforeInstall === true,
      );
      return {
        state: applyChoice(
          pending,
          "runner",
          pending.pendingChoice!.options.find((o) => o.value === extra)!.id,
        ),
        eventCount: 2,
      };
    },
    entries: 1,
  },
  {
    name: "Argus, selected mode replaces the standalone prompt",
    create() {
      const pending = hourglass.openModes(encounter(658).state);
      return { state: hourglass.choose(pending, "normal"), eventCount: 2 };
    },
    entries: 1,
  },
  {
    name: "Hourglass, keep the first subroutine’s action loss beside the chosen credit loss",
    create() {
      const pending = hourglass.openModes(hourglass.fixture().state);
      return { state: hourglass.choose(pending, "normal"), eventCount: 2 };
    },
    entries: 2,
    removedPrompt: "subroutineModeChoiceOpened",
    parentAction: "continue_run",
  },
];

it.each(scenarios)(
  "renders completed $name without obsolete choice prompts",
  (scenario) => {
    const { state, eventCount } = scenario.create();
    for (const locale of ["de", "en", "fr"] as const) {
      const messages = { de, en, fr }[locale];
      const translate = createTranslator({
        locale,
        messages,
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const titles = Object.fromEntries(
        listPublicCardViews().map((card) => [
          card.cardDefinitionId,
          { title: card.localizations?.[locale]?.title ?? card.title },
        ]),
      );
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(
          -eventCount,
        );
        const original = structuredClone(events);
        if (locale === "de") for (const event of events) {
          const p = event.publicPayload;
          if (p.upgradeBuildStatus === undefined && p.scoreBuildStatus === undefined &&
              scenario.parentAction !== "repair_card") continue;
          const context = { cardPresentationsById: titles };
          expect(formatChronicleEvent(event, side, context)).toEqual(
            formatChronicleEvent(event, side, { ...context, translate }),
          );
        }
        const plan = chronicleEventProjectionPlan(events, translate);
        const sequence = chronicleSequencePresentation(events);
        const project = (event: PublicGameEvent) => sequence.present(plan.eventOverridesById[event.eventId] ?? event);
        const contexts = chronicleContextByEventId(
          events.map(project),
          {},
          {
            cardLanguage: locale,
            cardPresentationsById: titles,
            translate,
            projectionPlan: plan,
          },
        );
        if (scenario.parentAction) {
          expect(events[0]!.publicPayload.actionType).toBe(
            scenario.parentAction,
          );
          expect(plan.suppressedEventIds.has(events[0]!.eventId)).toBe(false);
        }
        if (scenario.removedPrompt) {
          expect(
            events[0]!.publicPayload[scenario.removedPrompt],
          ).toBeDefined();
          const projected = project(events[0]!);
          if (scenario.settledReceipt) {
            expect(projected.settledReceipts?.has(scenario.settledReceipt)).toBe(true);
            expect(projected.publicPayload[scenario.removedPrompt]).toEqual(events[0]!.publicPayload[scenario.removedPrompt]);
            expect(chronicleSequencePresentation(events.slice(0, 1)).present(events[0]!).settledReceipts?.has(scenario.settledReceipt)).not.toBe(true);
          } else {
            expect(plan.eventOverridesById[events[0]!.eventId]).toBeDefined();
            expect(projected.publicPayload[scenario.removedPrompt]).toBeUndefined();
          }
          if (scenario.parentAction === "repair_card") {
            const opening = events[0]!;
            const p = opening.publicPayload;
            const target = titles[Number(p.normalMaintenanceTargetDefinitionId)]!.title;
            const source = titles[Number(p.normalMaintenanceDrawOpenedSourceDefinitionId)]!.title;
            const { title } = formatChronicleEvent(opening, side, {
              translate,
              cardPresentationsById: titles,
            });
            expect(title.split(target), title).toHaveLength(2);
            expect(title).toContain(source);
            expect(title).toMatch(/Überlastungsmarker entfernt|removed the overload counter|pion Surcharge retiré/u);
            expect(title).toMatch(/2 Karten|2 cards|2 cartes/u);
            expect(title).toMatch(/Credit|credit|crédit/u);
          }
          const pending = chronicleEventProjectionPlan(
            events.slice(0, 1),
            translate,
          );
          expect(
            pending.eventOverridesById[events[0]!.eventId],
          ).toBeUndefined();
        } else {
          expect(plan.suppressedEventIds.size).toBe(events.length - 1);
          expect(plan.actionUseByEventId[events.at(-1)!.eventId]).toEqual(
            plan.actionUseByEventId[events[0]!.eventId],
          );
        }
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(
            html.match(/class="chronicleEntry /g),
            `${scenario.name}/${locale}/${side}/${detailMode}: ${accessibleCreditText(html)}`,
          ).toHaveLength(scenario.entries);
          expect(html).not.toMatch(
            /missing|undefined|Aktion ausgeführt|Auswahl aufgelöst/,
          );
          const text = accessibleCreditText(html);
          const run = scenario.parentAction === "start_run" ? chronicleRunGroupFromEvent(events[0]!) : null;
          if (scenario.parentAction === "start_run") {
            expect(run).not.toBeNull();
            expect(text).toContain(chronicleRunGroupLabel(run!, translate));
          }
          for (const event of events) {
            if (plan.suppressedEventIds.has(event.eventId)) continue;
            const projected = project(event);
            const context = {
              ...contexts[event.eventId],
              runGroupServerId: run?.serverId ?? null,
              translate,
              omitTurnActorPrefix: true,
            };
            if (
              event === events[0] &&
              scenario.removedPrompt === "subroutineModeChoiceOpened"
            ) {
              expect(withChroniclePresentationForTest(projected, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
              expect(projected.publicPayload.resolvedEffects).toEqual(
                event.publicPayload.resolvedEffects,
              );
              const effects = withChroniclePresentationForTest(projected, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, translate, context);
              expect(effects).toHaveLength(1);
              for (const effect of effects)
                expect(text).toContain(effect.title);
            } else {
              expect(text).toContain(
                formatChronicleEvent(projected, side, context).title,
              );
            }
            if (plan.eventOverridesById[event.eventId]) {
              const originalItem = formatChronicleEvent(event, side, context);
              const projectedItem = formatChronicleEvent(
                projected,
                side,
                context,
              );
              if (originalItem.title !== projectedItem.title)
                expect(text).not.toContain(originalItem.title);
              if (
                detailMode === "full" &&
                originalItem.description &&
                originalItem.description !== projectedItem.description
              )
                expect(text).not.toContain(originalItem.description);
              expect(projected.publicPayload.normalMaintenancePayment).toEqual(
                event.publicPayload.normalMaintenancePayment,
              );
            }
          }
          for (const id of scenario.hiddenDefinitions ?? [])
            expect(text).not.toContain(titles[id]!.title);
          if (events[0]!.publicPayload.actionCostClicks)
            expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
        }
        for (const event of events) {
          const projected = plan.eventOverridesById[event.eventId] ?? event;
          expect(
            formatChronicleEvent(projected, side, {
              translate,
              cardPresentationsById: titles,
            }).title,
          ).not.toMatch(/missing|undefined/);
        }
        expect(events).toEqual(original);
      }
    }
  },
);

it("keeps a mode prompt until the matching source and subroutine resolve", () => {
  const pending = hourglass.openModes(hourglass.fixture().state);
  const state = hourglass.choose(pending, "normal");
  const [opened, chosen] = getPlayerView(state, "runner").publicEvents.slice(
    -2,
  ) as [PublicGameEvent, PublicGameEvent];
  for (const changed of [{ sourceDefinitionId: 658 }, { subroutineIndex: 0 }]) {
    const plan = chronicleEventProjectionPlan([
      opened,
      {
        ...chosen,
        publicPayload: { ...chosen.publicPayload, ...changed },
      },
    ]);
    expect(plan.eventOverridesById[opened.eventId]).toBeUndefined();
    expect(plan.suppressedEventIds.has(opened.eventId)).toBe(false);
    expect(withChroniclePresentationForTest(opened, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
  }
});

it("keeps independent sources, intervening events and additional outcomes", () => {
  const scene = scenarios[1]!.create();
  const events = getPlayerView(scene.state, "runner").publicEvents.slice(-2);
  const [progress, result] = events as [PublicGameEvent, PublicGameEvent];
  for (const publicPayload of [
    { ...result.publicPayload, upgradeBuildSourceDefinitionId: 699 },
    { ...result.publicPayload, upgradeBuildServerId: "rd" },
    { ...result.publicPayload, upgradeBuildCreditsPaid: -1 },
  ])
    expect(
      chronicleEventProjectionPlan([progress, { ...result, publicPayload }])
        .suppressedEventIds.size,
    ).toBe(0);
  for (const changed of [
    { ...result, eventId: result.eventId + 1 },
    { ...result, stateVersionBefore: result.stateVersionBefore + 1 },
    { ...result, turnSerial: result.turnSerial! + 1 },
  ])
    expect(
      chronicleEventProjectionPlan([progress, changed]).suppressedEventIds.size,
    ).toBe(0);
  for (const extra of [
    { drawTaxDecision: "pay_credit" },
    { rezCostPaid: 2 },
    { crashEverettDisposition: "trash" },
  ]) {
    expect(
      chronicleEventProjectionPlan([
        { ...progress, publicPayload: { ...progress.publicPayload, ...extra } },
        result,
      ]).suppressedEventIds.size,
    ).toBe(0);
  }
});
