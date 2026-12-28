import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { presentation } from "../test-utils/chronicle-run-start";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { parseFragment, serializeOuter, type DefaultTreeAdapterTypes } from "parse5";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { assertReplay } from "../../../tests/maintenance-window/repair-reactive-group/fixture";
import { installRunnerResourceForTest, toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import * as cycles from "../../../tests/maintenance-window/cycles-for-lease/fixture";
import * as lena from "../../../tests/maintenance-window/lena-pays-on-time/fixture";
import { simultaneousConvoyFixture } from "../../../packages/engine/src/test-fixtures/mw-jormungand-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  chronicleTurnGroupLabel,
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const scenarios = [
  { side: "corp", discard: false, turn: 3 },
  { side: "corp", discard: true, turn: 3 },
  { side: "runner", discard: true, turn: 4 },
] as const;

// Group boundaries are the actual accessible headings, not CSS classes or
// the precise tag nesting of the chronicle's current presentation.
function semanticGroups(html: string, translate: ChronicleTranslate): string[] {
  const groups: string[] = [];
  function visit(node: DefaultTreeAdapterTypes.ChildNode) {
    if ("tagName" in node) {
      const label = node.attrs.find(a => a.name === "aria-label")?.value;
      if (node.tagName === "button" && node.attrs.some(a => a.name === "aria-expanded")) {
        const heading = accessibleCreditText(serializeOuter(node)).trim();
        if (label === translate("panel.collapseGroup", { group: heading }) ||
            label === translate("panel.expandGroup", { group: heading })) {
          groups.push(heading);
          return;
        }
      }
      if (node.attrs.some(a => a.name === "data-credit-amount")) {
        if (groups.length) groups[groups.length - 1] += accessibleCreditText(serializeOuter(node));
        return;
      }
      if (node.tagName === "script" || node.tagName === "style") return;
      for (const child of node.childNodes) visit(child);
    } else if ("value" in node && groups.length) {
      groups[groups.length - 1] += node.value;
    }
  }
  for (const node of parseFragment(html).childNodes) visit(node);
  return groups;
}

function corpStart(discard: boolean): GameState {
  const f = cycles.fixture([cycles.CARD, 637]);
  let state = cycles.runnerTurn(f.state);
  if (discard)
    state = cycles.apply(
      state,
      cycles.offer(state, "runner", (action) => action.type === "draw_card"),
    );
  state = cycles.endRunnerTurn(state);
  if (discard) {
    const choice = state.pendingChoice!;
    expect(choice.source).toBe("discard_phase");
    state = cycles.apply(
      state,
      cycles.offer(
        state,
        "runner",
        (action) => action.type === "resolve_choice",
      ),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options
          .slice(0, choice.minSelections)
          .map((option) => option.id),
      },
    );
  }
  return state;
}

it.each(["de", "en", "fr"] as const)(
  "keeps native turn-start ordering in the new turn and turn-end actions in the old turn in %s",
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
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const convoy = simultaneousConvoyFixture();
    const title = presentations[1316]!.title;
    for (const viewer of ["corp", "runner"] as const) {
      const event = getPlayerView(convoy.state, viewer).publicEvents.at(-1)!;
      const prompts = [
        formatChronicleEvent(event, viewer, {
          cardPresentationsById: presentations,
          translate,
        }),
        ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate),
      ].filter((item) => item.title.includes(title));
      expect(prompts).toHaveLength(1);
      expect(prompts[0]!.title).toContain(`${title} (${locale === "fr" ? "QG" : "HQ"})`);
      expect(prompts[0]!.title).toContain(`${title} (${translate("server.rd")})`);
      expect(prompts[0]!.title).not.toContain(presentations[1317]!.title);
    }
    for (const scenario of scenarios) {
      const state =
        scenario.side === "corp"
          ? corpStart(scenario.discard)
          : lena.paidTurn([lena.CARD, lena.CLIENTS]).state;
      expect(state.pendingChoice?.source).toMatch(
        new RegExp(`^${scenario.side}_start\\.order:`),
      );
      const resolved =
        scenario.side === "corp"
          ? cycles.choose(state, state.pendingChoice!.options[0]!.id)
          : lena.resolveIncomeOrder(state);
      const stages = [state, resolved];
      if (scenario.side === "corp")
        stages.push(
          cycles.apply(
            resolved,
            cycles.offer(
              resolved,
              "corp",
              (action) => action.type === "mandatory_draw",
            ),
          ),
        );
      for (const viewer of ["corp", "runner"] as const) {
        const opening = getPlayerView(state, viewer).publicEvents.at(-1)!;
        expect(opening.publicPayload.actionType).toBe(
          scenario.discard ? "resolve_choice" : "end_turn",
        );
        const previousSide = scenario.side === "corp" ? "runner" as const : "corp" as const;
        const effects = withChroniclePresentationForTest(opening, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate);
        if (locale === "de")
          expect(withChroniclePresentationForTest(opening, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, undefined)).toEqual(effects);
        const prompts = [
          formatChronicleEvent(opening, viewer, {
            cardPresentationsById: presentations,
            translate,
          }),
          ...effects,
        ].filter((item) => /Nächsten Effekt|Choose the next effect|Choisir le prochain effet/u.test(item.title));
        expect(prompts).toHaveLength(1);
        const prompt = prompts[0]!;
        expect(prompt.turnStartSide).toBe(scenario.side);
        expect(prompt.groupLabel).toBe(chronicleTurnGroupLabel(scenario.side, undefined, translate));
        const subject = translate(viewer === scenario.side ? "actor.you" : `actor.${scenario.side}`);
        expect(prompt.title.startsWith(subject)).toBe(true);
        const question = prompt.title.slice(subject.length).replace(/^[\s:]+/u, "");
        const context = { omitTurnActorPrefix: true, turnSide: previousSide };
        const grouped = withChroniclePresentationForTest(opening, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate, context);
        expect(grouped.find(item => item.id === prompt.id)?.title).toBe(question);
        if (locale === "de")
          expect(withChroniclePresentationForTest(opening, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, undefined, context)).toEqual(grouped);
        const nextLabel = chronicleTurnGroupLabel(
          scenario.side,
          scenario.turn,
          translate,
        );
        const previousLabel = chronicleTurnGroupLabel(
          previousSide,
          scenario.turn - 1,
          translate,
        );
        const render = (events: PublicGameEvent[]) =>
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={viewer}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
        const histories = stages.map(
          (stage) => getPlayerView(stage, viewer).publicEvents,
        );
        histories.push([
          {
            ...opening,
            publicPayload: {
              ...opening.publicPayload,
              chronicleTurnNumber: scenario.turn - 1,
              chronicleTurnSide: previousSide,
            },
          },
        ]);
        for (const events of histories) {
          const groups = semanticGroups(render(events), translate);
          const nextGroup = groups.find((group) => group.includes(nextLabel));
          const previousGroup = groups.find((group) =>
            group.includes(previousLabel),
          );
          expect(
            nextGroup,
            `${scenario.side}/${scenario.discard}/${viewer}`,
          ).toBeDefined();
          const stillOpen =
            events.at(-1)!.publicPayload.turnStartOrderOpened?.stateVersion ===
            opening.stateVersionAfter;
          if (stillOpen) {
            expect(nextGroup).toContain(question);
            expect(nextGroup).not.toContain(prompt.title);
          } else expect(nextGroup).not.toContain(question);
          expect(previousGroup).toBeDefined();
          expect(previousGroup).not.toContain(question);
          expect(
            groups.filter((group) => group.includes(question)),
          ).toHaveLength(stillOpen ? 1 : 0);
          expect(groups.indexOf(nextGroup!)).toBeLessThan(
            groups.indexOf(previousGroup!),
          );
          if (!scenario.discard)
            expect(previousGroup!.toLocaleLowerCase(locale)).toContain(
              translate("event.turnEnded", { subject: "" })
                .replace(/^[\s:]+/u, "")
                .toLocaleLowerCase(locale),
            );
        }
      }
    }
  },
);

function beforeRunnerStart(seed: number) {
  const deck = DEMO_DECKS.demo_runner_001;
  const setup = createGameAfterSetup({
    seed: `chronicle-turn-${seed}`,
    runnerDeck: { ...deck, id: "cattekin", cards: [...deck.cards, { id: 384, quantity: 1 }] },
  });
  return cycles.apply(setup, cycles.offer(setup, "corp", a => a.type === "mandatory_draw"));
}

it.each([
  [5, 1, "core_damage"], [24, 2, "net_damage"], [0, 3, "no_effect"],
  [3, 4, "no_effect"], [8, 5, "no_effect"], [1, 6, "permanent_action"],
] as const)("shows the native Quest outcome for seed %i and roll %i", (seed, roll, outcome) => {
  const before = beforeRunnerStart(seed);
  installRunnerResourceForTest(before, 384);
  const state = toRunnerTurnFromCorpMain(before);
  assertReplay(before, state);
  const cards = listPublicCardViews();
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
      : getPlayerView(state, side).publicEvents.at(-1)!;
    expect(event.publicPayload.resolvedEffects).toMatchObject([{
      sourceDefinitionId: 384, dieRoll: roll, randomEffectOutcome: outcome, atTurnStart: true,
    }]);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const t = ui.translate;
      const source = ui.cardPresentationsById[384]!.title;
      const subject = t(side === "runner" ? "actor.you" : "actor.runner");
      const title = outcome === "no_effect" ? t("details.randomNoEffect", { source, roll })
        : outcome === "permanent_action" ? t("details.randomPermanentAction", { source, roll, subject })
        : t("details.randomDamage", {
            source, roll, subject, amount: 1, damage: t(roll === 1 ? "damageType.core" : "damageType.net"),
          });
      const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, ui.cardPresentationsById, t);
      expect(items).toMatchObject([{ title, cardDefinitionId: 384 }]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        // The group heading already identifies the Runner.
        const outcomeText = title.slice(title.indexOf(source));
        expect(panel.split(outcomeText), panel).toHaveLength(2);
      }
    }
  }
});

it("keeps a fatal opening roll together with its result, distinct from a flatline before the switch", () => {
  const before = beforeRunnerStart(5);
  const ending = toRunnerTurnFromCorpMain(before);
  ending.runner.coreDamage = 6;
  const flatlineBefore = cycles.endRunnerTurn(ending);
  expect(flatlineBefore.gameEndReason).toBe("flatline");
  expect(flatlineBefore.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
    "nextTurnSide",
  );
  assertReplay(ending, flatlineBefore);

  installRunnerResourceForTest(before, 384);
  for (const id of before.runner.grip.splice(0)) {
    before.runner.stack.push(id);
    before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const opening = toRunnerTurnFromCorpMain(before);
  expect(opening.gameEndReason).toBe("flatline");
  expect(opening.eventLog.at(-1)?.publicPayload).toMatchObject({
    nextTurnSide: "runner",
    resolvedEffects: [
      {
        kind: "damage",
        atTurnStart: true,
        flatline: true,
        sourceDefinitionId: 384,
      },
    ],
  });
  assertReplay(before, opening);
  for (const state of [opening, flatlineBefore]) {
    for (const viewer of ["corp", "runner"] as const) {
      const events = getPlayerView(state, viewer).publicEvents;
      const t = createTranslator({
        locale: "de",
        messages: de,
        namespace: "Chronicle",
      }) as unknown as ChronicleTranslate;
      const groups = semanticGroups(
        renderToStaticMarkup(
          <IntlProvider
            locale="de"
            messages={de}
            timeZone="UTC"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={events}
              side={viewer}
              cardDetailsById={{}}
              displayMode="text-card"
              detailMode="full"
              cardLanguage="de"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
        t,
      );
      const runner = groups.find((g) =>
        g.startsWith(chronicleTurnGroupLabel("runner", 2, t)),
      );
      const result = t(
        viewer === "runner" ? "outcome.flatlineLost" : "outcome.flatlineWon",
      );
      expect(groups.filter((g) => g.includes(result))).toEqual([runner]);
      if (state === opening) {
        expect(runner).toMatch(/Die Suche nach Cattekin.*Wurf 1.*1 Hirnschaden/u);
      }
    }
  }
});
